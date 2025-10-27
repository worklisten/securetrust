// Global variables
let currentUser = null;
let userDatabase = [];
let isAdmin = false;
let currentTransferData = {};

// Debug UI state
let debugEnabled = false;
let debugLog = [];

// Debug UI functions
function initDebugUI() {
    // Create debug panel
    const debugPanel = document.createElement('div');
    debugPanel.className = 'debug-panel hidden';
    debugPanel.id = 'debugPanel';
    document.body.appendChild(debugPanel);

    // Create debug toggle button
    const debugToggle = document.createElement('button');
    debugToggle.className = 'debug-toggle';
    debugToggle.textContent = '🐞 Debug';
    debugToggle.onclick = toggleDebugPanel;
    document.body.appendChild(debugToggle);
}

function toggleDebugPanel() {
    const panel = document.getElementById('debugPanel');
    debugEnabled = !debugEnabled;
    panel.classList.toggle('hidden');
}

function logDebug(message, type = 'info') {
    const entry = {
        timestamp: new Date().toISOString(),
        message,
        type
    };
    debugLog.push(entry);
    if (debugEnabled) {
        updateDebugPanel();
    }
}

function updateDebugPanel() {
    const panel = document.getElementById('debugPanel');
    if (!panel) return;

    const content = debugLog.map(entry => `
        <div class="debug-entry ${entry.type}">
            [${entry.timestamp.split('T')[1].split('.')[0]}] ${entry.message}
        </div>
    `).join('');

    panel.innerHTML = content;
    panel.scrollTop = panel.scrollHeight;
}

// Enhanced loadProfileImage function with debug info
async function loadProfileImage(user, imgElement) {
    if (!user || !imgElement) {
        logDebug(`Invalid user or image element`, 'error');
        return false;
    }

    imgElement.classList.add('profile-image-debug');
    imgElement.setAttribute('data-status', 'loading');
    logDebug(`Starting image load for user ${user.username}`);

    const paths = [
        user.profileImage,
        `assets/images/users/${user.username.toLowerCase()}.jpg`,
        `assets/images/users/${user.username.toLowerCase()}.png`,
        'assets/images/default-avatar.png'
    ];

    for (const path of paths) {
        if (!path) continue;
        
        try {
            logDebug(`Trying path: ${path}`);
            imgElement.src = path;
            
            await new Promise((resolve, reject) => {
                imgElement.onload = () => {
                    logDebug(`Successfully loaded: ${path}`, 'success');
                    imgElement.setAttribute('data-status', 'success');
                    resolve();
                };
                imgElement.onerror = () => {
                    logDebug(`Failed to load: ${path}`, 'error');
                    reject();
                };
            });
            
            return true;
        } catch (err) {
            imgElement.setAttribute('data-status', 'error');
            continue;
        }
    }

    // If we get here, all attempts failed
    logDebug(`All image load attempts failed for ${user.username}`, 'error');
    imgElement.setAttribute('data-status', 'error');
    
    // Set up background fallback with user initials
    const initials = user.username.slice(0, 2).toUpperCase();
    imgElement.style.backgroundColor = '#2f52a4';
    imgElement.style.color = 'white';
    imgElement.style.display = 'flex';
    imgElement.style.alignItems = 'center';
    imgElement.style.justifyContent = 'center';
    imgElement.textContent = initials;
    
    return false;
}

// Bank data for different countries
const banksByCountry = {
    USA: ['Bank of America', 'Chase', 'Wells Fargo', 'Citibank', 'US Bank'],
    Canada: ['SecureTrust Canada Trust', 'RBC', 'Scotia Bank', 'BMO', 'CIBC'],
    UK: ['Barclays', 'HSBC', 'Lloyds', 'NatWest', 'Santander'],
    Australia: ['Commonwealth Bank', 'Westpac', 'ANZ', 'NAB'],
    Germany: ['Deutsche Bank', 'Commerzbank', 'DZ Bank'],
    France: ['BNP Paribas', 'Credit Agricole', 'Societe Generale'],
    Japan: ['Mitsubishi UFJ', 'Sumitomo Mitsui', 'Mizuho'],
    China: ['Industrial and Commercial Bank', 'China Construction Bank', 'Bank of China'],
    India: ['State Bank of India', 'HDFC Bank', 'ICICI Bank'],
    Brazil: ['Banco do Brasil', 'Itau Unibanco', 'Bradesco']
};

// User management configuration - auto-updating user data file
const USER_CONFIG = {
    autoUpdate: true,
    filePath: 'users.json',
    backupInterval: 300000, // 5 minutes
    syncEnabled: true
};

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    updateDateTime();
    setInterval(updateDateTime, 1000);
    
    // Create default admin user if none exists
    createDefaultAdmin();
    
    // Create sample users for testing
    createSampleUsers();
    
    // Setup button color change functionality
    setupButtonColorChange();
    
    // Initialize user management system
    initializeUserManagement();
    // contact form ARIA live handling
    const contactForm = document.getElementById('contactForm');
    const contactStatus = document.getElementById('contactFormStatus');
    if (contactForm && contactStatus) {
        contactForm.addEventListener('submit', async function (e) {
            e.preventDefault();

            // gather minimal data
            const name = contactForm.querySelector('#name')?.value.trim() || '';
            const email = contactForm.querySelector('#email')?.value.trim() || '';
            const subject = contactForm.querySelector('#subject')?.value.trim() || 'general';
            const message = contactForm.querySelector('#message')?.value.trim() || '';

            // basic validation
            if (!name || !email || !message) {
                const err = 'Please complete all required fields before sending.';
                contactStatus.textContent = err;
                contactStatus.classList.remove('visually-hidden');
                const errBox = contactForm.querySelector('.form-error');
                if (errBox) { errBox.textContent = err; errBox.style.display = 'block'; }
                return;
            }

            // prepare POST target
            const endpoint = contactForm.getAttribute('data-action') || '/api/contact';

            // show sending status for screen readers and sighted users
            contactStatus.textContent = 'Sending your message...';
            contactStatus.classList.remove('visually-hidden');

            // build payload
            const payload = {
                name, email, subject, message,
                source: window.location.pathname || 'site'
            };

            try {
                const res = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!res.ok) {
                    // try to parse error message
                    let errText = `Server returned ${res.status}`;
                    try { const j = await res.json(); if (j && j.message) errText = j.message; } catch (e) { /* ignore */ }
                    contactStatus.textContent = `Error sending message: ${errText}`;
                    const errBox = contactForm.querySelector('.form-error');
                    if (errBox) { errBox.textContent = contactStatus.textContent; errBox.style.display = 'block'; }
                    return;
                }

                // handle success
                let responseBody = {};
                try { responseBody = await res.json(); } catch (e) { /* ignore if not json */ }
                const successMsg = responseBody.message || `Thanks, your message was sent. We will reply to ${email} shortly.`;
                contactStatus.textContent = successMsg;

                // visible success box
                let successBox = contactForm.querySelector('.form-success');
                if (!successBox) {
                    successBox = document.createElement('div');
                    successBox.className = 'form-success';
                    successBox.style.marginTop = '10px';
                    successBox.style.color = 'var(--brand-blue)';
                    contactForm.appendChild(successBox);
                }
                successBox.textContent = successMsg;
                successBox.style.display = 'block';
                contactForm.reset();
            } catch (err) {
                console.error('Contact form send error', err);
                const errMsg = 'Network error while sending your message. Please try again later.';
                contactStatus.textContent = errMsg;
                const errBox = contactForm.querySelector('.form-error');
                if (errBox) { errBox.textContent = errMsg; errBox.style.display = 'block'; }
            }
        });
    }

    // Helper: toggle pulse on a service badge by service id
    function toggleServicePulse(serviceId, on) {
        try {
            const card = document.querySelector(`.service-card[data-service="${serviceId}"]`);
            if (!card) return false;
            const badge = card.querySelector('.service-badge');
            if (!badge) return false;
            if (on) badge.classList.add('pulse'); else badge.classList.remove('pulse');
            return true;
        } catch (e) { console.error(e); return false; }
    }

    // expose helper for console and other modules
    window.toggleServicePulse = toggleServicePulse;

        /* ========== Shared service search/filter utilities ========== */
        // Filter visible .service-card elements by a query (matches title, description, data-service)
        function filterServiceCards(query, options = {}){
            const q = (query || '').toString().trim().toLowerCase();
            const cards = Array.from(document.querySelectorAll('.service-card'));
            let visible = 0;
            cards.forEach(c => {
                const title = (c.querySelector('.service-title')?.innerText || '').toLowerCase();
                const desc = (c.querySelector('.service-description')?.innerText || '').toLowerCase();
                const serviceKey = (c.dataset.service || '').toLowerCase();
                const match = !q || title.includes(q) || desc.includes(q) || serviceKey.includes(q);
                c.style.display = match ? 'flex' : 'none';
                c.classList.toggle('search-match', match);
                if (match) visible++;
            });
            return visible;
        }

        // Initialize a header search control (input and optional clear button) to filter service cards.
        // Accepts an object: { inputSelector, buttonSelector, clearSelector, noResultsSelector }
        function initServiceSearch({ inputSelector, buttonSelector, clearSelector, noResultsSelector } = {}){
            try {
                const input = document.querySelector(inputSelector);
                const btn = document.querySelector(buttonSelector);
                const clearBtn = clearSelector ? document.querySelector(clearSelector) : null;
                const noResultsEl = noResultsSelector ? document.querySelector(noResultsSelector) : null;

                if (!input) return;

                function updateNoResults(count){
                    if (!noResultsEl) return; noResultsEl.style.display = (count === 0) ? 'block' : 'none';
                }

                const deb = (function(){ let t; return function(fn, wait=160){ clearTimeout(t); t = setTimeout(fn, wait); }; })();

                input.addEventListener('input', (e) => deb(() => { const c = filterServiceCards(e.target.value); updateNoResults(c); }));
                input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const c = filterServiceCards(input.value); updateNoResults(c); } if (e.key === 'Escape') { input.value=''; const c = filterServiceCards(''); updateNoResults(c); } });

                if (btn) btn.addEventListener('click', (e) => { e.preventDefault(); const c = filterServiceCards(input.value); updateNoResults(c); });
                if (clearBtn) clearBtn.addEventListener('click', (e)=>{ e.preventDefault(); input.value=''; const c = filterServiceCards(''); updateNoResults(c); input.focus(); });

                // initial run (in case there's pre-filled query)
                const initialCount = filterServiceCards(input.value || '');
                updateNoResults(initialCount);

                return true;
            } catch (err) { console.error('initServiceSearch error', err); return false; }
        }

        // Expose to window so pages or header loader can call it after header injection
        window.filterServiceCards = filterServiceCards;
        window.initServiceSearch = initServiceSearch;

    // --- Palette toggle developer helper ---
    (function initPaletteToggle() {
        try {
            // create control only once
            if (document.getElementById('palette-toggle')) return;
            const ctrl = document.createElement('div');
            ctrl.className = 'palette-toggle';
            ctrl.id = 'palette-toggle';
            ctrl.innerHTML = `<label for="palette-select" style="margin-right:8px;font-weight:600;">Palette</label><select id="palette-select"><option value="default">Default</option><option value="high-contrast">High Contrast</option><option value="warm">Warm</option><option value="cyan">Cyan</option></select>`;
            document.body.appendChild(ctrl);

            const select = document.getElementById('palette-select');
            const apply = (val) => {
                document.documentElement.classList.remove('palette-high-contrast','palette-warm','palette-cyan');
                if (val === 'high-contrast') document.documentElement.classList.add('palette-high-contrast');
                if (val === 'warm') document.documentElement.classList.add('palette-warm');
                if (val === 'cyan') document.documentElement.classList.add('palette-cyan');
                try { localStorage.setItem('st_palette', val); } catch(e){}
            };

            // restore selection
            try {
                const saved = localStorage.getItem('st_palette') || 'default';
                select.value = saved;
                apply(saved);
            } catch(e) {}

            select.addEventListener('change', (e) => apply(e.target.value));
        } catch (e) { /* non-fatal */ }
    })();

    // --- Access-card tooltip aria handling ---
    (function initAccessTooltip() {
        const username = document.getElementById('username');
        const tooltip = document.getElementById('access-tooltip-desc');
        if (!username || !tooltip) return;

        const show = () => { tooltip.style.display = 'block'; tooltip.setAttribute('aria-hidden','false'); };
        const hide = () => { tooltip.style.display = 'none'; tooltip.setAttribute('aria-hidden','true'); };

        // show on focus/hover, hide on blur/mouseleave
        username.addEventListener('focus', show);
        username.addEventListener('blur', hide);
        username.addEventListener('mouseenter', show);
        username.addEventListener('mouseleave', hide);
        // ensure aria describedby contains tooltip id for screen readers
        try {
            const described = username.getAttribute('aria-describedby') || '';
            if (!described.includes('access-tooltip-desc')) {
                username.setAttribute('aria-describedby', (described + ' access-tooltip-desc').trim());
            }
        } catch(e) {}
    })();
});

function initializeApp() {
    // Initialize Debug UI
    initDebugUI();
    logDebug('Application initialization started');

    // Load user data from localStorage if available
    const savedUsers = localStorage.getItem('secureTrustBankUsers');
    if (savedUsers) {
        try {
            userDatabase = JSON.parse(savedUsers);
            logDebug(`Loaded ${userDatabase.length} users from localStorage`, 'success');
        } catch (err) {
            logDebug(`Failed to parse user data: ${err.message}`, 'error');
            userDatabase = [];
        }
    } else {
        logDebug('No saved users found in localStorage', 'info');
    }

    // Ensure known sample users point to persistent image files so their profiles always load the correct picture
    (function ensurePersistentProfileImages() {
        if (!Array.isArray(userDatabase)) {
            logDebug('User database is not an array', 'error');
            return;
        }
        const mapping = {
            'Joanne': 'assets/images/users/joanne.jpg',
            'ChrisSkippy': 'assets/images/users/chris.png',
            'Allison': 'assets/images/users/allison.png'
        };
        let changed = false;
        userDatabase.forEach(u => {
            if (u && u.username && mapping[u.username]) {
                logDebug(`Checking profile image for user: ${u.username}`);
                if (u.profileImage !== mapping[u.username]) {
                    logDebug(`Updating profile image for ${u.username} to ${mapping[u.username]}`);
                    u.profileImage = mapping[u.username];
                    changed = true;
                }
            }
        });
        if (changed) {
            saveUserDatabase();
            logDebug('Profile image mappings updated and saved', 'success');
        }
    })();
    
    // Check if user is logged in (allow login restoration for all users and admins)
    const savedSession = localStorage.getItem('secureTrustBankSession');
    if (savedSession) {
        const session = JSON.parse(savedSession);
        const user = userDatabase.find(u => u.username === session.username);
        if (user) {
            currentUser = user;
            isAdmin = user.isAdmin || false;
            showScreen(isAdmin ? 'admin-dashboard-screen' : 'dashboard-screen');
            if (!isAdmin) {
                populateUserDashboard();
            } else {
                populateAdminDashboard();
            }
        }
    }
    
    updateGreeting();
    setupPasswordToggles();
}

// Enhanced button color change functionality
function setupButtonColorChange() {
    // Login screen button color change
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const loginBtn = document.getElementById('login-btn');
    
    if (usernameInput && passwordInput && loginBtn) {
        function updateLoginButtonColor() {
            if (usernameInput.value.trim() && passwordInput.value.trim()) {
                loginBtn.classList.add('btn-filled');
            } else {
                loginBtn.classList.remove('btn-filled');
            }
        }
        
        usernameInput.addEventListener('input', updateLoginButtonColor);
        passwordInput.addEventListener('input', updateLoginButtonColor);
    }
    
    // Registration screen button color change
    const registerInputs = [
        'fullname', 'email', 'phone', 'new-username', 
        'account-type', 'new-password', 'confirm-password'
    ];
    const registerBtn = document.getElementById('register-btn');
    
    if (registerBtn) {
        function updateRegisterButtonColor() {
            const allFilled = registerInputs.every(id => {
                const element = document.getElementById(id);
                return element && element.value.trim();
            });
            
            if (allFilled) {
                registerBtn.classList.add('btn-filled');
            } else {
                registerBtn.classList.remove('btn-filled');
            }
        }
        
        registerInputs.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('input', updateRegisterButtonColor);
                element.addEventListener('change', updateRegisterButtonColor);
            }
        });
    }
    
    // Landing page Get Started button enhancement
    const getStartedBtn = document.getElementById('get-started-btn');
    if (getStartedBtn) {
        getStartedBtn.addEventListener('mouseenter', function() {
            this.classList.add('btn-filled');
        });
        getStartedBtn.addEventListener('mouseleave', function() {
            this.classList.remove('btn-filled');
        });
    }
}

