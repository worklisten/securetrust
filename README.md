# SecureTrustBank Auth Server

This is a minimal Node/Express auth server for local development. It provides /register and /login endpoints and stores users in a local JSON file (`users.json`).

Important: This is for development/demo only. Do NOT run this in production without proper security hardening.

Prerequisites
- Node 18+ (or compatible)

Install

```
cd server
npm install
```

Run

```
npm start
```

By default the server runs on port 4000. It seeds a default admin user `secureadmin` with password `admin00100123`.

Example login (curl):

```
curl -X POST http://localhost:4000/login -H "Content-Type: application/json" -d '{"username":"secureadmin","password":"admin00100123"}'
```

Example register (curl):

```
curl -X POST http://localhost:4000/register -H "Content-Type: application/json" -d '{"username":"alice","password":"s3cret"}'
```
