const express = require('express');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 4000;
const USERS_FILE = path.join(__dirname, 'users.json');
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-me';

app.use(bodyParser.json());

function readUsers() {
  if (!fs.existsSync(USERS_FILE)) return [];
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    return JSON.parse(raw || '[]');
  } catch (e) {
    console.error('Failed to read users.json', e);
    return [];
  }
}

function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

app.get('/', (req, res) => {
  res.json({status: 'ok', message: 'SecureTrustBank auth server'});
});

app.post('/register', async (req, res) => {
  const { username, password, fullname, email } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'username & password required' });

  const users = readUsers();
  if (users.find(u => u.username === username)) return res.status(409).json({ error: 'user exists' });

  const hash = await bcrypt.hash(password, 10);
  const user = { id: Date.now(), username, passwordHash: hash, fullname: fullname || '', email: email || '', isAdmin: false };
  users.push(user);
  writeUsers(users);
  res.json({ ok: true, user: { id: user.id, username: user.username } });
});

app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'username & password required' });

  const users = readUsers();
  const user = users.find(u => u.username === username);
  if (!user) return res.status(401).json({ error: 'invalid credentials' });

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return res.status(401).json({ error: 'invalid credentials' });

  const token = jwt.sign({ id: user.id, username: user.username, isAdmin: !!user.isAdmin }, JWT_SECRET, { expiresIn: '2h' });
  res.json({ ok: true, token });
});

// Seed default admin if not present
function seedAdmin() {
  const users = readUsers();
  const desiredPassword = 'admin00100123';
  const hashed = bcrypt.hashSync(desiredPassword, 10);
  const existing = users.find(u => u.username === 'secureadmin');
  if (existing) {
    // Overwrite the password hash for the dev seeded admin so tests are deterministic
    existing.passwordHash = hashed;
    existing.fullname = existing.fullname || 'Administrator';
    existing.email = existing.email || 'admin@securetrustbank.com';
    existing.isAdmin = true;
    writeUsers(users);
    console.log('Ensured seeded admin account exists and password is set (dev only).');
    return;
  }

  const admin = { id: Date.now(), username: 'secureadmin', passwordHash: hashed, fullname: 'Administrator', email: 'admin@securetrustbank.com', isAdmin: true };
  users.push(admin);
  writeUsers(users);
  console.log('Seeded default admin: secureadmin (password: admin00100123)');
}

seedAdmin();

app.listen(PORT, () => {
  console.log(`Auth server listening on http://localhost:${PORT}`);
});