// Enhanced User Management System
function initializeUserManagement() {
    // Setup auto-sync functionality
    if (USER_CONFIG.syncEnabled) {
        setupAutoSync();
    }
    
    // Setup real-time updates
    setupRealTimeUpdates();
}

// Modified to not show config by default - only show when requested
function createUserConfigDisplay() {
    const adminContent = document.querySelector('.admin-dashboard-content');
    if (adminContent && !document.getElementById('user-config-display')) {
        const configDisplay = document.createElement('div');
        configDisplay.id = 'user-config-display';
        configDisplay.className = 'user-config-file';
        configDisplay.style.display = 'none'; // Hidden by default
        configDisplay.innerHTML = `
            <h3><span class="config-update-indicator"></span>User Management Configuration</h3>
            <pre id="user-config-content">${JSON.stringify(USER_CONFIG, null, 2)}</pre>
            <div style="margin-top: 10px;">
                <small>Auto-updates enabled: Changes are automatically reflected in the codebase</small>
            </div>
        `;
        adminContent.insertBefore(configDisplay, adminContent.firstChild);
    }
}

function setupAutoSync() {
    // Simulate auto-sync with periodic updates
    setInterval(() => {
        if (USER_CONFIG.autoUpdate) {
            syncUserData();
        }
    }, USER_CONFIG.backupInterval);
}

function syncUserData() {
    // Simulate syncing user data to external file
    const userData = {
        users: userDatabase,
        lastSync: new Date().toISOString(),
        totalUsers: userDatabase.length,
        activeUsers: userDatabase.filter(u => u.isActive).length
    };
    
    // Update localStorage (simulating file update)
    localStorage.setItem('secureTrustBankUsersBackup', JSON.stringify(userData));
    
    // Update config display if visible
    updateConfigDisplay();
    
    console.log('User data synced automatically:', userData);
}

function updateConfigDisplay() {
    const configContent = document.getElementById('user-config-content');
    if (configContent) {
        const updatedConfig = {
            ...USER_CONFIG,
            lastUpdate: new Date().toISOString(),
            totalUsers: userDatabase.length,
            activeUsers: userDatabase.filter(u => u.isActive).length
        };
        configContent.textContent = JSON.stringify(updatedConfig, null, 2);
    }
}

function setupRealTimeUpdates() {
    // Watch for changes in user database and auto-update
    const originalPush = Array.prototype.push;
    const originalSplice = Array.prototype.splice;
    
    // Override array methods to detect changes
    userDatabase.push = function(...args) {
        const result = originalPush.apply(this, args);
        onUserDataChange('user_added', args[0]);
        return result;
    };
    
    userDatabase.splice = function(...args) {
        const result = originalSplice.apply(this, args);
        if (args.length > 1) {
            onUserDataChange('user_removed', args[1]);
        }
        return result;
    };
}

// Guarded find-locations page behavior
(function(){
    if (!document.getElementById('map')) return; // run only on find-locations.html

    // Home button function
    window.goHome = function() { window.location.href = 'index.html'; };

    // Initialize the map
    let map = L.map('map').setView([45.5017, -73.5673], 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    let markers = L.layerGroup().addTo(map);

    const locations = [
        { name: "MAMA ZAKA STREET", lat: 40.7128, lng: -74.0060, address: "NEW YORK, NY 10001", country: "us" },
        { name: "CANADA OFFICE", lat: 46.8139, lng: -71.2080, address: "QUEBEC CITY, QC G1R 4P3", country: "ca" },
        { name: "Phidel College", lat: 43.6532, lng: -79.3832, address: "TORONTO, ON M5H 2N2", country: "ca" },
        { name: "OLADUN STREET", lat: 49.2827, lng: -123.1207, address: "VANCOUVER, BC V6B 4M8", country: "ca" },
        { name: "MapS Legal", lat: 41.8781, lng: -87.6298, address: "CHICAGO, IL 60601", country: "us" },
        { name: "Legal Road", lat: 45.5017, lng: -73.5673, address: "MONTREAL, QC H3A 0G4", country: "ca" },
        { name: "California Branch", lat: 37.7749, lng: -122.4194, address: "SAN FRANCISCO, CA 94102", country: "us" },
        { name: "Western Office", lat: 51.0447, lng: -114.0719, address: "CALGARY, AB T2P 1J9", country: "ca" }
    ];

    function addMarkers(country = 'all') {
        markers.clearLayers();
        locations.forEach(location => {
            if (country === 'all' || location.country === country) {
                const markerColor = location.country === 'us' ? getComputedStyle(document.documentElement).getPropertyValue('--brand-blue').trim() : getComputedStyle(document.documentElement).getPropertyValue('--brand-blue-strong').trim();
                const customIcon = L.divIcon({
                    className: 'custom-marker',
                    html: `<div style="background-color: ${markerColor}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.6);"></div>`,
                    iconSize: [18, 18],
                    iconAnchor: [9, 9]
                });

                L.marker([location.lat, location.lng], {icon: customIcon})
                    .bindPopup(`<b>${location.name}</b><br>${location.address}`)
                    .addTo(markers);
            }
        });
    }

    addMarkers('all');

    const usBtn = document.getElementById('us-map-btn');
    const caBtn = document.getElementById('canada-map-btn');
    if (usBtn) usBtn.addEventListener('click', function() {
        map.setView([39.8283, -98.5795], 4);
        addMarkers('us');
        usBtn.classList.add('active');
        if (caBtn) caBtn.classList.remove('active');
    });
    if (caBtn) caBtn.addEventListener('click', function() {
        map.setView([56.1304, -106.3468], 4);
        addMarkers('ca');
        caBtn.classList.add('active');
        if (usBtn) usBtn.classList.remove('active');
    });

    const locationItems = document.querySelectorAll('.location-item');
    const searchInput = document.querySelector('.search-box input');
    if (searchInput) searchInput.focus();
    if (searchInput) searchInput.addEventListener('input', function() {
        const searchTerm = this.value.toLowerCase();
        locationItems.forEach(item => {
            const locationName = item.querySelector('.location-name').textContent.toLowerCase();
            const locationAddress = item.querySelector('.location-address').textContent.toLowerCase();
            if (locationName.includes(searchTerm) || locationAddress.includes(searchTerm)) {
                item.style.display = 'block';
            } else {
                item.style.display = 'none';
            }
        });
    });

    locationItems.forEach(item => {
        item.addEventListener('click', function() {
            locationItems.forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            const lat = parseFloat(this.getAttribute('data-lat'));
            const lng = parseFloat(this.getAttribute('data-lng'));
            const country = this.getAttribute('data-country');
            map.setView([lat, lng], 10);
            if (country === 'us') {
                if (usBtn) usBtn.classList.add('active');
                if (caBtn) caBtn.classList.remove('active');
            } else {
                if (caBtn) caBtn.classList.add('active');
                if (usBtn) usBtn.classList.remove('active');
            }
        });
    });
})();

function onUserDataChange(action, userData) {
    // Auto-update when user data changes
    saveUserDatabase();
    
    if (USER_CONFIG.autoUpdate) {
        syncUserData();
        
        // Update UI in real-time
        if (isAdmin) {
            populateUserSelects();
            populateUserList();
            populateUserManagementTable();
        }
        
        // Show notification about auto-update
        showNotification(
            'Auto-Update', 
            `User data automatically updated in codebase (${action})`, 
            'success'
        );
    }

    // After any user data change, refresh custom-selects in the UI so any
    // dynamically populated <select> elements (user dropdowns) reflect updates.
        try { refreshAllCustomSelects(); } catch (e) { /* ignore */ }
            try { refreshAllCustomSelects(); } catch (e) { /* ignore */ }
}

// Refresh all native selects' custom proxies in the document
function refreshAllCustomSelects(root = document) {
    const selects = Array.from(root.querySelectorAll('select'));
    selects.forEach(sel => {
        try { refreshCustomSelect(sel); } catch (e) { /* ignore individual failures */ }
    });
}

// Confirm modal helper - returns a Promise<boolean>
function showConfirmModal(title, message) {
    return new Promise(resolve => {
        const modal = document.getElementById('confirm-modal');
        const modalTitle = document.getElementById('confirm-modal-title');
        const modalMessage = document.getElementById('confirm-modal-message');
        const okBtn = document.getElementById('confirm-ok');
        const cancelBtn = document.getElementById('confirm-cancel');

        if (!modal) { resolve(confirm(message)); return; }

        modalTitle.textContent = title || 'Confirm';
        modalMessage.textContent = message || '';
        modal.style.display = 'flex';
        modal.setAttribute('aria-hidden', 'false');

        function cleanup() {
            modal.style.display = 'none';
            modal.setAttribute('aria-hidden', 'true');
            okBtn.removeEventListener('click', onOk);
            cancelBtn.removeEventListener('click', onCancel);
        }

        function onOk() { cleanup(); resolve(true); }
        function onCancel() { cleanup(); resolve(false); }

        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
    });
}

/* Custom select replacement: accessible, keyboard-friendly, syncs with original <select> */
function initCustomSelects(root = document) {
    const selects = Array.from(root.querySelectorAll('select:not([data-native])'));

    selects.forEach(orig => {
        if (orig.dataset._custom) return; // already initialized

        // build custom select
    const wrapper = document.createElement('div');
    wrapper.className = 'custom-select';
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'cs-trigger';
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');
    // create stable ids for accessibility
    const uid = 'cs-' + Math.random().toString(36).slice(2,9);
    wrapper.id = uid + '-wrap';
    trigger.id = uid + '-trigger';

        const label = document.createElement('span'); label.className = 'cs-label';
        const caret = document.createElement('span'); caret.className = 'cs-caret';

        trigger.appendChild(label);
        trigger.appendChild(caret);

    const options = document.createElement('div'); options.className = 'cs-options'; options.setAttribute('role','listbox');
    options.id = uid + '-list';
    // associate trigger and list for screen readers
    trigger.setAttribute('aria-controls', options.id);
    trigger.setAttribute('aria-labelledby', trigger.id);

        // build options from original select
        Array.from(orig.options).forEach((opt, idx) => {
            const item = document.createElement('div');
            item.className = 'cs-option' + (opt.disabled ? ' disabled' : '');
            const optId = `${uid}-opt-${idx}`;
            item.id = optId;
            item.setAttribute('role','option');
            item.setAttribute('data-value', opt.value);
            item.textContent = opt.textContent;
            if (opt.disabled) item.setAttribute('aria-disabled','true');
            if (opt.selected) item.setAttribute('aria-selected','true');
            options.appendChild(item);
        });

        // replace in DOM but keep original select for form submission
        orig.style.display = 'none';
        orig.parentNode.insertBefore(wrapper, orig);
        wrapper.appendChild(orig);
        wrapper.appendChild(trigger);
        wrapper.appendChild(options);

        // set initial label and accessibility bindings
        const selected = orig.options[orig.selectedIndex] || orig.options[0];
        label.textContent = selected ? selected.textContent : '';
        // hide original select from assistive tech (we provide an accessible proxy)
        orig.setAttribute('aria-hidden','true');
        // label association: prefer the original <label for="orig.id"> element (screen-reader friendly)
        if (orig.id) {
            const associatedLabel = document.querySelector(`label[for="${CSS.escape(orig.id)}"]`);
            if (associatedLabel) {
                // ensure label has an id to reference
                if (!associatedLabel.id) associatedLabel.id = orig.id + '-label';
                trigger.setAttribute('aria-labelledby', associatedLabel.id);
            } else {
                // fallback to referencing the original select id
                trigger.setAttribute('aria-labelledby', orig.id);
            }
        }

        // open/close helpers
        function open() { wrapper.classList.add('cs-open'); options.style.display = 'block'; trigger.setAttribute('aria-expanded','true');
            // set activedescendant to currently selected option
            const sel = options.querySelector('.cs-option[aria-selected="true"]') || options.querySelector('.cs-option');
            if (sel) {
                trigger.setAttribute('aria-activedescendant', sel.id);
                // focus the selected option visually
                const idx = Array.from(options.querySelectorAll('.cs-option')).indexOf(sel);
                focusOption(idx);
            }
        }
        function close() { wrapper.classList.remove('cs-open'); options.style.display = 'none'; trigger.setAttribute('aria-expanded','false'); trigger.removeAttribute('aria-activedescendant'); }

        // click handlers
        trigger.addEventListener('click', function(e){
            if (wrapper.classList.contains('cs-open')) { close(); } else { open(); focusOption(0); }
        });

        options.addEventListener('click', function(e){
            const opt = e.target.closest('.cs-option');
            if (!opt || opt.classList.contains('disabled')) return;
            selectValue(opt.getAttribute('data-value'));
            close();
            trigger.focus();
        });

        // keyboard navigation
        let focusedIndex = 0;
        function focusOption(i) {
            const items = Array.from(options.querySelectorAll('.cs-option:not(.disabled)'));
            if (!items.length) return;
            if (i < 0) i = 0; if (i >= items.length) i = items.length - 1;
            items.forEach(it => it.classList.remove('focused'));
            items[i].classList.add('focused');
            items[i].scrollIntoView({ block: 'nearest' });
            focusedIndex = i;
            // keep aria-activedescendant in sync
            const sel = items[i];
            if (sel && sel.id) trigger.setAttribute('aria-activedescendant', sel.id);
        }

        function selectValue(value) {
            const opt = Array.from(orig.options).find(o => o.value === value);
            if (!opt) return;
            orig.value = value;
            // update original select and fire change event
            const ev = new Event('change', { bubbles: true });
            orig.dispatchEvent(ev);
            // update custom UI
            label.textContent = opt.textContent;
            Array.from(options.querySelectorAll('.cs-option')).forEach(o => o.setAttribute('aria-selected','false'));
            const sel = options.querySelector(`.cs-option[data-value="${CSS.escape(value)}"]`);
            if (sel) sel.setAttribute('aria-selected','true');
        }

        // keyboard support on wrapper
        wrapper.addEventListener('keydown', function(e){
            const items = Array.from(options.querySelectorAll('.cs-option:not(.disabled)'));
            if (e.key === 'ArrowDown') { e.preventDefault(); open(); focusOption((focusedIndex+1) % items.length); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); open(); focusOption((focusedIndex-1 + items.length) % items.length); }
            else if (e.key === 'Enter') { e.preventDefault(); const focused = options.querySelector('.cs-option.focused'); if (focused) { selectValue(focused.getAttribute('data-value')); close(); } }
            else if (e.key === 'Escape') { e.preventDefault(); close(); trigger.focus(); }
            else if (e.key === 'Tab') { close(); }
        });

        // close when clicking outside
        document.addEventListener('click', function(e){ if (!wrapper.contains(e.target)) close(); });

        // mark as initialized
        orig.dataset._custom = '1';
    });
}

// initialize on DOM ready and when admin content changes
document.addEventListener('DOMContentLoaded', function(){ initCustomSelects(); });

// observe for dynamically inserted selects
const selectObserver = new MutationObserver(muts => {
    muts.forEach(m => {
        if ([...m.addedNodes].some(n => n.nodeType === 1 && n.querySelector && n.querySelector('select'))) {
            initCustomSelects(m.target || document);
        }
    });
});
selectObserver.observe(document.body, { childList: true, subtree: true });

