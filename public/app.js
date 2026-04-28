// Data Stores
let users = JSON.parse(localStorage.getItem('assetShieldUsersDb')) || []; // In-memory mock DB for auth

// Helper Functions
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.style.borderColor = isError ? 'var(--danger)' : 'var(--cyan)';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function copyHash() {
    const hashInput = document.getElementById('result-hash');
    if (hashInput) {
        hashInput.select();
        document.execCommand('copy');
        showToast('Fingerprint copied to clipboard!');
    }
}

function formatDate(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString();
}

function checkAuth() {
    const user = JSON.parse(localStorage.getItem('assetShieldUser'));
    const isDashboard = window.location.pathname.includes('dashboard');
    const landingHero = document.getElementById('landingHero');
    const authSection = document.getElementById('authSection');
    
    if (user && !isDashboard) {
        window.location.href = '/dashboard.html';
    } else if (!user && isDashboard) {
        window.location.href = '/';
    }
    
    if (user && isDashboard) {
        const nameEl = document.getElementById('display-name');
        const emailEl = document.getElementById('display-email');
        if (nameEl) nameEl.textContent = user.name || 'Operative';
        if (emailEl) emailEl.textContent = user.email || 'unknown';
        
        const repName = document.getElementById('report-name');
        const repEmail = document.getElementById('report-email');
        if (repName) repName.value = user.name;
        if (repEmail) repEmail.value = user.email;
    }
}

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();

    // =============== LANDING PAGE LOGIC ===============
    const logoLink = document.getElementById('logoLink');
    const mainLogo = document.querySelector('.main-logo');
    const enterApp = document.getElementById('enterApp');
    const landingHero = document.getElementById('landingHero');
    const authSection = document.getElementById('authSection');

    function goToAuth() {
        console.log("Navigating to auth section...");
        if (landingHero && authSection) {
            landingHero.classList.add('fade-out');
            setTimeout(() => {
                landingHero.classList.add('hidden');
                authSection.classList.remove('hidden');
                authSection.style.opacity = '0';
                setTimeout(() => {
                    authSection.style.opacity = '1';
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }, 50);
            }, 800);
        }
    }

    if (logoLink) logoLink.addEventListener('click', goToAuth);
    if (mainLogo) mainLogo.addEventListener('click', (e) => {
        e.stopPropagation();
        goToAuth();
    });
    if (enterApp) enterApp.addEventListener('click', goToAuth);

    // =============== AUTH LOGIC (index.html) ===============
    const signInForm = document.getElementById('signInForm');
    const signUpForm = document.getElementById('signUpForm');
    const showSignUpBtn = document.getElementById('showSignUp');
    const showSignInBtn = document.getElementById('showSignIn');
    const signInCard = document.getElementById('signInCard');
    const signUpCard = document.getElementById('signUpCard');

    if (showSignUpBtn && showSignInBtn) {
        showSignUpBtn.addEventListener('click', () => {
            signInCard.classList.add('hidden');
            signUpCard.classList.remove('hidden');
        });

        showSignInBtn.addEventListener('click', () => {
            signUpCard.classList.add('hidden');
            signInCard.classList.remove('hidden');
        });
    }

    if (signUpForm) {
        signUpForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('signup-name').value;
            const email = document.getElementById('signup-email').value;
            const password = document.getElementById('signup-password').value;
            const confirm = document.getElementById('signup-confirm').value;

            if (password !== confirm) {
                alert('Passwords do not match');
                return;
            }

            const existingUser = users.find(u => u.email === email);
            if (existingUser) {
                alert('Account with this email already exists!');
                return;
            }

            // Save user to our mock database
            users.push({ name, email, password });
            localStorage.setItem('assetShieldUsersDb', JSON.stringify(users));

            // Log them in immediately
            localStorage.setItem('assetShieldUser', JSON.stringify({ name, email }));
            window.location.href = '/dashboard.html';
        });
    }

    if (signInForm) {
        signInForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById('signin-email').value;
            const password = document.getElementById('signin-password').value;

            // Validate against registered users
            const user = users.find(u => u.email === email && u.password === password);

            if (user) {
                localStorage.setItem('assetShieldUser', JSON.stringify({ name: user.name, email: user.email }));
                window.location.href = '/dashboard.html';
            } else {
                alert('Invalid email or password. Please make sure you have an account, or Sign Up first.');
            }
        });
    }

    // =============== DASHBOARD NAVIGATION ===============
    const navLinks = {
        'nav-upload': 'view-upload',
        'nav-history': 'view-history',
        'nav-alerts': 'view-alerts',
        'nav-report': 'view-report'
    };

    const logoutBtn = document.getElementById('nav-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('assetShieldUser');
            window.location.href = '/';
        });
    }

    Object.keys(navLinks).forEach(navId => {
        const navEl = document.getElementById(navId);
        if (navEl) {
            navEl.addEventListener('click', (e) => {
                e.preventDefault();
                
                // Update active state
                document.querySelectorAll('.nav-links a').forEach(el => el.classList.remove('active'));
                navEl.classList.add('active');

                // Show correct view
                Object.values(navLinks).forEach(viewId => {
                    document.getElementById(viewId).classList.add('hidden');
                });
                document.getElementById(navLinks[navId]).classList.remove('hidden');

                // Load data if needed
                if (navId === 'nav-history') {
                    loadHistory();
                } else if (navId === 'nav-alerts') {
                    markAlertsAsRead();
                    loadAlerts();
                }
            });
        }
    });

    async function checkTheftAlerts() {
        const user = JSON.parse(localStorage.getItem('assetShieldUser'));
        if (!user) return;
        try {
            const response = await fetch(`http://localhost:5001/alerts?email=${encodeURIComponent(user.email)}`);
            const alertsData = await response.json();
            
            const lastSeenCount = parseInt(localStorage.getItem(`assetShield_lastAlertCount_${user.email}`) || '0');
            const newAlertsCount = alertsData.length - lastSeenCount;

            if (newAlertsCount > 0) {
                showToast(`⚠️ WARNING: You have ${newAlertsCount} NEW Theft Alerts! Check the Theft Alerts tab.`, true);
                
                const navAlerts = document.getElementById('nav-alerts');
                if (navAlerts && !navAlerts.innerHTML.includes('badge')) {
                    navAlerts.innerHTML += `<span class="badge" id="alerts-badge" style="background: var(--danger); color: white; padding: 2px 6px; border-radius: 50%; font-size: 0.7rem; margin-left: auto;">${newAlertsCount}</span>`;
                }
            }
        } catch (e) {}
    }

    async function markAlertsAsRead() {
        const user = JSON.parse(localStorage.getItem('assetShieldUser'));
        if (!user) return;
        try {
            const response = await fetch(`http://localhost:5001/alerts?email=${encodeURIComponent(user.email)}`);
            const alertsData = await response.json();
            localStorage.setItem(`assetShield_lastAlertCount_${user.email}`, alertsData.length);
            
            const badge = document.getElementById('alerts-badge');
            if (badge) {
                badge.remove();
            }
        } catch(e) {}
    }

    if (window.location.pathname.includes('dashboard')) {
        checkTheftAlerts();
    }

    // =============== UPLOAD LOGIC ===============
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const browseBtn = document.getElementById('browse-btn');
    const uploadBtn = document.getElementById('upload-btn');
    const fileNameDisplay = document.getElementById('file-name-display');
    const selectedFileInfo = document.getElementById('selected-file-info');
    let selectedFile = null;

    if (dropZone && fileInput && browseBtn) {
        browseBtn.addEventListener('click', (e) => {
            e.preventDefault();
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFileSelect(e.target.files[0]);
            }
        });

        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('dragover');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                handleFileSelect(e.dataTransfer.files[0]);
            }
        });
    }

    function handleFileSelect(file) {
        selectedFile = file;
        fileNameDisplay.textContent = file.name;
        selectedFileInfo.classList.remove('hidden');
        uploadBtn.classList.remove('hidden');
        
        // Hide previous results
        document.getElementById('scan-results').classList.add('hidden');
    }

    if (uploadBtn) {
        uploadBtn.addEventListener('click', async () => {
            if (!selectedFile) return;

            const formData = new FormData();
            formData.append('file', selectedFile);
            const user = JSON.parse(localStorage.getItem('assetShieldUser'));
            if (user) {
                formData.append('email', user.email);
                formData.append('name', user.name);
            }

            document.getElementById('scan-loading').classList.remove('hidden');
            uploadBtn.classList.add('hidden');

            try {
                const response = await fetch('http://localhost:5001/upload', {
                    method: 'POST',
                    body: formData
                });
                
                const data = await response.json();
                
                if (response.ok) {
                    displayScanResults(data);
                } else {
                    showToast(data.error || 'Upload failed', true);
                    uploadBtn.classList.remove('hidden');
                }
            } catch (error) {
                console.error('Error:', error);
                showToast('Server connection failed', true);
                uploadBtn.classList.remove('hidden');
            } finally {
                document.getElementById('scan-loading').classList.add('hidden');
            }
        });
    }

    function displayScanResults(data) {
        const resultsCard = document.getElementById('scan-results');
        const statusBadge = document.getElementById('result-status');
        const validBadge = document.getElementById('result-valid');
        
        document.getElementById('result-hash').value = data.fingerprint || 'N/A';
        document.getElementById('result-ai').textContent = data.aiAnalysis || 'Analysis unavailable';
        document.getElementById('result-filename').textContent = data.filename || 'Unknown';
        document.getElementById('result-size').textContent = data.size ? data.size.toLocaleString() : '0';
        document.getElementById('result-type').textContent = data.type || 'Unknown';

        if (data.isDuplicate) {
            statusBadge.textContent = 'YES';
            statusBadge.className = 'status-badge status-duplicate';
            if(validBadge) {
                validBadge.textContent = 'False';
                validBadge.style.color = 'var(--danger)';
            }
            const socialShare = document.getElementById('social-share');
            if (socialShare) socialShare.classList.add('hidden');
        } else {
            statusBadge.textContent = 'NO';
            statusBadge.className = 'status-badge status-original';
            if(validBadge) {
                validBadge.textContent = 'True';
                validBadge.style.color = 'var(--success)';
            }
            const socialShare = document.getElementById('social-share');
            if (socialShare) socialShare.classList.remove('hidden');
        }

        resultsCard.classList.remove('hidden');
        
        // Hide file selection info but keep selectedFile for sharing
        selectedFileInfo.classList.add('hidden');
    }

    // =============== HISTORY LOGIC ===============
    async function loadHistory() {
        const tbody = document.getElementById('history-tbody');
        const emptyState = document.getElementById('history-empty');
        const table = document.querySelector('.table-container table');
        
        if (!tbody) return;

        const user = JSON.parse(localStorage.getItem('assetShieldUser'));
        if (!user) return;

        try {
            const response = await fetch(`http://localhost:5001/history?email=${encodeURIComponent(user.email)}`);
            const historyData = await response.json();

            tbody.innerHTML = '';
            
            if (historyData.length === 0) {
                emptyState.classList.remove('hidden');
                table.classList.add('hidden');
                return;
            }

            emptyState.classList.add('hidden');
            table.classList.remove('hidden');

            historyData.reverse().forEach(item => {
                const tr = document.createElement('tr');
                if (item.isDuplicate) {
                    tr.classList.add('duplicate-row');
                }

                const statusText = item.isDuplicate ? 
                    '<span class="text-danger" style="font-weight:bold;">Yes</span>' : 
                    '<span class="text-success">No</span>';

                tr.innerHTML = `
                    <td>${item.filename || 'Unknown'}</td>
                    <td>${item.type || 'N/A'}</td>
                    <td>${item.size ? item.size.toLocaleString() : '0'} B</td>
                    <td class="mono"><span class="truncate-hash" title="${item.fingerprint}">${item.fingerprint || 'N/A'}</span></td>
                    <td>${statusText}</td>
                    <td>${item.uploadTime ? formatDate(item.uploadTime) : 'N/A'}</td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            console.error('Failed to load history:', error);
            showToast('Failed to load file history', true);
        }
    }

    window.clearHistory = async function() {
        if (!confirm("Are you sure you want to clear your entire file history? This action cannot be undone.")) return;
        
        const user = JSON.parse(localStorage.getItem('assetShieldUser'));
        if (!user) return;
        
        try {
            const response = await fetch(`http://localhost:5001/history?email=${encodeURIComponent(user.email)}`, {
                method: 'DELETE'
            });
            const data = await response.json();
            
            if (data.success) {
                showToast('✅ File history cleared successfully!');
                loadHistory(); // Reload table
            } else {
                showToast('Failed to clear history', true);
            }
        } catch (error) {
            console.error('Clear history error:', error);
            showToast('Server connection failed', true);
        }
    };

    // =============== ALERTS LOGIC ===============
    async function loadAlerts() {
        const tbody = document.getElementById('alerts-tbody');
        const emptyState = document.getElementById('alerts-empty');
        const table = document.querySelector('#view-alerts .table-container table');
        
        if (!tbody) return;

        const user = JSON.parse(localStorage.getItem('assetShieldUser'));
        if (!user) return;

        try {
            const response = await fetch(`http://localhost:5001/alerts?email=${encodeURIComponent(user.email)}`);
            const alertsData = await response.json();

            tbody.innerHTML = '';
            
            if (alertsData.length === 0) {
                emptyState.classList.remove('hidden');
                table.classList.add('hidden');
                return;
            }

            emptyState.classList.add('hidden');
            table.classList.remove('hidden');

            alertsData.reverse().forEach(item => {
                let displayName = item.name;
                if (!displayName || displayName === 'Unknown User') {
                    const allUsers = JSON.parse(localStorage.getItem('assetShieldUsersDb')) || [];
                    const foundUser = allUsers.find(u => u.email === item.email);
                    if (foundUser) {
                        displayName = foundUser.name;
                    } else {
                        displayName = 'Unknown User';
                    }
                }

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${item.filename || 'Unknown'}</td>
                    <td class="mono"><span class="truncate-hash" title="${item.fingerprint}">${item.fingerprint || 'N/A'}</span></td>
                    <td class="text-danger" style="font-weight:bold;">${displayName} <br><small style="color:#aaa;">(${item.email})</small></td>
                    <td>${item.uploadTime ? formatDate(item.uploadTime) : 'N/A'}</td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            console.error('Failed to load alerts:', error);
            showToast('Failed to load alerts', true);
        }
    }

    // =============== COMPLAINT LOGIC ===============
    const complaintForm = document.getElementById('complaintForm');
    if (complaintForm) {
        complaintForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const payload = {
                name: document.getElementById('report-name').value,
                email: document.getElementById('report-email').value,
                subject: document.getElementById('report-subject').value,
                fingerprint: document.getElementById('report-fingerprint').value,
                description: document.getElementById('report-desc').value
            };

            try {
                const response = await fetch('http://localhost:5001/report', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                
                const data = await response.json();
                if (data.success) {
                    showToast('✅ Complaint filed successfully. Our team will review it.');
                    complaintForm.reset();
                    // Restore name and email
                    checkAuth();
                } else {
                    showToast('Failed to submit complaint', true);
                }
            } catch (error) {
                console.error('Report error:', error);
                showToast('Server connection failed', true);
            }
        });
    }

    // Native File Share Function
    window.nativeShareAsset = async function() {
        if (!selectedFile) {
            showToast('No file available to share.', true);
            return;
        }

        // Check if browser supports Web Share API with files
        if (navigator.canShare && navigator.canShare({ files: [selectedFile] })) {
            try {
                await navigator.share({
                    files: [selectedFile]
                });
                showToast('Asset shared successfully!');
            } catch (error) {
                console.error('Error sharing file:', error);
                if (error.name !== 'AbortError') {
                    showToast('Failed to share the asset.', true);
                }
            }
        } else {
            document.getElementById('share-fallback').classList.remove('hidden');
            showToast('Native file sharing is not supported on this device/browser.', true);
        }
    };
});