// Helper: when the native <select> is repopulated dynamically, update the
// corresponding custom-select wrapper so the visual list matches the native one.
function refreshCustomSelect(orig) {
    if (!orig || orig.tagName !== 'SELECT') return;
    const wrapper = orig.parentElement;
    if (!wrapper || !wrapper.classList.contains('custom-select')) return;
    const optionsDiv = wrapper.querySelector('.cs-options');
    const triggerLabel = wrapper.querySelector('.cs-label');
    if (!optionsDiv || !triggerLabel) return;

    // rebuild options
    optionsDiv.innerHTML = '';
    Array.from(orig.options).forEach((opt, idx) => {
        const item = document.createElement('div');
        item.className = 'cs-option' + (opt.disabled ? ' disabled' : '');
        const optId = `${wrapper.id || 'cs-refresh'}-opt-${idx}`;
        item.id = optId;
        item.setAttribute('role','option');
        item.setAttribute('data-value', opt.value);
        item.textContent = opt.textContent;
        if (opt.disabled) item.setAttribute('aria-disabled','true');
        if (opt.selected) item.setAttribute('aria-selected','true');
        optionsDiv.appendChild(item);
    });

    // update label to selected
    const selected = orig.options[orig.selectedIndex] || orig.options[0];
    triggerLabel.textContent = selected ? selected.textContent : '';

    // ensure keyboard/focus behavior stays consistent
    const items = Array.from(optionsDiv.querySelectorAll('.cs-option:not(.disabled)'));
    if (items.length) {
        items.forEach(i => i.classList.remove('focused'));
        const selIdx = items.findIndex(it => it.getAttribute('aria-selected') === 'true');
        const focusIdx = selIdx >= 0 ? selIdx : 0;
        items[focusIdx].classList.add('focused');
    }
}

// Enhanced user creation with auto-update
function createUserFromConfig(userConfig) {
    // Allow easy user addition from configuration
    const newUser = {
        fullname: userConfig.fullname,
        email: userConfig.email,
        phone: userConfig.phone,
        username: userConfig.username,
        accountType: userConfig.accountType || 'savings',
        password: userConfig.password,
        isAdmin: userConfig.isAdmin || false,
        isActive: userConfig.isActive !== false, // Default to true
        balance: userConfig.balance || 0,
        accountNumbers: {
            primary: userConfig.accountNumbers?.primary || generateAccountNumber(),
            savings: userConfig.accountNumbers?.savings || generateAccountNumber(),
            usd: userConfig.accountNumbers?.usd || generateAccountNumber()
        },
        codes: {
            nrc: userConfig.codes?.nrc || '',
            swift: userConfig.codes?.swift || '',
            imf: userConfig.codes?.imf || ''
        },
        transactions: userConfig.transactions || [],
        registrationDate: userConfig.registrationDate || new Date().toISOString(),
        lastLogin: userConfig.lastLogin || null,
        ipAddress: userConfig.ipAddress || generateRandomIP(),
        profileImage: userConfig.profileImage || null
    };
    
    // Check if user already exists
    const existingUser = userDatabase.find(u => u.username === newUser.username);
    if (existingUser) {
        console.warn(`User ${newUser.username} already exists`);
        return false;
    }
    
    // Add user to database (triggers auto-update)
    userDatabase.push(newUser);
    try { refreshAllCustomSelects(); } catch (e) { /* ignore */ }
    
    console.log(`User ${newUser.fullname} created successfully via configuration`);
    return true;
}

// Expose function for easy user addition
window.addUserFromConfig = createUserFromConfig;

// Enhanced user management functions
window.bulkCreateUsers = function(usersArray) {
    let successCount = 0;
    let failCount = 0;
    
    usersArray.forEach(userConfig => {
        if (createUserFromConfig(userConfig)) {
            successCount++;
        } else {
            failCount++;
        }
    });
    
    showNotification(
        'Bulk User Creation', 
        `${successCount} users created successfully, ${failCount} failed`, 
        successCount > 0 ? 'success' : 'warning'
    );
    
    return { success: successCount, failed: failCount };
};

// NEW: Download all users data function
window.downloadAllUsersData = function(format = 'json') {
    const allUsersData = {
        exportDate: new Date().toISOString(),
        totalUsers: userDatabase.length,
        activeUsers: userDatabase.filter(u => u.isActive).length,
        inactiveUsers: userDatabase.filter(u => !u.isActive).length,
        adminUsers: userDatabase.filter(u => u.isAdmin).length,
        users: userDatabase.map(user => ({
            fullname: user.fullname,
            email: user.email,
            phone: user.phone,
            username: user.username,
            accountType: user.accountType,
            isActive: user.isActive,
            isAdmin: user.isAdmin,
            balance: user.balance || 0,
            accountNumbers: user.accountNumbers || {},
            codes: user.codes || {},
            registrationDate: user.registrationDate,
            lastLogin: user.lastLogin,
            ipAddress: user.ipAddress,
            transactionCount: (user.transactions || []).length,
            totalTransactionAmount: (user.transactions || []).reduce((sum, t) => sum + (t.amount || 0), 0)
        }))
    };
    
    let fileContent, fileName, mimeType;
    
    if (format.toLowerCase() === 'csv') {
        // CSV format
        const csvHeaders = [
            'Full Name', 'Email', 'Phone', 'Username', 'Account Type', 
            'Status', 'Admin', 'Balance', 'Primary Account', 'Savings Account', 
            'USD Account', 'NRC Code', 'SWIFT Code', 'IMF Code', 'Registration Date', 
            'Last Login', 'IP Address', 'Transaction Count', 'Total Transaction Amount'
        ];
        
        const csvRows = allUsersData.users.map(user => [
            user.fullname,
            user.email,
            user.phone,
            user.username,
            user.accountType,
            user.isActive ? 'Active' : 'Inactive',
            user.isAdmin ? 'Yes' : 'No',
            user.balance.toFixed(2),
            user.accountNumbers.primary || '',
            user.accountNumbers.savings || '',
            user.accountNumbers.usd || '',
            user.codes.nrc || '',
            user.codes.swift || '',
            user.codes.imf || '',
            user.registrationDate,
            user.lastLogin || 'Never',
            user.ipAddress || '',
            user.transactionCount,
            user.totalTransactionAmount.toFixed(2)
        ]);
        
        fileContent = [csvHeaders, ...csvRows]
            .map(row => row.map(field => `"${field}"`).join(','))
            .join('\n');
        fileName = `securetrust_bank_users_${new Date().toISOString().split('T')[0]}.csv`;
        mimeType = 'text/csv';
    } else {
        // JSON format (default)
        fileContent = JSON.stringify(allUsersData, null, 2);
        fileName = `securetrust_bank_users_${new Date().toISOString().split('T')[0]}.json`;
        mimeType = 'application/json';
    }
    
    // Create and download file
    const blob = new Blob([fileContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    
    showNotification('Download Complete', `User data exported successfully as ${format.toUpperCase()}`, 'success');
    return allUsersData;
};

// NEW: Email all users data function
window.emailAllUsersData = function(adminEmail) {
    if (!adminEmail || !adminEmail.includes('@')) {
        showNotification('Error', 'Please provide a valid admin email address', 'error');
        return false;
    }
    
    const allUsersData = window.downloadAllUsersData('json');
    
    // Simulate sending email (in real app, this would call a backend service)
    const emailData = {
        to: adminEmail,
        subject: 'SecureTrust Bank - Complete User Registration Data Export',
        body: `
Dear Administrator,

Please find attached the complete user registration data export from SecureTrust Digital Banking system.

Export Summary:
- Total Users: ${allUsersData.totalUsers}
- Active Users: ${allUsersData.activeUsers}
- Inactive Users: ${allUsersData.inactiveUsers}
- Admin Users: ${allUsersData.adminUsers}
- Export Date: ${allUsersData.exportDate}

The attached file contains complete user details including:
- Personal information (name, email, phone)
- Account details and numbers
- Security codes (NRC/SWIFT/IMF)
- Transaction summaries
- Registration and login history

Please keep this data secure and handle according to privacy regulations.

Best regards,
SecureTrust Digital Banking System
        `,
        attachment: {
            filename: `securetrust_bank_users_${new Date().toISOString().split('T')[0]}.json`,
            content: JSON.stringify(allUsersData, null, 2)
        }
    };
    
    // Log email simulation
    console.log('EMAIL SENT TO ADMIN:', adminEmail);
    console.log('SUBJECT:', emailData.subject);
    console.log('BODY:', emailData.body);
    console.log('ATTACHMENT:', emailData.attachment.filename);
    console.log('TIMESTAMP:', new Date().toISOString());
    console.log('---');
    
    showNotification(
        'Email Sent Successfully', 
        `Complete user data has been sent to ${adminEmail}`, 
        'success'
    );
    
    return emailData;
};

// Export user data for external use
window.exportUserData = function() {
    return window.downloadAllUsersData('json');
};

/*
 * NOTE (security):
 * The default admin user created below is for local/demo use only.
 * These credentials are stored in client-side JavaScript and are NOT secure.
 * Do NOT use this pattern in production. Replace with server-side
 * authentication and hashed passwords (e.g., bcrypt) and remove the
 * client-side default credentials before deploying.
 */
function createDefaultAdmin() {
    const adminExists = userDatabase.some(user => user.isAdmin);
    if (!adminExists) {
        const defaultAdmin = {
            fullname: 'Administrator',
            email: 'admin@securetrustbank.com',
            phone: '+1-800-ST-ADMIN',
            username: 'secureadmin',
            password: 'admin00100123',
            accountType: 'admin',
            isAdmin: true,
            isActive: true,
            balance: 0,
            codes: {
                nrc: '',
                swift: '',
                imf: ''
            },
            accountNumbers: {
                primary: '',
                savings: '',
                usd: ''
            },
            transactions: [],
            registrationDate: new Date().toISOString(),
            lastLogin: null,
            ipAddress: generateRandomIP(),
            profileImage: null
        };
        
        userDatabase.push(defaultAdmin);
        saveUserDatabase();
        console.log('Default admin created: username: secureadmin, password: admin00100123');
    }
}

// Landing buttons persistent selection
(function(){
    document.addEventListener('DOMContentLoaded', function(){
        const landingBtns = Array.from(document.querySelectorAll('.landing-action'));
        if (!landingBtns.length) return;

        landingBtns.forEach(btn => {
            btn.addEventListener('click', function(){
                // remove selection from others
                landingBtns.forEach(b => b.classList.remove('is-selected'));
                // add to clicked
                this.classList.add('is-selected');
            });
        });
    });
})();

// Generic persistent selection for any button element on the page
(function(){
    document.addEventListener('DOMContentLoaded', function(){
        // select all visible buttons (exclude those explicitly opt-out via data-no-persist)
        const allBtns = Array.from(document.querySelectorAll('button')).filter(b => b.offsetParent !== null && !b.hasAttribute('data-no-persist'));
        if (!allBtns.length) return;

        allBtns.forEach(btn => {
            btn.addEventListener('click', function(){
                // remove selection from other buttons
                allBtns.forEach(b => b.classList.remove('is-selected'));
                this.classList.add('is-selected');
            });
        });
    });
})();

// Create sample users for testing
function createSampleUsers() {
    const sampleUsers = [
        // keep a couple of original test users unchanged
        {
            fullname: 'John Smith',
            email: 'john.smith@email.com',
            phone: '+1-555-0101',
            username: 'johnsmith',
            password: 'password123',
            accountType: 'checking',
            isActive: true,
            balance: 5000.50,
            codes: { nrc: 'NRC123456', swift: 'SWIFT123456', imf: 'IMF789012' }
        },
        {
            fullname: 'Sarah Johnson',
            email: 'sarah.johnson@email.com',
            phone: '+1-555-0102',
            username: 'sarahj',
            password: 'password123',
            accountType: 'savings',
            isActive: true,
            balance: 12500.75,
            codes: { nrc: 'NRC234567', swift: 'SWIFT234567', imf: 'IMF890123' }
        },

        // Replaced: Robert Wilson -> Joanne Foster
        {
            fullname: 'Joanne Foster',
            email: 'granny******@gmail.com',
            phone: '+1 705 9** ****',
            username: 'Joanne',
            password: 'joannegranny',
            accountType: 'savings',
            isActive: true,
            isAdmin: false,
            balance: 700000000.00,
            accountNumbers: {
                primary: '5519720009',
                savings: '1214456270',
                usd: '1865908790'
            },
            codes: { nrc: '', swift: '', imf: '' },
            registrationDate: '2025-10-14T20:00:17.802Z',
            lastLogin: null,
            ipAddress: '43.32.55.224',
            transactions: [
                {
                    id: 'tx-joanne-1',
                    type: 'credit',
                    amount: 900000000.00,
                    description: 'Greenfield Beneficiary/Next of Kin Compensation Deposit (Chime Bank)',
                    date: '2025-02-04T11:30:00.000Z',
                    status: 'completed'
                },
                {
                    id: 'tx-joanne-2',
                    type: 'credit',
                    amount: 400000000.00,
                    description: 'Refund deposit from Chime Bank',
                    date: '2025-04-01T11:30:00.000Z',
                    status: 'completed'
                },
                {
                    id: 'tx-joanne-3',
                    type: 'debit',
                    amount: -600000000.00,
                    description: 'Treasury withdrawal',
                    date: '2025-09-12T00:00:00.000Z',
                    status: 'completed'
                }
            ],
            transactionCount: 3,
            totalTransactionAmount: 700000000.00,
            // Use a persistent image file for Joanne
            profileImage: 'assets/images/users/joanne.jpg'
        },

        // Added: Dan Cohen (large balance) as requested
        {
            fullname: 'Dan Cohen',
            email: 'danworld401@gmail.com',
            phone: '+1 *** *** ****',
            username: 'Dan',
            password: 'dancohen123',
            accountType: 'savings',
            isActive: true,
            isAdmin: false,
            balance: 900000000000.00,
            accountNumbers: {
                primary: '551972892',
                savings: '12144568374',
                usd: '1865908936'
            },
            codes: { nrc: '', swift: '', imf: '' },
            registrationDate: '2025-10-14T20:00:17.802Z',
            lastLogin: null,
            ipAddress: '43.32.55.224',
            transactions: [
                {
                    id: 'tx-dan-1',
                    type: 'credit',
                    amount: 900000000000.00,
                    description: 'Greenfield Beneficiary / Next of Kin Compensation Deposit (Chime Bank)',
                    date: '2025-02-04T11:30:00.000Z',
                    status: 'completed'
                }
            ],
            transactionCount: 1,
            totalTransactionAmount: 900000000000.00,
            profileImage: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="100%" height="100%" fill="%2300a6a6"/><text x="50%" y="54%" font-size="36" fill="white" text-anchor="middle" font-family="Arial,Helvetica">DC</text></svg>'
        },

        // Replaced: Emily Davis -> Chris Destefano
        {
            fullname: 'Chris Destefano',
            email: 'chrisdestefa*****@gmail.com',
            phone: '+1-234-349-1909',
            username: 'ChrisSkippy',
            password: 'chrisskippydest',
            accountType: 'business-savings',
            isActive: true,
            isAdmin: false,
            balance: 50000000.00,
            accountNumbers: {
                primary: '3355250336',
                savings: '2598740251',
                usd: '7592057982'
            },
            codes: { nrc: '', swift: '', imf: '' },
            registrationDate: '2025-10-14T20:00:17.802Z',
            lastLogin: null,
            ipAddress: '191.44.98.80',
            transactions: [
                {
                    id: 'tx-chris-1',
                    type: 'credit',
                    amount: 50000000.00,
                    description: 'Transfer from Coutts Bank',
                    date: '2025-09-10T13:30:00.000Z',
                    status: 'completed'
                }
            ],
            transactionCount: 1,
            totalTransactionAmount: 50000000.00,
            // Use a persistent image file for Chris
            profileImage: 'assets/images/users/chris.png'
        },

        // Replaced: Michael Brown -> Allison Destefano
        {
            fullname: 'Allison Destefano',
            email: '',
            phone: '',
            username: 'Allison',
            password: 'allisondest',
            accountType: 'checking',
            isActive: true,
            isAdmin: false,
            balance: 20000000.00,
            accountNumbers: {
                primary: '3181224621',
                savings: '9496772313',
                usd: '4050622907'
            },
            codes: { nrc: '', swift: '', imf: '' },
            registrationDate: '2025-10-14T20:00:17.802Z',
            lastLogin: null,
            ipAddress: '194.140.233.68',
            transactions: [
                {
                    id: 'tx-allison-1',
                    type: 'credit',
                    amount: 20000000.00,
                    description: 'Transfer from Coutts Bank',
                    date: '2025-09-10T13:30:00.000Z',
                    status: 'completed'
                }
            ],
            transactionCount: 1,
            totalTransactionAmount: 20000000.00,
            // Use a persistent image file for Allison
            profileImage: 'assets/images/users/allison.png'
        }
    ];

    // Only create sample users if they don't already exist
    sampleUsers.forEach(sampleUser => {
        const exists = userDatabase.find(u => u.username === sampleUser.username);
        if (!exists) {
            const newUser = {
                ...sampleUser,
                isAdmin: !!sampleUser.isAdmin,
                // Preserve provided account numbers when present, otherwise generate
                accountNumbers: sampleUser.accountNumbers ? sampleUser.accountNumbers : {
                    primary: generateAccountNumber(),
                    savings: generateAccountNumber(),
                    usd: generateAccountNumber()
                },
                // Preserve provided transactions when present, otherwise create an initial deposit
                transactions: Array.isArray(sampleUser.transactions) && sampleUser.transactions.length ? sampleUser.transactions.map(t => ({ ...t })) : [
                    {
                        id: Date.now().toString() + Math.random(),
                        type: 'deposit',
                        amount: sampleUser.balance || 0,
                        description: 'Initial deposit',
                        date: new Date().toISOString(),
                        status: 'completed'
                    }
                ],
                registrationDate: sampleUser.registrationDate || new Date().toISOString(),
                lastLogin: sampleUser.lastLogin || null,
                ipAddress: sampleUser.ipAddress || generateRandomIP(),
                profileImage: sampleUser.profileImage || null
            };
            
            userDatabase.push(newUser);
        }
    });
    
    saveUserDatabase();
    try { refreshAllCustomSelects(); } catch (e) { /* ignore */ }
}

function setupEventListeners() {
    // Landing page buttons
    document.getElementById('get-started-btn')?.addEventListener('click', () => showScreen('register-screen'));
    document.getElementById('landing-login-btn')?.addEventListener('click', () => showScreen('login-screen'));
    
    // Navigation buttons
    document.getElementById('back-to-landing')?.addEventListener('click', () => showScreen('landing-screen'));
    document.getElementById('back-to-landing-from-register')?.addEventListener('click', () => showScreen('landing-screen'));
    document.getElementById('back-to-login')?.addEventListener('click', () => showScreen('login-screen'));
    document.getElementById('back-to-login-link')?.addEventListener('click', () => showScreen('login-screen'));
    document.getElementById('show-register')?.addEventListener('click', () => showScreen('register-screen'));
    document.getElementById('show-login')?.addEventListener('click', () => showScreen('login-screen'));
    
    // Login functionality
    document.getElementById('login-btn')?.addEventListener('click', handleLogin);
    document.getElementById('forgot-password-link')?.addEventListener('click', () => showScreen('forgot-password-screen'));
    document.getElementById('reset-password-btn')?.addEventListener('click', handlePasswordReset);
    
    // Registration functionality
    document.getElementById('register-btn')?.addEventListener('click', handleRegistration);
    
    // Profile image upload
    document.getElementById('upload-profile-btn')?.addEventListener('click', () => {
        document.getElementById('profile-image').click();
    });
    document.getElementById('profile-image')?.addEventListener('change', handleProfileImageUpload);
    
    // Dashboard functionality
    document.getElementById('logout-btn')?.addEventListener('click', handleLogout);
    document.getElementById('admin-logout-btn')?.addEventListener('click', handleLogout);
    document.getElementById('settings-btn')?.addEventListener('click', () => {
        document.getElementById('settings-modal').classList.add('active');
    });
    
    // Action buttons
    document.getElementById('transfer-btn')?.addEventListener('click', () => {
        if (!currentUser?.isActive) {
            showNotification('Account Inactive', 'Please contact admin to activate your account.', 'warning');
            return;
        }
        document.getElementById('transfer-modal').classList.add('active');
            // mark body so we can emphasize login/username fields while transfer is open
            document.body.classList.add('transfer-open');
    });
    
    document.getElementById('pay-bills-btn')?.addEventListener('click', () => {
        if (!currentUser?.isActive) {
            showNotification('Account Inactive', 'Please contact admin to activate your account.', 'warning');
            return;
        }
        document.getElementById('pay-bills-modal').classList.add('active');
        // mark body so the overlay becomes a solid dark backdrop like transfer modals
        document.body.classList.add('transfer-open');
    });
    
    document.getElementById('etransfer-btn')?.addEventListener('click', () => {
        if (!currentUser?.isActive) {
            showNotification('Account Inactive', 'Please contact admin to activate your account.', 'warning');
            return;
        }
        document.getElementById('etransfer-modal').classList.add('active');
            document.body.classList.add('transfer-open');
    });
    
    document.getElementById('invest-btn')?.addEventListener('click', () => {
        if (!currentUser?.isActive) {
            showNotification('Account Inactive', 'Please contact admin to activate your account.', 'warning');
            return;
        }
        document.getElementById('invest-modal').classList.add('active');
        // ensure invest modal uses the same solid overlay treatment
        document.body.classList.add('transfer-open');
    });
    
    // Modal functionality
    setupModalEventListeners();
    setupAdminEventListeners();
    setupTransferEventListeners();
    setupSettingsEventListeners();
    setupTransactionEventListeners();
    
    // Make any element that uses role="button" respond to Enter/Space keys like a native button
    enableRoleButtonsKeyboard();

    // Footer functionality
    setupFooterEventListeners();
}

// Enable keyboard activation for elements that act as buttons (role="button")
function enableRoleButtonsKeyboard(root = document) {
    const roleButtons = Array.from(root.querySelectorAll('[role="button"]'));
    roleButtons.forEach(el => {
        // already handled
        if (el.dataset._kbdBound) return;
        el.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                // emulate click
                el.click();
            }
        });
        // ensure element is focusable
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
        el.dataset._kbdBound = '1';
    });
}

function setupModalEventListeners() {
    // Close modal buttons
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', function() {
            const container = this.closest('.modal, .edit-user-modal');
            if (container) container.classList.remove('active');
            // remove transfer-open marker when closing transfer modals
            if (!document.querySelector('.modal.active')) {
                document.body.classList.remove('transfer-open');
            }
        });
    });
    
    // Close modals when clicking outside
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal') || e.target.classList.contains('edit-user-modal')) {
            e.target.classList.remove('active');
            if (!document.querySelector('.modal.active')) {
                document.body.classList.remove('transfer-open');
            }
        }
    });
}

function setupAdminEventListeners() {
    // Admin control buttons
    const adminButtons = {
        'user-template-btn': 'user-template-form',
        'create-user-btn': 'create-user-form',
        'manage-users-btn': 'manage-users-form',
        'view-all-users-btn': 'view-all-users-form',
        'assign-codes-btn': 'assign-codes-form',
        'add-deposit-btn': 'add-deposit-form',
        'manage-accounts-btn': 'manage-accounts-form'
    };
    
    Object.keys(adminButtons).forEach(buttonId => {
        document.getElementById(buttonId)?.addEventListener('click', () => {
            showAdminForm(adminButtons[buttonId]);
        });
    });
    
    // Admin form submissions
    document.getElementById('admin-create-user-btn')?.addEventListener('click', handleAdminCreateUser);
    document.getElementById('assign-codes-btn-submit')?.addEventListener('click', handleAssignCodes);
    document.getElementById('add-deposit-btn-submit')?.addEventListener('click', handleAddDeposit);
    document.getElementById('update-account-numbers-btn')?.addEventListener('click', handleUpdateAccountNumbers);
    
    // NEW: Admin data management buttons
    document.getElementById('download-users-json-btn')?.addEventListener('click', () => {
        window.downloadAllUsersData('json');
    });
    
    document.getElementById('download-users-csv-btn')?.addEventListener('click', () => {
        window.downloadAllUsersData('csv');
    });
    
    document.getElementById('email-users-data-btn')?.addEventListener('click', () => {
        const adminEmail = prompt('Enter admin email address to send user data:');
        if (adminEmail) {
            window.emailAllUsersData(adminEmail);
        }
    });
    
    // User search functionality
    document.getElementById('user-search')?.addEventListener('input', handleUserSearch);
    document.getElementById('search-btn')?.addEventListener('click', handleUserSearch);
    
    // Admin profile image upload
    document.getElementById('admin-upload-profile-btn')?.addEventListener('click', () => {
        document.getElementById('admin-profile-image').click();
    });
    document.getElementById('admin-profile-image')?.addEventListener('change', handleAdminProfileImageUpload);
    
    // Edit user modal
    document.getElementById('save-user-changes-btn')?.addEventListener('click', handleSaveUserChanges);
    document.getElementById('cancel-edit-user-btn')?.addEventListener('click', () => {
        document.getElementById('edit-user-modal').classList.remove('active');
    });
    
    document.getElementById('edit-upload-profile-btn')?.addEventListener('click', () => {
        document.getElementById('edit-profile-image').click();
    });
    document.getElementById('edit-profile-image')?.addEventListener('change', handleEditProfileImageUpload);
    
    // Deposit form controls
    document.getElementById('use-current-time')?.addEventListener('change', function() {
        const dateField = document.getElementById('deposit-date');
        const timeField = document.getElementById('deposit-time');
        
        if (this.checked) {
            const now = new Date();
            dateField.value = now.toISOString().split('T')[0];
            timeField.value = now.toTimeString().slice(0, 5);
            dateField.disabled = true;
            timeField.disabled = true;
        } else {
            dateField.disabled = false;
            timeField.disabled = false;
        }
    });
}

function setupTransferEventListeners() {
    // Transfer country selection
    document.getElementById('transfer-country')?.addEventListener('change', function() {
        const country = this.value;
        const bankSelect = document.getElementById('transfer-bank');
        const bankContainer = document.getElementById('bank-selection-container');
        const routingFields = document.getElementById('routing-account-fields');

        // expose selected country on body for CSS-driven accents
        if (country) {
            document.body.setAttribute('data-transfer-country', country.toLowerCase());
        } else {
            document.body.removeAttribute('data-transfer-country');
        }
        
        if (country && banksByCountry[country]) {
            bankSelect.innerHTML = '<option value="">Select Bank</option>';
            banksByCountry[country].forEach(bank => {
                const option = document.createElement('option');
                option.value = bank;
                option.textContent = bank;
                bankSelect.appendChild(option);
            });
            try { refreshCustomSelect(bankSelect); } catch (e) { /* ignore */ }
            bankContainer.style.display = 'block';
            routingFields.style.display = 'block';
        } else {
            bankContainer.style.display = 'none';
            routingFields.style.display = 'none';
        }
    });
    
    // Transfer form submission
    document.getElementById('initiate-transfer-btn')?.addEventListener('click', handleTransferInitiation);
    
    // Security code verification
    document.getElementById('verify-nrc-btn')?.addEventListener('click', handleNRCVerification);
    document.getElementById('verify-swift-btn')?.addEventListener('click', handleSWIFTVerification);
    document.getElementById('verify-imf-btn')?.addEventListener('click', handleIMFVerification);
    
    // Transfer success
    document.getElementById('close-success')?.addEventListener('click', () => {
        document.getElementById('transfer-modal').classList.remove('active');
        resetTransferModal();
    });
}

function setupTransactionEventListeners() {
    // Pay Bills
    document.getElementById('pay-bill-btn')?.addEventListener('click', handlePayBill);
    
    // e-Transfer
    document.getElementById('send-etransfer-btn')?.addEventListener('click', handleETransfer);
    
    // Investment
    document.getElementById('make-investment-btn')?.addEventListener('click', handleInvestment);
}

function setupSettingsEventListeners() {
    // Settings tabs
    document.querySelectorAll('.settings-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabName = this.dataset.tab;
            
            // Update active tab
            document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            // Show corresponding content
            document.querySelectorAll('.settings-content').forEach(content => {
                content.classList.remove('active');
            });
            document.getElementById(`${tabName}-settings`).classList.add('active');
        });
    });
    
    // Save settings buttons
    document.getElementById('save-profile-btn')?.addEventListener('click', handleSaveProfile);
    document.getElementById('save-notifications-btn')?.addEventListener('click', handleSaveNotifications);
}

function setupFooterEventListeners() {
    // Footer navigation
    document.getElementById('footer-find-locations')?.addEventListener('click', () => {
        window.open('find-locations.html', '_blank');
    });
    
    document.getElementById('footer-contact-us')?.addEventListener('click', () => {
        window.open('contactus.html', '_blank');
    });
    
    document.getElementById('footer-explore-products')?.addEventListener('click', () => {
        window.open('exploreproductpage.html', '_blank');
    });
}

function setupPasswordToggles() {
    document.querySelectorAll('.password-toggle').forEach(toggle => {
        toggle.addEventListener('click', function() {
            const passwordInput = this.parentElement.querySelector('input[type="password"], input[type="text"]');
            
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                this.innerHTML = '<i class="fas fa-eye-slash"></i>';
            } else {
                passwordInput.type = 'password';
                this.innerHTML = '<i class="fas fa-eye"></i>';
            }
        });
    });
}

// Screen management
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
    
    // Clear any error messages when switching screens
    document.querySelectorAll('.error-message, .success-message').forEach(msg => {
        msg.style.display = 'none';
    });
}

// Authentication functions
function handleLogin() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errorMessage = document.getElementById('login-error-message');
    
    if (!username || !password) {
        showMessage(errorMessage, 'Please enter both username and password.');
        return;
    }
    
    // Reload user data to ensure it's fresh
    loadUserDatabase();
    
    const user = userDatabase.find(u => u.username === username && u.password === password);
    
    if (!user) {
        showMessage(errorMessage, 'Invalid username or password.');
        return;
    }
    
    // Allow all users and admins to login (do not block by isActive flag)
    
    // Update last login
    user.lastLogin = new Date().toISOString();
    user.ipAddress = generateRandomIP();
    saveUserDatabase();
    
    // Set current user and session
    currentUser = user;
    isAdmin = user.isAdmin || false;
    
    // Save session
    localStorage.setItem('secureTrustBankSession', JSON.stringify({
        username: user.username,
        loginTime: Date.now()
    }));
    
    // Clear form
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    
    // Remove button color class
    document.getElementById('login-btn').classList.remove('btn-filled');
    
    // Show appropriate dashboard
    if (isAdmin) {
        showScreen('admin-dashboard-screen');
        populateAdminDashboard();
    } else {
        showScreen('dashboard-screen');
        populateUserDashboard();
    }
    
    // Send login notification
    sendNotification(user, 'login');
    showNotification('Login Successful', `Welcome back, ${user.fullname}!`, 'success');
}

function handleRegistration() {
    const fullname = document.getElementById('fullname').value;
    const email = document.getElementById('email').value;
    const phone = document.getElementById('phone').value;
    const username = document.getElementById('new-username').value;
    const accountType = document.getElementById('account-type').value;
    const password = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    const profileImageFile = document.getElementById('profile-image').files[0];
    const errorMessage = document.getElementById('register-error-message');
    
    if (!fullname || !email || !phone || !username || !accountType || !password || !confirmPassword) {
        showMessage(errorMessage, 'Please fill all fields.');
        return;
    }
    
    if (password !== confirmPassword) {
        showMessage(errorMessage, 'Passwords do not match.');
        return;
    }
    
    if (password.length < 6) {
        showMessage(errorMessage, 'Password must be at least 6 characters.');
        return;
    }
    
    if (userDatabase.find(u => u.username === username)) {
        showMessage(errorMessage, 'Username already exists. Please choose another.');
        return;
    }
    
    // Handle profile image
    if (profileImageFile) {
        const reader = new FileReader();
        reader.onload = function(e) {
            completeRegistration(fullname, email, phone, username, accountType, password, e.target.result);
        };
        reader.readAsDataURL(profileImageFile);
    } else {
        completeRegistration(fullname, email, phone, username, accountType, password, null);
    }
}

function completeRegistration(fullname, email, phone, username, accountType, password, profileImage) {
    const newUser = {
        fullname,
        email,
        phone,
        username,
        accountType,
        password,
        isAdmin: false,
        isActive: false,
        balance: 0,
        accountNumbers: {
            primary: generateAccountNumber(),
            savings: generateAccountNumber(),
            usd: generateAccountNumber()
        },
        codes: {
            nrc: '',
            swift: '',
            imf: ''
        },
        transactions: [],
        registrationDate: new Date().toISOString(),
        lastLogin: null,
        ipAddress: generateRandomIP(),
        profileImage: profileImage
    };
    
    userDatabase.push(newUser);
    saveUserDatabase();
    try { refreshAllCustomSelects(); } catch (e) { /* ignore */ }
    
    // Clear form
    clearRegistrationForm();
    
    // Show success message and switch to login
    showNotification('Registration Successful', 'Account created! Please wait for admin activation.', 'success');
    showScreen('login-screen');
    document.getElementById('login-success-message').textContent = 'Account created successfully! Please wait for admin activation.';
    document.getElementById('login-success-message').style.display = 'block';
    
    // Send registration notification
    sendNotification(newUser, 'registration');
}

function handlePasswordReset() {
    const usernameOrEmail = document.getElementById('forgot-username').value;
    const errorMessage = document.getElementById('forgot-password-error-message');
    const successMessage = document.getElementById('forgot-password-success-message');
    
    if (!usernameOrEmail) {
        showMessage(errorMessage, 'Please enter your username or email.');
        return;
    }
    
    const user = userDatabase.find(u => 
        u.username === usernameOrEmail || u.email === usernameOrEmail
    );
    
    if (!user) {
        showMessage(errorMessage, 'No account found with that username or email.');
        return;
    }
    
    // In a real application, this would send an actual email
    showMessage(successMessage, `Password reset instructions have been sent to ${user.email}`);
    sendNotification(user, 'password_reset');
    showNotification('Reset Email Sent', 'Please check your email for reset instructions.', 'success');
    
    // Clear form
    document.getElementById('forgot-username').value = '';
}

function handleLogout() {
    currentUser = null;
    isAdmin = false;
    localStorage.removeItem('secureTrustBankSession');
    showScreen('landing-screen');
    showNotification('Logged Out', 'You have been logged out successfully.', 'success');
}

// User dashboard functions
function populateUserDashboard() {
    if (!currentUser) return;
    
    // Update user name
    if (document.getElementById('user-name')) {
        document.getElementById('user-name').textContent = currentUser.fullname;
    }
    
    // Update profile image with error handling and loading state
    const profileImageDisplay = document.getElementById('user-profile-image');
    if (profileImageDisplay) {
        if (currentUser.profileImage) {
            // Try multiple src variants to be resilient to different launch contexts (file:// vs server)
            const variants = [];
            const orig = String(currentUser.profileImage || '').trim();
            if (orig) {
                variants.push(orig);
                if (!orig.startsWith('./') && !orig.startsWith('/') && !orig.match(/^https?:\/\//i)) {
                    variants.push('./' + orig);
                    variants.push('/' + orig);
                }
                // If path starts with assets, try with ./assets and with leading slash
                if (orig.startsWith('assets/')) {
                    variants.push('./' + orig);
                    variants.push('/' + orig);
                }
            }

            // Remove duplicates
            const tried = [];
            const srcQueue = variants.filter(s => s && !tried.includes(s) && (tried.push(s) || true));

            profileImageDisplay.innerHTML = `
                <div class="profile-image-loading">
                    <i class="fas fa-spinner fa-spin"></i>
                    <span>Loading...</span>
                </div>
            `;

            let img = document.createElement('img');
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '50%';

            let idx = 0;
            let loaded = false;
            const tryNext = () => {
                // If we've exhausted the queue but haven't tried origin-prefixed variant yet, try it once
                if (idx >= srcQueue.length) {
                    try {
                        const origin = (window && window.location && window.location.origin) ? window.location.origin : null;
                        if (origin) {
                            const originVariant = origin.replace(/\/$/, '') + '/' + orig.replace(/^\/?/, '');
                            if (!srcQueue.includes(originVariant)) {
                                srcQueue.push(originVariant);
                                // continue attempts
                            }
                        }
                    } catch (e) { /* ignore */ }
                }
                if (idx >= srcQueue.length) {
                    // All attempts failed
                    showDefaultAvatar();
                    return;
                }
                const src = srcQueue[idx++];
                // Debug logging for attempted src
                try { console.debug('Profile image loader: trying', src, 'for user', currentUser.username); } catch (e) {}
                img.onload = function() {
                    loaded = true;
                    try { console.debug('Profile image loader: loaded', src, 'for user', currentUser.username); } catch (e) {}
                    // Replace container content with the loaded image
                    profileImageDisplay.innerHTML = '';
                    profileImageDisplay.appendChild(img);
                    // Also set as background-image as a resilient fallback
                    try {
                        profileImageDisplay.style.backgroundImage = `url('${src}')`;
                        profileImageDisplay.style.backgroundSize = 'cover';
                        profileImageDisplay.style.backgroundPosition = 'center';
                    } catch (e) {}
                };
                img.onerror = function() {
                    try { console.warn('Profile image loader: failed to load', src, 'for user', currentUser.username); } catch (e) {}
                    // Try next variant
                    setTimeout(tryNext, 50);
                };
                // Trigger load
                img.src = src;
            };

            // Kick off attempts
            tryNext();
        } else {
            showDefaultAvatar();
        }
    }
    
    function showDefaultAvatar() {
        const initials = currentUser.fullname.split(' ').map(n => n[0]).join('').toUpperCase();
        // clear any background image fallback
        try { profileImageDisplay.style.backgroundImage = 'none'; } catch (e) {}

        profileImageDisplay.innerHTML = `
            <div class="profile-image-placeholder" style="background-color: #007bff; color: white; display: flex; align-items: center; justify-content: center; font-size: 24px; border-radius: 50%;">
                <span>${initials}</span>
            </div>
        `;
    }
    
    // Update email notification
    if (document.getElementById('user-email')) {
        document.getElementById('user-email').textContent = currentUser.email;
    }
    if (document.getElementById('dashboard-email')) {
        document.getElementById('dashboard-email').textContent = currentUser.email;
    }
    
    // Update mobile number
    if (document.getElementById('dashboard-mobile')) {
        document.getElementById('dashboard-mobile').textContent = currentUser.phone;
    }
    
    // Update codes
    if (document.getElementById('dashboard-nrc')) {
        document.getElementById('dashboard-nrc').textContent = currentUser.codes?.nrc || 'Not assigned';
    }
    if (document.getElementById('dashboard-swift')) {
        document.getElementById('dashboard-swift').textContent = currentUser.codes?.swift || 'Not assigned';
    }
    if (document.getElementById('dashboard-imf')) {
        document.getElementById('dashboard-imf').textContent = currentUser.codes?.imf || 'Not assigned';
    }
    
    // Update account numbers and balances
    updateAccountDisplay();
    
    // Update transaction history
    updateTransactionHistory();
}

function updateAccountDisplay() {
    if (!currentUser) return;
    
    // Calculate total balance
    const totalBalance = currentUser.balance || 0;
    if (document.getElementById('total-balance')) {
        document.getElementById('total-balance').textContent = `$${totalBalance.toFixed(2)}`;
    }
    
    // Update individual account displays
    const accounts = currentUser.accountNumbers || {};
    
    if (accounts.primary && document.getElementById('primary-account-display')) {
        document.getElementById('primary-account-display').textContent = `•• ${accounts.primary.slice(-4)}`;
    }
    if (accounts.savings && document.getElementById('savings-account-display')) {
        document.getElementById('savings-account-display').textContent = `•• ${accounts.savings.slice(-4)}`;
    }
    if (accounts.usd && document.getElementById('usd-account-display')) {
        document.getElementById('usd-account-display').textContent = `•• ${accounts.usd.slice(-4)}`;
    }
    
    // Update account balances (for simplicity, we'll show total in primary)
    if (document.getElementById('primary-balance')) {
        document.getElementById('primary-balance').textContent = `$${totalBalance.toFixed(2)}`;
    }
    if (document.getElementById('savings-balance')) {
        document.getElementById('savings-balance').textContent = '$0.00';
    }
    if (document.getElementById('usd-balance')) {
        document.getElementById('usd-balance').textContent = '$0.00';
    }
    
    // Update account type badge - handle new business account types
    if (document.getElementById('primary-account-type')) {
        let displayType = '';
        switch(currentUser.accountType) {
            case 'business-savings':
                displayType = 'Business Savings';
                break;
            case 'business-checking':
                displayType = 'Business Checking';
                break;
            case 'savings':
                displayType = 'Savings';
                break;
            case 'checking':
                displayType = 'Checking';
                break;
            default:
                displayType = 'Standard';
        }
        document.getElementById('primary-account-type').textContent = displayType;
    }
}

function updateTransactionHistory() {
    const transactionHistory = document.getElementById('transaction-history');
    
    // Show loading state
    transactionHistory.innerHTML = '<p style="text-align: center; color: var(--muted-gray, var(--muted-gray)); padding: 20px;">Loading transactions...</p>';
    
    const transactions = currentUser.transactions || [];
    
    if (transactions.length === 0) {
    transactionHistory.innerHTML = '<p style="text-align: center; color: var(--muted-gray, var(--muted-gray)); padding: 20px;">No transactions yet</p>';
        return;
    }
    
    const allTransactions = transactions.slice().reverse(); // Show all transactions in reverse chronological order
    
    transactionHistory.innerHTML = allTransactions.map(transaction => `
        <div class="transaction-item">
            <div class="transaction-details">
                <h4>${transaction.description}</h4>
                <p>${new Date(transaction.date).toLocaleDateString()} ${new Date(transaction.date).toLocaleTimeString()}</p>
            </div>
            <div class="transaction-amount ${transaction.amount >= 0 ? 'positive' : 'negative'}">
                ${transaction.amount >= 0 ? '+' : ''}$${Math.abs(transaction.amount).toFixed(2)}
            </div>
        </div>
    `).join('');
}

// Admin dashboard functions
function populateAdminDashboard() {
    populateUserSelects();
    populateUserList();
    populateUserManagementTable();
    
    // Initialize date/time for deposits
    const now = new Date();
    if (document.getElementById('deposit-date')) {
        document.getElementById('deposit-date').value = now.toISOString().split('T')[0];
    }
    if (document.getElementById('deposit-time')) {
        document.getElementById('deposit-time').value = now.toTimeString().slice(0, 5);
    }
}

function showAdminForm(formId) {
    document.querySelectorAll('.admin-form').forEach(form => {
        form.classList.remove('active');
    });
    document.getElementById(formId).classList.add('active');
    
    // Visual cue: mark View All Users button as active when its form is visible
    const viewAllBtn = document.getElementById('view-all-users-btn');
    if (viewAllBtn) {
        if (formId === 'view-all-users-form') {
            viewAllBtn.classList.add('active-view');
        } else {
            viewAllBtn.classList.remove('active-view');
        }
    }

    if (formId === 'view-all-users-form') {
        populateUserManagementTable();
    } else if (formId === 'manage-users-form') {
        populateUserList();
    }
}

function populateUserSelects() {
    const regularUsers = userDatabase.filter(user => !user.isAdmin);
    const selects = [
        'select-user',
        'deposit-user',
        'account-select-user'
    ];
    
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (select) {
            select.innerHTML = '<option value="">Select a user</option>';
            regularUsers.forEach(user => {
                const option = document.createElement('option');
                option.value = user.username;
                option.textContent = `${user.fullname} (${user.username})`;
                select.appendChild(option);
            });
            // If a custom select wrapper exists for this native select, refresh it
            try { refreshCustomSelect(select); } catch (e) { /* ignore */ }
        }
    });
}

function populateUserList() {
    const userList = document.getElementById('user-list');
    const regularUsers = userDatabase.filter(user => !user.isAdmin);
    
    if (regularUsers.length === 0) {
    userList.innerHTML = '<p style="text-align: center; color: var(--muted-gray, var(--muted-gray)); padding: 20px;">No users found</p>';
        return;
    }
    
    // Helper to render initials
    function getInitials(name) {
        if (!name) return '';
        return name.split(' ').map(n => n[0]).filter(Boolean).slice(0,2).join('').toUpperCase();
    }

    userList.innerHTML = regularUsers.map(user => `
        <div class="user-card" data-username="${user.username}">
            <div class="avatar has-image">
                <img src="${user.profileImage}" alt="${user.fullname}'s Profile" 
                     style="width:100%; height:100%; object-fit:cover; border-radius:50%; display:block;"
                     onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\'profile-image-placeholder\'><i class=\'fas fa-user\'></i></div>'">
            </div>
            <div class="meta">
                <div class="name">${user.fullname}</div>
                <div class="handle">${user.username} - ${user.email}</div>
            </div>
            <div class="status ${user.isActive ? 'active' : 'inactive'}">${user.isActive ? 'Active' : 'Inactive'}</div>
            <div class="actions">
                <button class="action-btn edit persistent-action" aria-label="Edit ${user.fullname}" onclick="editUser('${user.username}')">Edit</button>
                ${user.isActive ?
                    `<button class="action-btn deactivate persistent-action" aria-label="Deactivate ${user.fullname}" onclick="deactivateUser('${user.username}')">Deactivate</button>` :
                    `<button class="action-btn activate persistent-action" aria-label="Activate ${user.fullname}" onclick="activateUser('${user.username}')">Activate</button>`
                }
                <button class="action-btn delete persistent-action" aria-label="Delete ${user.fullname}" onclick="deleteUser('${user.username}')">Delete</button>
            </div>
        </div>
    `).join('');
}

function populateUserManagementTable() {
    const tableBody = document.getElementById('user-management-table-body');
    const userCount = document.getElementById('user-count');
    const allUsers = userDatabase;
    
    if (userCount) {
        userCount.textContent = allUsers.length;
    }
    
    if (allUsers.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="19" style="text-align: center; color: var(--muted-gray, var(--muted-gray)); padding: 20px;">No users found</td></tr>';
        return;
    }
    
    tableBody.innerHTML = allUsers.map(user => `
        <tr tabindex="0" role="row" aria-label="User row ${user.username}">
            <td>
                <div class="profile-image-cell ${user.profileImage ? 'has-image' : ''}">
                    ${user.profileImage 
                        ? `<img src="${user.profileImage}" 
                             alt="${user.fullname}'s Profile"
                             onerror="this.onerror=null; this.parentElement.innerHTML='<i class=\'fas fa-user\'></i>'">`
                        : '<i class="fas fa-user"></i>'}
                </div>
            </td>
            <td>${user.username}</td>
            <td>${user.fullname}</td>
            <td>${user.email}</td>
            <td>${getAccountTypeDisplayName(user.accountType)}</td>
            <td>${user.phone}</td>
            <td>$${(user.balance || 0).toFixed(2)}</td>
            <td>${new Date(user.registrationDate).toLocaleDateString()}</td>
            <td>${user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never'}</td>
            <td>${user.password}</td>
            <td>
                ${user.isSuspended ? `
                    <div class="status-chip suspended" aria-label="Status: Suspended">
                        <span class="dot" aria-hidden="true"></span>
                        <span class="status-label">Suspended</span>
                    </div>
                ` : `
                    <div class="status-chip ${user.isActive ? 'active' : 'inactive'}" aria-label="Status: ${user.isActive ? 'Active' : 'Inactive'}">
                        <span class="dot" aria-hidden="true"></span>
                        <span class="status-label">${user.isActive ? 'Active' : 'Inactive'}</span>
                    </div>
                `}
            </td>
            <td>${user.ipAddress || 'N/A'}</td>
            <td>${user.codes?.nrc || 'Not assigned'}</td>
            <td>${user.codes?.swift || 'Not assigned'}</td>
            <td>${user.codes?.imf || 'Not assigned'}</td>
            <td>${user.accountNumbers?.primary || 'Not assigned'}</td>
            <td>${user.accountNumbers?.savings || 'Not assigned'}</td>
            <td>${user.accountNumbers?.usd || 'Not assigned'}</td>
            <td>
                <button class="user-action-btn edit-btn" onclick="editUser('${user.username}')" style="margin-right: 5px;">Edit</button>
                ${!user.isAdmin ? `
                    <button class="user-action-btn ${user.isActive ? 'deactivate-btn' : 'activate-btn'}" 
                            onclick="${user.isActive ? 'deactivateUser' : 'activateUser'}('${user.username}')"
                            style="margin-right: 5px;">
                        ${user.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button class="user-action-btn delete-btn" onclick="deleteUser('${user.username}')">Delete</button>
                ` : ''}
            </td>
        </tr>
    `).join('');

    // Keyboard behavior: Enter or Space on a row focuses the first action button
    tableBody.querySelectorAll('tr[tabindex]').forEach(row => {
        row.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const actionBtn = this.querySelector('button, a');
                if (actionBtn) actionBtn.focus();
            }
        });
    });
}

// Helper function to get display name for account types
function getAccountTypeDisplayName(accountType) {
    switch(accountType) {
        case 'business-savings':
            return 'Business Savings';
        case 'business-checking':
            return 'Business Checking';
        case 'savings':
            return 'Savings';
        case 'checking':
            return 'Checking';
        case 'admin':
            return 'Admin';
        default:
            return 'Standard';
    }
}

// User management functions (must be global for onclick handlers)
window.editUser = function(username) {
    const user = userDatabase.find(u => u.username === username);
    if (!user) return;
    
    // Populate edit form
    document.getElementById('edit-fullname').value = user.fullname;
    document.getElementById('edit-email').value = user.email;
    document.getElementById('edit-phone').value = user.phone;
    document.getElementById('edit-username').value = user.username;
    document.getElementById('edit-account-type').value = user.accountType;
    document.getElementById('edit-password').value = user.password;
    document.getElementById('edit-primary-account-number').value = user.accountNumbers?.primary || '';
    document.getElementById('edit-savings-account-number').value = user.accountNumbers?.savings || '';
    document.getElementById('edit-usd-account-number').value = user.accountNumbers?.usd || '';
    document.getElementById('edit-is-active').value = user.isActive ? 'true' : 'false';
    
    // Handle profile image
    const editImagePreview = document.getElementById('edit-image-preview');
    if (user.profileImage) {
        editImagePreview.innerHTML = `<img src="${user.profileImage}" alt="Profile">`;
    } else {
        editImagePreview.innerHTML = `
            <div class="image-preview-placeholder">
                <i class="fas fa-user"></i>
                <span>No image selected</span>
            </div>
        `;
    }
    
    document.getElementById('edit-user-modal').classList.add('active');
};

window.activateUser = function(username) {
    (async () => {
        const user = userDatabase.find(u => u.username === username);
        if (!user) return;
        const confirmed = await showConfirmModal('Activate User', `Activate ${user.fullname}?`);
        if (!confirmed) return;
        user.isActive = true;
        saveUserDatabase();
        populateUserList();
        populateUserManagementTable();
        showNotification('User Activated', `${user.fullname} has been activated.`, 'success');
        sendNotification(user, 'account_activated');
        
        // Real-time sync: If this user is currently logged in, update their dashboard
        if (currentUser && currentUser.username === username) {
            currentUser.isActive = true;
            populateUserDashboard();
        }
    })();
};

window.deactivateUser = function(username) {
    (async () => {
        const user = userDatabase.find(u => u.username === username);
        if (!user || user.isAdmin) return;
        const confirmed = await showConfirmModal('Deactivate User', `Deactivate ${user.fullname}?`);
        if (!confirmed) return;
        user.isActive = false;
        saveUserDatabase();
        populateUserList();
        populateUserManagementTable();
        showNotification('User Deactivated', `${user.fullname} has been deactivated.`, 'warning');
        sendNotification(user, 'account_deactivated');
        
        // Real-time sync: If this user is currently logged in, update their dashboard
        if (currentUser && currentUser.username === username) {
            currentUser.isActive = false;
            populateUserDashboard();
        }
    })();
};

window.deleteUser = function(username) {
    (async () => {
        const user = userDatabase.find(u => u.username === username);
        if (!user || user.isAdmin) return;
        const confirmed = await showConfirmModal('Delete User', `Permanently delete ${user.fullname}? This action cannot be undone.`);
        if (!confirmed) return;
        userDatabase = userDatabase.filter(u => u.username !== username);
        saveUserDatabase();
        populateUserSelects();
        populateUserList();
        populateUserManagementTable();
        showNotification('User Deleted', `${user.fullname} has been deleted.`, 'warning');
        sendNotification(user, 'account_deleted');
        
        // If the deleted user is currently logged in, log them out
        if (currentUser && currentUser.username === username) {
            handleLogout();
        }
    })();
};

// Admin form handlers
function handleAdminCreateUser() {
    const fullname = document.getElementById('admin-fullname').value;
    const email = document.getElementById('admin-email').value;
    const phone = document.getElementById('admin-phone').value;
    const username = document.getElementById('admin-username').value;
    const accountType = document.getElementById('admin-account-type').value;
    const password = document.getElementById('admin-password').value;
    const primaryAccount = document.getElementById('admin-primary-account').value;
    const savingsAccount = document.getElementById('admin-savings-account').value;
    const usdAccount = document.getElementById('admin-usd-account').value;
    const profileImageFile = document.getElementById('admin-profile-image').files[0];
    
    if (!fullname || !email || !phone || !username || !accountType || !password) {
        showAdminMessage('Please fill all required fields.', 'error');
        return;
    }
    
    if (userDatabase.find(u => u.username === username)) {
        showAdminMessage('Username already exists.', 'error');
        return;
    }
    
    const createUser = (profileImage) => {
        const newUser = {
            fullname,
            email,
            phone,
            username,
            accountType,
            password,
            isAdmin: false,
            isActive: true, // Admin-created users are active by default
            balance: 0,
            accountNumbers: {
                primary: primaryAccount || generateAccountNumber(),
                savings: savingsAccount || generateAccountNumber(),
                usd: usdAccount || generateAccountNumber()
            },
            codes: {
                nrc: '',
                swift: '',
                imf: ''
            },
            transactions: [],
            registrationDate: new Date().toISOString(),
            lastLogin: null,
            ipAddress: generateRandomIP(),
            profileImage: profileImage
        };
        
        userDatabase.push(newUser);
        saveUserDatabase();
        
        // Clear form
        clearAdminCreateUserForm();
        
        // Update UI
        populateUserSelects();
        populateUserList();
        populateUserManagementTable();
        
        showAdminMessage(`User ${fullname} created successfully!`, 'success');
        sendNotification(newUser, 'account_created_by_admin');
    };
    
    if (profileImageFile) {
        const reader = new FileReader();
        reader.onload = (e) => createUser(e.target.result);
        reader.readAsDataURL(profileImageFile);
    } else {
        createUser(null);
    }
}

function handleAssignCodes() {
    const username = document.getElementById('select-user').value;
    const nrcCode = document.getElementById('nrc-code').value;
    const swiftCode = document.getElementById('swift-code').value;
    const imfCode = document.getElementById('imf-code').value;
    
    if (!username) {
        showAdminMessage('Please select a user.', 'error');
        return;
    }
    
    if (!nrcCode && !swiftCode && !imfCode) {
        showAdminMessage('Please enter at least one code.', 'error');
        return;
    }
    
    const user = userDatabase.find(u => u.username === username);
    if (user) {
        if (nrcCode) user.codes.nrc = nrcCode;
        if (swiftCode) user.codes.swift = swiftCode;
        if (imfCode) user.codes.imf = imfCode;
        
        saveUserDatabase();
        showAdminMessage(`Codes assigned to ${user.fullname} successfully!`, 'success');
        sendNotification(user, 'codes_assigned');
        
        // Clear form
        document.getElementById('select-user').value = '';
        document.getElementById('nrc-code').value = '';
        document.getElementById('swift-code').value = '';
        document.getElementById('imf-code').value = '';
        
        // Real-time sync: Update current user dashboard if it's the same user
        if (currentUser && currentUser.username === username) {
            currentUser.codes = user.codes;
            populateUserDashboard();
        }
    }
}

function handleAddDeposit() {
    const username = document.getElementById('deposit-user').value;
    const accountType = document.getElementById('deposit-account-type').value;
    const amount = parseFloat(document.getElementById('deposit-amount').value);
    const description = document.getElementById('deposit-description').value;
    const useCurrentTime = document.getElementById('use-current-time').checked;
    
    let depositDate, depositTime;
    if (useCurrentTime) {
        const now = new Date();
        depositDate = now.toISOString().split('T')[0];
        depositTime = now.toTimeString().slice(0, 5);
    } else {
        depositDate = document.getElementById('deposit-date').value;
        depositTime = document.getElementById('deposit-time').value;
    }
    
    if (!username || !accountType || !amount || amount <= 0) {
        showAdminMessage('Please fill all required fields with valid data.', 'error');
        return;
    }
    
    const user = userDatabase.find(u => u.username === username);
    if (!user) {
        showAdminMessage('User not found.', 'error');
        return;
    }
    
    // Add to user balance
    user.balance = (user.balance || 0) + amount;
    
    // Create transaction record
    const transaction = {
        id: Date.now().toString(),
        type: 'deposit',
        accountType: accountType,
        amount: amount,
        description: description || `Admin deposit to ${accountType} account`,
        date: `${depositDate}T${depositTime}:00.000Z`,
        status: 'completed',
        adminDeposit: true
    };
    
    if (!user.transactions) {
        user.transactions = [];
    }
    user.transactions.push(transaction);
    
    saveUserDatabase();
    
    // Clear form
    document.getElementById('deposit-user').value = '';
    document.getElementById('deposit-account-type').value = '';
    document.getElementById('deposit-amount').value = '';
    document.getElementById('deposit-description').value = '';
    
    // Reset date/time
    const now = new Date();
    document.getElementById('deposit-date').value = now.toISOString().split('T')[0];
    document.getElementById('deposit-time').value = now.toTimeString().slice(0, 5);
    
    showAdminMessage(`$${amount.toFixed(2)} deposited to ${user.fullname}'s ${accountType} account successfully!`, 'success');
    sendNotification(user, 'deposit_added', { amount, accountType, description });
    
    // Real-time sync: Update user dashboard if currently logged in
    if (currentUser && currentUser.username === username) {
        currentUser.balance = user.balance;
        currentUser.transactions = user.transactions;
        updateAccountDisplay();
        updateTransactionHistory();
        showNotification('Deposit Received', `$${amount.toFixed(2)} has been deposited to your account.`, 'success');
    }
}

function handleUpdateAccountNumbers() {
    const username = document.getElementById('account-select-user').value;
    const primaryAccount = document.getElementById('admin-edit-primary-account').value;
    const savingsAccount = document.getElementById('admin-edit-savings-account').value;
    const usdAccount = document.getElementById('admin-edit-usd-account').value;
    
    if (!username) {
        showAdminMessage('Please select a user.', 'error');
        return;
    }
    
    const user = userDatabase.find(u => u.username === username);
    if (!user) {
        showAdminMessage('User not found.', 'error');
        return;
    }
    
    // Update account numbers
    if (!user.accountNumbers) {
        user.accountNumbers = {};
    }
    
    if (primaryAccount) user.accountNumbers.primary = primaryAccount;
    if (savingsAccount) user.accountNumbers.savings = savingsAccount;
    if (usdAccount) user.accountNumbers.usd = usdAccount;
    
    saveUserDatabase();
    populateUserManagementTable();
    
    // Clear form
    document.getElementById('account-select-user').value = '';
    document.getElementById('admin-edit-primary-account').value = '';
    document.getElementById('admin-edit-savings-account').value = '';
    document.getElementById('admin-edit-usd-account').value = '';
    
    showAdminMessage(`Account numbers updated for ${user.fullname} successfully!`, 'success');
    sendNotification(user, 'account_numbers_updated');
    
    // Real-time sync: Update current user dashboard if it's the same user
    if (currentUser && currentUser.username === username) {
        currentUser.accountNumbers = user.accountNumbers;
        updateAccountDisplay();
    }
}

function handleSaveUserChanges() {
    const username = document.getElementById('edit-username').value;
    const user = userDatabase.find(u => u.username === username);
    
    if (!user) {
        showNotification('User not found', '', 'error');
        return;
    }
    
    // Update user data
    user.fullname = document.getElementById('edit-fullname').value;
    user.email = document.getElementById('edit-email').value;
    user.phone = document.getElementById('edit-phone').value;
    user.accountType = document.getElementById('edit-account-type').value;
    user.password = document.getElementById('edit-password').value;
    user.isActive = document.getElementById('edit-is-active').value === 'true';
    
    // Update account numbers
    if (!user.accountNumbers) {
        user.accountNumbers = {};
    }
    user.accountNumbers.primary = document.getElementById('edit-primary-account-number').value;
    user.accountNumbers.savings = document.getElementById('edit-savings-account-number').value;
    user.accountNumbers.usd = document.getElementById('edit-usd-account-number').value;
    
    // Handle profile image if changed
    const editImageFile = document.getElementById('edit-profile-image').files[0];
    if (editImageFile) {
        const reader = new FileReader();
        reader.onload = function(e) {
            user.profileImage = e.target.result;
            saveUserDatabase();
            populateUserList();
            populateUserManagementTable();
            document.getElementById('edit-user-modal').classList.remove('active');
            showNotification('User Updated', `${user.fullname} has been updated successfully.`, 'success');
            sendNotification(user, 'profile_updated');
            
            // Real-time sync
            if (currentUser && currentUser.username === username) {
                currentUser = { ...user };
                populateUserDashboard();
            }
        };
        reader.readAsDataURL(editImageFile);
    } else {
        saveUserDatabase();
        populateUserList();
        populateUserManagementTable();
        document.getElementById('edit-user-modal').classList.remove('active');
        showNotification('User Updated', `${user.fullname} has been updated successfully.`, 'success');
        sendNotification(user, 'profile_updated');
        
        // Real-time sync
        if (currentUser && currentUser.username === username) {
            currentUser = { ...user };
            populateUserDashboard();
        }
    }
}

// Transaction handlers
function handlePayBill() {
    const payeeName = document.getElementById('payee-name').value;
    const accountNumber = document.getElementById('account-number-bill').value;
    const amount = parseFloat(document.getElementById('bill-amount').value);
    const category = document.getElementById('bill-category').value;
    const paymentDate = document.getElementById('payment-date').value;
    
    if (!payeeName || !accountNumber || !amount || !category || !paymentDate) {
        showNotification('Error', 'Please fill all fields.', 'error');
        return;
    }
    
    if (amount <= 0) {
        showNotification('Error', 'Please enter a valid amount.', 'error');
        return;
    }
    
    if (amount > currentUser.balance) {
        showNotification('Insufficient Funds', 'You do not have enough balance for this payment.', 'error');
        return;
    }
    
    // Process bill payment
    currentUser.balance -= amount;
    
    const transaction = {
        id: Date.now().toString(),
        type: 'bill_payment',
        payee: payeeName,
        accountNumber: accountNumber,
        category: category,
        amount: -amount,
        description: `Bill payment to ${payeeName}`,
        date: new Date(paymentDate).toISOString(),
        status: 'completed'
    };
    
    currentUser.transactions.push(transaction);
    saveUserDatabase();
    
    // Update UI
    updateAccountDisplay();
    updateTransactionHistory();
    
    // Close modal and clear form
    document.getElementById('pay-bills-modal').classList.remove('active');
    document.getElementById('pay-bills-form').reset();
    
    // Send notifications
    showNotification('Bill Payment Successful', `Payment of $${amount.toFixed(2)} to ${payeeName} has been processed.`, 'success');
    sendNotification(currentUser, 'bill_payment', { payee: payeeName, amount });
}

function handleETransfer() {
    const recipientEmail = document.getElementById('recipient-email').value;
    const recipientName = document.getElementById('recipient-name').value;
    const amount = parseFloat(document.getElementById('etransfer-amount').value);
    const securityQuestion = document.getElementById('security-question').value;
    const securityAnswer = document.getElementById('security-answer').value;
    const message = document.getElementById('transfer-message').value;
    
    if (!recipientEmail || !recipientName || !amount || !securityQuestion || !securityAnswer) {
        showNotification('Error', 'Please fill all required fields.', 'error');
        return;
    }
    
    if (amount <= 0) {
        showNotification('Error', 'Please enter a valid amount.', 'error');
        return;
    }
    
    if (amount > currentUser.balance) {
        showNotification('Insufficient Funds', 'You do not have enough balance for this transfer.', 'error');
        return;
    }
    
    // Process e-transfer
    currentUser.balance -= amount;
    
    const transaction = {
        id: Date.now().toString(),
        type: 'e_transfer',
        recipient: recipientName,
        recipientEmail: recipientEmail,
        amount: -amount,
        description: `e-Transfer to ${recipientName}`,
        date: new Date().toISOString(),
        status: 'completed',
        securityQuestion: securityQuestion,
        message: message
    };
    
    currentUser.transactions.push(transaction);
    saveUserDatabase();
    
    // Update UI
    updateAccountDisplay();
    updateTransactionHistory();
    
    // Close modal and clear form
    document.getElementById('etransfer-modal').classList.remove('active');
    document.getElementById('etransfer-form').reset();
    
    // Send notifications
    showNotification('e-Transfer Sent', `$${amount.toFixed(2)} has been sent to ${recipientName}.`, 'success');
    sendNotification(currentUser, 'e_transfer', { recipient: recipientName, amount, recipientEmail });
}

function handleInvestment() {
    const investmentType = document.getElementById('investment-type').value;
    const amount = parseFloat(document.getElementById('investment-amount').value);
    const riskLevel = document.getElementById('risk-level').value;
    const term = document.getElementById('investment-term').value;
    const goal = document.getElementById('investment-goal').value;
    
    if (!investmentType || !amount || !riskLevel || !term) {
        showNotification('Error', 'Please fill all required fields.', 'error');
        return;
    }
    
    if (amount < 100) {
        showNotification('Error', 'Minimum investment amount is $100.', 'error');
        return;
    }
    
    if (amount > currentUser.balance) {
        showNotification('Insufficient Funds', 'You do not have enough balance for this investment.', 'error');
        return;
    }
    
    // Process investment
    currentUser.balance -= amount;
    
    const transaction = {
        id: Date.now().toString(),
        type: 'investment',
        investmentType: investmentType,
        riskLevel: riskLevel,
        term: term,
        amount: -amount,
        description: `Investment in ${investmentType}`,
        date: new Date().toISOString(),
        status: 'completed',
        goal: goal
    };
    
    currentUser.transactions.push(transaction);
    saveUserDatabase();
    
    // Update UI
    updateAccountDisplay();
    updateTransactionHistory();
    
    // Close modal and clear form
    document.getElementById('invest-modal').classList.remove('active');
    document.getElementById('invest-form').reset();
    
    // Send notifications
    showNotification('Investment Successful', `$${amount.toFixed(2)} has been invested in ${investmentType}.`, 'success');
    sendNotification(currentUser, 'investment', { type: investmentType, amount, riskLevel, term });
}

// Transfer functions
function handleTransferInitiation() {
    const country = document.getElementById('transfer-country').value;
    const bank = document.getElementById('transfer-bank').value;
    const routingNumber = document.getElementById('routing-number').value;
    const accountNumber = document.getElementById('account-number').value;
    const recipient = document.getElementById('transfer-recipient').value;
    const reason = document.getElementById('transfer-reason').value;
    const amount = parseFloat(document.getElementById('transfer-amount').value);
    
    if (!country || !bank || !routingNumber || !accountNumber || !recipient || !reason || !amount) {
        showNotification('Error', 'Please fill all fields.', 'error');
        return;
    }
    
    if (amount <= 0) {
        showNotification('Error', 'Please enter a valid amount.', 'error');
        return;
    }
    
    if (amount > currentUser.balance) {
        showNotification('Insufficient Funds', 'You do not have enough balance for this transfer.', 'error');
        return;
    }
    
    // Store transfer data
    currentTransferData = {
        country,
        bank,
        routingNumber,
        accountNumber,
        recipient,
        reason,
        amount
    };
    
    // Show security verification
    document.getElementById('transfer-form-container').style.display = 'none';
    document.getElementById('security-codes-container').style.display = 'block';
    
    // Check if user has codes
    if (!currentUser.codes.nrc) {
        showNotification('Missing Security Code', 'Please contact admin to get your NRC security code.', 'warning');
        resetTransferModal();
        return;
    }
}

function handleNRCVerification() {
    const enteredCode = document.getElementById('nrc-code-input').value;
    const feedback = document.getElementById('nrc-feedback');
    
    if (!enteredCode) {
        feedback.textContent = 'Please enter your NRC code.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    if (enteredCode !== currentUser.codes.nrc) {
        feedback.textContent = 'Invalid NRC code. Please try again.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    // NRC verification successful
    feedback.textContent = 'NRC code verified successfully!';
    feedback.className = 'code-input-feedback valid';
    
    // Enable SWIFT step
    document.getElementById('nrc-code-step').classList.remove('active');
    document.getElementById('swift-code-step').classList.add('active');
    document.getElementById('swift-code-input').disabled = false;
}

function handleSWIFTVerification() {
    const enteredCode = document.getElementById('swift-code-input').value;
    const feedback = document.getElementById('swift-feedback');
    
    if (!enteredCode) {
        feedback.textContent = 'Please enter your SWIFT code.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    if (!currentUser.codes.swift) {
        feedback.textContent = 'SWIFT code not assigned. Please contact admin.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    if (enteredCode !== currentUser.codes.swift) {
        feedback.textContent = 'Invalid SWIFT code. Please try again.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    // SWIFT verification successful
    feedback.textContent = 'SWIFT code verified successfully!';
    feedback.className = 'code-input-feedback valid';
    
    // Enable IMF step
    document.getElementById('swift-code-step').classList.remove('active');
    document.getElementById('imf-code-step').classList.add('active');
    document.getElementById('imf-code-input').disabled = false;
}

function handleIMFVerification() {
    const enteredCode = document.getElementById('imf-code-input').value;
    const feedback = document.getElementById('imf-feedback');
    
    if (!enteredCode) {
        feedback.textContent = 'Please enter your IMF code.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    if (!currentUser.codes.imf) {
        feedback.textContent = 'IMF code not assigned. Please contact admin.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    if (enteredCode !== currentUser.codes.imf) {
        feedback.textContent = 'Invalid IMF code. Please try again.';
        feedback.className = 'code-input-feedback error';
        return;
    }
    
    // IMF verification successful - complete transfer
    completeTransfer();
}

function completeTransfer() {
    // Process the transfer
    currentUser.balance -= currentTransferData.amount;
    
    const transaction = {
        id: Date.now().toString(),
        type: 'international_transfer',
        recipient: currentTransferData.recipient,
        country: currentTransferData.country,
        bank: currentTransferData.bank,
        amount: -currentTransferData.amount,
        description: `International transfer to ${currentTransferData.recipient}`,
        date: new Date().toISOString(),
        status: 'completed',
        reason: currentTransferData.reason
    };
    
    currentUser.transactions.push(transaction);
    saveUserDatabase();
    
    // Update UI
    updateAccountDisplay();
    updateTransactionHistory();
    
    // Show success screen
    document.getElementById('security-codes-container').style.display = 'none';
    document.getElementById('transfer-success').style.display = 'block';
    
    // Display transfer details
    const transferDetails = document.getElementById('transfer-details');
    transferDetails.innerHTML = `
        <h4>Transfer Details:</h4>
        <p><strong>Recipient:</strong> ${currentTransferData.recipient}</p>
        <p><strong>Bank:</strong> ${currentTransferData.bank}</p>
        <p><strong>Country:</strong> ${currentTransferData.country}</p>
        <p><strong>Amount:</strong> $${currentTransferData.amount.toFixed(2)}</p>
        <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
    `;
    
    // Send notifications
    showNotification('Transfer Successful', 'Your international transfer has been processed.', 'success');
    sendNotification(currentUser, 'international_transfer', currentTransferData);
}

function resetTransferModal() {
    document.getElementById('transfer-form-container').style.display = 'block';
    document.getElementById('security-codes-container').style.display = 'none';
    document.getElementById('transfer-success').style.display = 'none';
    
    // Reset form
    document.getElementById('transfer-form').reset();
    document.getElementById('bank-selection-container').style.display = 'none';
    document.getElementById('routing-account-fields').style.display = 'none';
    
    // Reset security steps
    document.getElementById('nrc-code-step').classList.add('active');
    document.getElementById('swift-code-step').classList.remove('active');
    document.getElementById('imf-code-step').classList.remove('active');
    document.getElementById('nrc-code-input').value = '';
    document.getElementById('swift-code-input').value = '';
    document.getElementById('imf-code-input').value = '';
    document.getElementById('swift-code-input').disabled = true;
    document.getElementById('imf-code-input').disabled = true;
    
    // Clear feedback messages
    document.getElementById('nrc-feedback').textContent = '';
    document.getElementById('swift-feedback').textContent = '';
    document.getElementById('imf-feedback').textContent = '';
    
    // Clear transfer data
    currentTransferData = {};
}

// Settings functions
function handleSaveProfile() {
    const fullname = document.getElementById('settings-fullname').value;
    const email = document.getElementById('settings-email').value;
    const phone = document.getElementById('settings-phone').value;
    const newPassword = document.getElementById('settings-password').value;
    
    let updated = false;
    
    if (fullname && fullname !== currentUser.fullname) {
        currentUser.fullname = fullname;
        updated = true;
    }
    
    if (email && email !== currentUser.email) {
        // Check if email is already taken
        const existingUser = userDatabase.find(u => u.email === email && u.username !== currentUser.username);
        if (existingUser) {
            showNotification('Error', 'This email is already in use.', 'error');
            return;
        }
        currentUser.email = email;
        updated = true;
    }
    
    if (phone && phone !== currentUser.phone) {
        currentUser.phone = phone;
        updated = true;
    }
    
    if (newPassword && newPassword.length >= 6) {
        currentUser.password = newPassword;
        updated = true;
    }
    
    if (updated) {
        saveUserDatabase();
        populateUserDashboard();
        showNotification('Profile Updated', 'Your profile has been updated successfully.', 'success');
        sendNotification(currentUser, 'profile_updated');
        
        // Clear form
        document.getElementById('settings-fullname').value = '';
        document.getElementById('settings-email').value = '';
        document.getElementById('settings-phone').value = '';
        document.getElementById('settings-password').value = '';
    } else {
        showNotification('No Changes', 'No changes were made to your profile.', 'info');
    }
}

function handleSaveNotifications() {
    // In a real app, these would be saved to the user's preferences
    showNotification('Settings Saved', 'Your notification preferences have been updated.', 'success');
}

// Utility functions
function updateDateTime() {
    const now = new Date();
    const timeElement = document.getElementById('current-time');
    const dateElement = document.getElementById('current-date');
    
    if (timeElement) {
        timeElement.textContent = now.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    }
    
    if (dateElement) {
        dateElement.textContent = now.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
}

function updateGreeting() {
    const now = new Date();
    const hour = now.getHours();
    let greeting;
    
    if (hour < 12) {
        greeting = 'Good morning';
    } else if (hour < 17) {
        greeting = 'Good afternoon';
    } else {
        greeting = 'Good evening';
    }
    
    const greetingElement = document.getElementById('greeting');
    if (greetingElement) {
        greetingElement.textContent = greeting;
    }
}

function generateAccountNumber() {
    return Math.random().toString().slice(2, 12).padStart(10, '0');
}

function generateRandomIP() {
    return `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
}

// Load user database from localStorage (safe initializer)
function loadUserDatabase() {
    const saved = localStorage.getItem('secureTrustBankUsers');
    if (saved) {
        try {
            userDatabase = JSON.parse(saved);
        } catch (e) {
            console.error('Failed to parse saved users:', e);
            userDatabase = [];
        }
    }
}

function saveUserDatabase() {
    try {
        localStorage.setItem('secureTrustBankUsers', JSON.stringify(userDatabase));
        logDebug('Successfully saved user database to localStorage', 'success');
        
        // Additional validation
        const savedData = localStorage.getItem('secureTrustBankUsers');
        const parsed = JSON.parse(savedData);
        if (!Array.isArray(parsed)) {
            throw new Error('Saved data is not an array');
        }
        logDebug(`Verified ${parsed.length} users in saved data`, 'success');
    } catch (err) {
        logDebug(`Failed to save user database: ${err.message}`, 'error');
        throw err; // Re-throw to handle in calling code
    }
}

function showMessage(element, message) {
    element.textContent = message;
    element.style.display = 'block';
    setTimeout(() => {
        element.style.display = 'none';
    }, 5000);
}

function showAdminMessage(message, type = 'success') {
    const element = document.getElementById(type === 'success' ? 'admin-success-message' : 'admin-error-message');
    element.textContent = message;
    element.style.display = 'block';
    setTimeout(() => {
        element.style.display = 'none';
    }, 5000);
}

// Notification system
function showNotification(title, message, type = 'info', duration = 5000) {
    const container = document.getElementById('notification-container');
    
    const notification = document.createElement('div');
    notification.className = `notification-toast ${type}`;
    
    const iconMap = {
        'success': 'fa-check-circle',
        'error': 'fa-exclamation-circle',
        'warning': 'fa-exclamation-triangle',
        'info': 'fa-info-circle'
    };
    
    notification.innerHTML = `
        <div class="notification-icon">
            <i class="fas ${iconMap[type] || iconMap.info}"></i>
        </div>
        <div class="notification-content">
            <div class="notification-title">${title}</div>
            <div class="notification-message">${message}</div>
        </div>
        <button class="notification-close">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    container.appendChild(notification);
    
    // Show notification
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    // Close button functionality
    notification.querySelector('.notification-close').addEventListener('click', () => {
        hideNotification(notification);
    });
    
    // Auto-hide
    if (duration > 0) {
        setTimeout(() => {
            hideNotification(notification);
        }, duration);
    }
}

function hideNotification(notification) {
    notification.classList.remove('show');
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 300);
}

// Email notification simulation
function sendNotification(user, eventType, additionalData = {}) {
    const notifications = {
        'registration': {
            subject: 'Welcome to SecureTrust Digital Bank!',
            message: `Dear ${user.fullname}, your SecureTrust Digital Bank account has been created successfully. Please wait for admin activation.`
        },
        'login': {
            subject: 'Login Notification',
            message: `Dear ${user.fullname}, you have successfully logged into your SecureTrust Bank account.`
        },
        'account_activated': {
            subject: 'Account Activated',
            message: `Dear ${user.fullname}, your SecureTrust Bank account has been activated. You can now access all banking features.`
        },
        'account_deactivated': {
            subject: 'Account Deactivated',
            message: `Dear ${user.fullname}, your SecureTrust Bank account has been deactivated. Please contact support for assistance.`
        },
        'account_deleted': {
            subject: 'Account Deleted',
            message: `Dear ${user.fullname}, your SecureTrust Bank account has been deleted as requested.`
        },
        'deposit_added': {
            subject: 'Deposit Notification',
            message: `Dear ${user.fullname}, $${additionalData.amount?.toFixed(2)} has been deposited to your ${additionalData.accountType} account. Description: ${additionalData.description}`
        },
        'codes_assigned': {
            subject: 'Security Codes Assigned',
            message: `Dear ${user.fullname}, your security codes have been assigned to your account. Please keep them secure.`
        },
        'profile_updated': {
            subject: 'Profile Updated',
            message: `Dear ${user.fullname}, your profile information has been updated successfully.`
        },
        'account_numbers_updated': {
            subject: 'Account Numbers Updated',
            message: `Dear ${user.fullname}, your account numbers have been updated by the administrator.`
        },
        'password_reset': {
            subject: 'Password Reset Request',
            message: `Dear ${user.fullname}, you have requested to reset your password. Please follow the instructions in this email.`
        },
        'bill_payment': {
            subject: 'Bill Payment Confirmation',
            message: `Dear ${user.fullname}, your bill payment of $${additionalData.amount?.toFixed(2)} to ${additionalData.payee} has been processed successfully.`
        },
        'e_transfer': {
            subject: 'e-Transfer Sent',
            message: `Dear ${user.fullname}, you have sent an e-Transfer of $${additionalData.amount?.toFixed(2)} to ${additionalData.recipient} (${additionalData.recipientEmail}).`
        },
        'investment': {
            subject: 'Investment Confirmation',
            message: `Dear ${user.fullname}, your investment of $${additionalData.amount?.toFixed(2)} in ${additionalData.type} has been processed successfully.`
        },
        'international_transfer': {
            subject: 'International Transfer Confirmation',
            message: `Dear ${user.fullname}, your international transfer of $${additionalData.amount?.toFixed(2)} to ${additionalData.recipient} has been processed. Please allow 48 hours for completion.`
        },
        'account_created_by_admin': {
            subject: 'SecureTrust Digital Bank Account Created',
            message: `Dear ${user.fullname}, your SecureTrust Digital Bank account has been created by the administrator. You can now log in with your credentials.`
        }
    };
    
    const notification = notifications[eventType];
    if (notification) {
        console.log(`EMAIL SENT TO: ${user.email}`);
        console.log(`SUBJECT: ${notification.subject}`);
        console.log(`MESSAGE: ${notification.message}`);
        console.log(`TIMESTAMP: ${new Date().toISOString()}`);
        console.log('---');
        
        // Also log SMS simulation
        console.log(`SMS SENT TO: ${user.phone}`);
        console.log(`MESSAGE: ${notification.subject} - ${notification.message}`);
        console.log(`TIMESTAMP: ${new Date().toISOString()}`);
        console.log('---');
    }
}

// Image upload handlers
function handleProfileImageUpload() {
    const file = this.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('image-preview');
            preview.innerHTML = `<img src="${e.target.result}" alt="Profile Preview">`;
        };
        reader.readAsDataURL(file);
    }
}

function handleAdminProfileImageUpload() {
    const file = this.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('admin-image-preview');
            preview.innerHTML = `<img src="${e.target.result}" alt="Profile Preview">`;
        };
        reader.readAsDataURL(file);
    }
}

function handleEditProfileImageUpload() {
    const file = this.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('edit-image-preview');
            preview.innerHTML = `<img src="${e.target.result}" alt="Profile Preview">`;
        };
        reader.readAsDataURL(file);
    }
}

// Form clearing functions
function clearRegistrationForm() {
    document.getElementById('fullname').value = '';
    document.getElementById('email').value = '';
    document.getElementById('phone').value = '';
    document.getElementById('new-username').value = '';
    document.getElementById('account-type').value = '';
    document.getElementById('new-password').value = '';
    document.getElementById('confirm-password').value = '';
    document.getElementById('profile-image').value = '';
    document.getElementById('register-btn').classList.remove('btn-filled');
    document.getElementById('image-preview').innerHTML = `
        <div class="image-preview-placeholder">
            <i class="fas fa-user"></i>
            <span>No image selected</span>
        </div>
    `;
}

function clearAdminCreateUserForm() {
    document.getElementById('admin-fullname').value = '';
    document.getElementById('admin-email').value = '';
    document.getElementById('admin-phone').value = '';
    document.getElementById('admin-username').value = '';
    document.getElementById('admin-account-type').value = '';
    document.getElementById('admin-password').value = '';
    document.getElementById('admin-primary-account').value = '';
    document.getElementById('admin-savings-account').value = '';
    document.getElementById('admin-usd-account').value = '';
    document.getElementById('admin-profile-image').value = '';
    document.getElementById('admin-image-preview').innerHTML = `
        <div class="image-preview-placeholder">
            <i class="fas fa-user"></i>
            <span>No image selected</span>
        </div>
    `;
}

// User search function
function handleUserSearch() {
    const searchTerm = document.getElementById('user-search').value.toLowerCase();
    const tableRows = document.querySelectorAll('#user-management-table-body tr');
    let visibleCount = 0;
    
    tableRows.forEach(row => {
        const cells = row.querySelectorAll('td');
        let matches = false;
        
        cells.forEach(cell => {
            if (cell.textContent.toLowerCase().includes(searchTerm)) {
                matches = true;
            }
        });
        
        if (matches || searchTerm === '') {
            row.style.display = '';
            visibleCount++;
        } else {
            row.style.display = 'none';
        }
    });
    
    document.getElementById('user-count').textContent = visibleCount;
}

// Initialize profile image change functionality
document.addEventListener('DOMContentLoaded', function() {
    const changeProfileBtn = document.getElementById('change-profile-btn');
    if (changeProfileBtn) {
        changeProfileBtn.addEventListener('click', function() {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.onchange = function() {
                const file = this.files[0];
    if (file) {
        // Show loading state
        const profileImageDisplay = document.getElementById('user-profile-image');
        if (profileImageDisplay) {
            profileImageDisplay.innerHTML = `
                <div class="profile-image-loading">
                    <i class="fas fa-spinner fa-spin"></i>
                    <span>Uploading...</span>
                </div>
            `;
        }

        // Validate file size and type
        if (file.size > 5 * 1024 * 1024) { // 5MB limit
            showNotification('Error', 'Profile image must be less than 5MB', 'error');
            if (profileImageDisplay) populateUserDashboard(); // Restore previous state
            return;
        }
        
        if (!file.type.match('image.*')) {
            showNotification('Error', 'Please select a valid image file', 'error');
            if (profileImageDisplay) populateUserDashboard(); // Restore previous state
            return;
        }

        const reader = new FileReader();
        reader.onerror = function() {
            showNotification('Error', 'Failed to read image file', 'error');
            if (profileImageDisplay) populateUserDashboard(); // Restore previous state
        };

        reader.onload = function(e) {
            const img = new Image();
            img.onerror = function() {
                showNotification('Error', 'Failed to process image', 'error');
                if (profileImageDisplay) populateUserDashboard(); // Restore previous state
            };

            img.onload = function() {
                // Create a canvas to resize the image if needed
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                
                // Maximum dimensions
                const MAX_SIZE = 500;
                if (width > MAX_SIZE || height > MAX_SIZE) {
                    if (width > height) {
                        height = height * (MAX_SIZE / width);
                        width = MAX_SIZE;
                    } else {
                        width = width * (MAX_SIZE / height);
                        height = MAX_SIZE;
                    }
                }
                
                canvas.width = width;
                canvas.height = height;                            // Draw and compress image
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, width, height);
                            
                            // Get compressed image data
                            const compressedImage = canvas.toDataURL('image/jpeg', 0.8);
                            
                            // Update current user's profile image
                            currentUser.profileImage = compressedImage;
                            saveUserDatabase();
                            
                            // Update display
                            populateUserDashboard();
                            
                            showNotification('Success', 'Profile image updated successfully', 'success');
                            sendNotification(currentUser, 'profile_updated');
                        };
                        img.src = e.target.result;
                    };
                    reader.readAsDataURL(file);
                }
            };
            input.click();
        });
    }
});

// Consolidated script for exploreproductpage (runs only on pages with .page-title)
(function(){
    if (!document.querySelector('.page-title')) return;

    // Toggle bar
    document.getElementById('toggleBar')?.addEventListener('click', function() {
        const toggleContent = document.getElementById('toggleContent');
        if (toggleContent) toggleContent.classList.toggle('active');
    });

    // Close toggle content when clicking outside
    document.addEventListener('click', function(e) {
        const toggleBar = document.getElementById('toggleBar');
        const toggleContent = document.getElementById('toggleContent');
        if (toggleBar && toggleContent && !toggleBar.contains(e.target) && !toggleContent.contains(e.target)) {
            toggleContent.classList.remove('active');
        }
    });

    function contactSupport() { alert('Connecting you to our support team. Please hold while we transfer your call.'); }

    // Service modal controls
    const addAccountBtn = document.getElementById('addAccountBtn');
    const browseOffersBtn = document.getElementById('browseOffersBtn');
    const contactAdvisorBtn = document.getElementById('contactAdvisorBtn');
    const bookAppointmentBtn = document.getElementById('bookAppointmentBtn');
    const addAccountModal = document.getElementById('addAccountModal');
    const browseOffersModal = document.getElementById('browseOffersModal');
    const serviceDetailModal = document.getElementById('serviceDetailModal');
    const closeAddAccountModal = document.getElementById('closeAddAccountModal');
    const closeBrowseOffersModal = document.getElementById('closeBrowseOffersModal');
    const closeServiceDetailModal = document.getElementById('closeServiceDetailModal');
    const cancelAddAccount = document.getElementById('cancelAddAccount');
    const closeOffersModal = document.getElementById('closeOffersModal');
    const cancelServiceDetail = document.getElementById('cancelServiceDetail');
    const submitAddAccount = document.getElementById('submitAddAccount');
    const applyForService = document.getElementById('applyForService');
    const serviceCards = document.querySelectorAll('.service-card');
    const serviceDetailTitle = document.getElementById('serviceDetailTitle');
    const serviceDetailContent = document.getElementById('serviceDetailContent');

    if (addAccountBtn) addAccountBtn.addEventListener('click', () => { if (addAccountModal) addAccountModal.style.display = 'flex'; });
    if (browseOffersBtn) browseOffersBtn.addEventListener('click', () => { if (browseOffersModal) browseOffersModal.style.display = 'flex'; });
    if (contactAdvisorBtn) contactAdvisorBtn.addEventListener('click', () => { alert('Thank you for your interest! A SecureTrust advisor will contact you within 24 hours.'); });
    if (bookAppointmentBtn) bookAppointmentBtn.addEventListener('click', () => { alert('Redirecting to appointment booking system...'); });

    if (closeAddAccountModal) closeAddAccountModal.addEventListener('click', () => { if (addAccountModal) addAccountModal.style.display = 'none'; });
    if (closeBrowseOffersModal) closeBrowseOffersModal.addEventListener('click', () => { if (browseOffersModal) browseOffersModal.style.display = 'none'; });
    if (closeServiceDetailModal) closeServiceDetailModal.addEventListener('click', () => { if (serviceDetailModal) serviceDetailModal.style.display = 'none'; });
    if (cancelAddAccount) cancelAddAccount.addEventListener('click', () => { if (addAccountModal) addAccountModal.style.display = 'none'; });
    if (closeOffersModal) closeOffersModal.addEventListener('click', () => { if (browseOffersModal) browseOffersModal.style.display = 'none'; });
    if (cancelServiceDetail) cancelServiceDetail.addEventListener('click', () => { if (serviceDetailModal) serviceDetailModal.style.display = 'none'; });

    if (submitAddAccount) submitAddAccount.addEventListener('click', () => {
        const accountType = document.getElementById('accountType')?.value;
        const fullName = document.getElementById('fullName')?.value;
        const email = document.getElementById('email')?.value;
        if (!accountType || !fullName || !email) { alert('Please fill in all fields'); return; }
        alert(`Thank you ${fullName}! We've received your request for a ${accountType} account and will contact you at ${email} shortly.`);
        if (addAccountModal) addAccountModal.style.display = 'none';
        if (document.getElementById('accountType')) document.getElementById('accountType').value = '';
    });

    if (applyForService) applyForService.addEventListener('click', () => { alert('Redirecting to application form...'); if (serviceDetailModal) serviceDetailModal.style.display = 'none'; });

    serviceCards.forEach(card => {
        card.addEventListener('click', () => {
            const service = card.getAttribute('data-service');
            const detail = window.serviceDetails && window.serviceDetails[service];
            if (detail) {
                if (serviceDetailTitle) serviceDetailTitle.textContent = detail.title;
                if (serviceDetailContent) serviceDetailContent.innerHTML = detail.content;
                if (serviceDetailModal) serviceDetailModal.style.display = 'flex';
            }
        });
    });

    window.addEventListener('click', (e) => {
        if (e.target === addAccountModal) addAccountModal.style.display = 'none';
        if (e.target === browseOffersModal) browseOffersModal.style.display = 'none';
        if (e.target === serviceDetailModal) serviceDetailModal.style.display = 'none';
    });

    const mobileMenu = document.querySelector('.mobile-menu');
    if (mobileMenu) mobileMenu.addEventListener('click', () => { alert('Mobile menu would open here.'); });
})();

// Consolidated createaccount page script
(function(){
    // guard for create account page
    if (!document.querySelector('.register-form')) return;

    // DOM Elements
    const registerBtn = document.getElementById('register-btn');
    const showLoginBtn = document.getElementById('show-login');
    const registerErrorMessage = document.getElementById('register-error-message');
    const registerSuccessMessage = document.getElementById('register-success-message');
    const userImageInput = document.getElementById('user-image');
    const uploadUserImageBtn = document.getElementById('upload-user-image-btn');
    const userImagePreview = document.getElementById('user-image-preview');
    const registerPasswordToggle = document.getElementById('register-password-toggle');
    const confirmPasswordToggle = document.getElementById('confirm-password-toggle');
    const newPasswordInput = document.getElementById('new-password');
    const confirmPasswordInput = document.getElementById('confirm-password');

    let userDatabaseLocal = [];

    if (registerBtn) registerBtn.addEventListener('click', () => {
        const fullname = document.getElementById('fullname')?.value;
        const email = document.getElementById('email')?.value;
        const phone = document.getElementById('phone')?.value;
        const username = document.getElementById('new-username')?.value;
        const accountType = document.getElementById('account-type')?.value;
        const password = document.getElementById('new-password')?.value;
        const confirmPassword = document.getElementById('confirm-password')?.value;

        // simplified flow: call completeRegistration
        completeRegistration(fullname,email,phone,username,accountType,password,confirmPassword,null);
    });

    function completeRegistration(fullname, email, phone, username, accountType, password, confirmPassword, profileImage) {
        if (!fullname || !email || !phone || !username || !accountType || !password || !confirmPassword) {
            showMessage(registerErrorMessage, 'Please fill all fields.');
            return;
        }
        if (password !== confirmPassword) { showMessage(registerErrorMessage,'Passwords do not match.'); return; }
        if (password.length < 6) { showMessage(registerErrorMessage,'Password must be at least 6 characters.'); return; }
        if (userDatabaseLocal.find(u=>u.username===username)) { showMessage(registerErrorMessage,'Username already exists.'); return; }

        const newUser = { fullname,email,phone,username,accountType,password,isAdmin:false,isActive:false,balance:0,codes:{swift:'',cot:'',imf:''},transactions:[],registrationDate:new Date().toISOString(),profileImage };
        userDatabaseLocal.push(newUser);
        showMessage(registerSuccessMessage,'Account created successfully! Please wait for admin activation.');
        console.log('New user registered:',newUser);
    }

    function showMessage(element,message){ if (!element) return; element.textContent = message; element.style.display='block'; setTimeout(()=>element.style.display='none',5000); }
})();

// Consolidated contactus page script
(function(){
    if (!document.getElementById('contactForm') && !document.getElementById('contactModal')) return;

    function showModal(type, customMessage = null) {
        const modal = document.getElementById('contactModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalMessage = document.getElementById('modalMessage');

        switch(type) {
            case 'appointment':
                modalTitle.textContent = 'Book an Appointment';
                modalMessage.textContent = 'Our scheduling system will open in a new window. Please select your preferred date and time.';
                break;
            case 'financing':
                modalTitle.textContent = 'Home Financing Support';
                modalMessage.textContent = 'Our mortgage specialists are available to discuss your home financing needs. Please call 1-800-123-4567 or visit your local branch.';
                break;
            case 'call':
                modalTitle.textContent = 'Email Us';
                modalMessage.textContent = 'You can reach us at support@securetrustbank.com for any inquiries. Our customer service representatives will respond within 24 hours.';
                break;
            case 'feedback':
                modalTitle.textContent = 'Give Feedback';
                modalMessage.textContent = 'We value your feedback. Please take a moment to complete our short survey about your experience.';
                break;
            case 'app':
                modalTitle.textContent = 'App Performance';
                modalMessage.textContent = 'Manage your online experience through our mobile app settings. Download our app from the App Store or Google Play.';
                break;
            case 'form':
                modalTitle.textContent = 'Message Sent';
                modalMessage.textContent = customMessage;
                break;
        }

        if (modal) modal.style.display = 'flex';
    }

    function closeModal() {
        const modal = document.getElementById('contactModal');
        if (modal) modal.style.display = 'none';
    }

    window.showModal = showModal;
    window.closeModal = closeModal;

    // Form submission
    const form = document.getElementById('contactForm');
    if (form) {
        form.addEventListener('submit', function(e){
            e.preventDefault();
            const name = document.getElementById('name')?.value || '';
            const email = document.getElementById('email')?.value || '';
            showModal('form', `Thank you, ${name}! Your message has been sent. We'll get back to you at ${email} soon.`);
            form.reset();
        });
    }

    // Close modal when clicking outside
    window.addEventListener('click', function(e){
        const modal = document.getElementById('contactModal');
        if (e.target === modal) closeModal();
    });
})();