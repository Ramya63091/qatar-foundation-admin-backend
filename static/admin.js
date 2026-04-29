/* ============================================================
   Qatar Foundation Admin Portal — Frontend JavaScript
   All auth + opportunity actions call the Flask backend API.
   The original UI logic (captcha, nav, theme, etc.) is kept
   exactly as-is; only the form submit handlers are updated.
   ============================================================ */

// ─── CAPTCHA ───────────────────────────────────────────────
const captchas = { login:'', signup:'', forgot:'' };
function generateCaptcha(type) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    captchas[type] = code;
    document.getElementById(type + 'CaptchaText').textContent = code;
}
generateCaptcha('login');
generateCaptcha('signup');
generateCaptcha('forgot');

// ─── PAGE NAVIGATION ───────────────────────────────────────
function showPage(pageId) {
    document.querySelectorAll('.form-page').forEach(p => p.classList.remove('active'));
    setTimeout(() => document.getElementById(pageId).classList.add('active'), 50);
    document.querySelectorAll('.error-msg').forEach(e => e.classList.remove('show'));
    document.querySelectorAll('input').forEach(i => i.classList.remove('error'));
}

function togglePass(inputId, btn) {
    const input = document.getElementById(inputId);
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    btn.innerHTML = isPass
        ? '<svg viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
}

// ─── HELPERS ───────────────────────────────────────────────
function showError(id, msg) {
    const el = document.getElementById(id);
    if (msg) el.querySelector('span').textContent = msg;
    el.classList.add('show');
}
function clearAllErrors(formId) {
    document.querySelectorAll('#' + formId + ' .error-msg').forEach(e => e.classList.remove('show'));
    document.querySelectorAll('#' + formId + ' input').forEach(i => i.classList.remove('error'));
}
function shakeForm(formId) {
    const form = document.getElementById(formId);
    form.classList.add('shake');
    setTimeout(() => form.classList.remove('shake'), 400);
}
function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function showToast(msg, isError = false) {
    const toast = document.getElementById('toast');
    document.getElementById('toastMsg').textContent = msg;
    toast.style.background = isError ? 'var(--qf-danger, #e53e3e)' : '';
    toast.classList.add('show');
    setTimeout(() => { toast.classList.remove('show'); toast.style.background = ''; }, 3000);
}

function checkStrength(val) {
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    const labels = ['','Weak','Medium','Strong','Very Strong'];
    const classes = ['','weak','medium','strong','very-strong'];
    for (let i = 1; i <= 4; i++) {
        const bar = document.getElementById('str' + i);
        bar.className = 'strength-bar';
        if (i <= score) bar.classList.add(classes[score]);
    }
    document.getElementById('strengthLabel').textContent = val.length > 0 ? labels[score] : '';
}

// ─── API HELPER ────────────────────────────────────────────
async function apiCall(method, url, body = null) {
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    const json = await res.json();
    return { ok: res.ok, status: res.status, data: json };
}

// ─── DASHBOARD ─────────────────────────────────────────────
function showDashboard(email, fullName) {
    document.getElementById('authWrapper').style.display = 'none';
    document.getElementById('dashboardWrapper').classList.add('active');
    document.body.style.alignItems = 'stretch';

    const displayName = fullName || email.split('@')[0];
    const cap = displayName.charAt(0).toUpperCase() + displayName.slice(1);
    document.getElementById('dashName').textContent = cap;
    document.getElementById('dashAvatar').textContent = cap.substring(0, 2).toUpperCase();

    if (window.innerWidth <= 768) {
        document.getElementById('menuToggle').style.display = 'flex';
    }

    // Load opportunities when dashboard opens
    loadOpportunities();
}

async function handleLogout() {
    await apiCall('POST', '/api/auth/logout');
    document.getElementById('dashboardWrapper').classList.remove('active');
    document.getElementById('authWrapper').style.display = 'flex';
    document.body.style.alignItems = '';
    showToast('Signed out successfully');
    showPage('loginPage');
    opportunityState.opportunities = [];
}

// ─── CHECK SESSION ON PAGE LOAD ────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
    const { ok, data } = await apiCall('GET', '/api/auth/me');
    if (ok && data.authenticated) {
        showDashboard(data.admin.email, data.admin.full_name);
    }
});

// ─── NAV ITEMS ─────────────────────────────────────────────
document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.addEventListener('click', function() {
        const page = this.getAttribute('data-page');
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        this.classList.add('active');
        document.querySelectorAll('.dash-section').forEach(s => s.classList.remove('active'));

        const sectionMap = {
            dashboard:    ['dashboardSection',    'Dashboard'],
            learner:      ['learnerSection',       'Learner Management'],
            verifier:     ['verifierSection',      'Verifier Management'],
            collaborator: ['collaboratorSection',  'Collaborator Management'],
            opportunity:  ['opportunitySection',   'Opportunity Management'],
            reports:      ['reportsSection',       'Reports and Analytics'],
        };
        const [sectionId, title] = sectionMap[page] || [];
        if (sectionId) {
            document.getElementById(sectionId).classList.add('active');
            document.getElementById('pageTitle').textContent = title;
        }
        if (page === 'opportunity') loadOpportunities();
    });
});

// ─── TABS / CHART ───────────────────────────────────────────
function changeChartPeriod(period) {
    document.querySelectorAll('.tabs .tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.textContent.toLowerCase() === period) btn.classList.add('active');
    });
    const chartData = {
        daily:     'M0,120 Q50,110 100,90 T200,70 T300,50 T400,40',
        weekly:    'M0,110 Q50,95 100,85 T200,65 T300,45 T400,35',
        monthly:   'M0,100 Q50,85 100,75 T200,55 T300,40 T400,30',
        quarterly: 'M0,90 Q50,75 100,65 T200,50 T300,35 T400,25',
        yearly:    'M0,80 Q50,65 100,55 T200,40 T300,30 T400,20'
    };
    const path = chartData[period];
    document.getElementById('linePath').setAttribute('d', path);
    document.getElementById('lineArea').setAttribute('d', path + ' L400,150 L0,150 Z');
}

// ─── NOTIFICATIONS ─────────────────────────────────────────
function toggleNotifications() {
    document.getElementById('notificationDropdown').classList.toggle('active');
}
function markAllRead() {
    document.querySelectorAll('.notif-item.unread').forEach(item => item.classList.remove('unread'));
    showToast('All notifications marked as read');
}
document.addEventListener('click', function(e) {
    const dropdown = document.getElementById('notificationDropdown');
    const btn = document.getElementById('notifBtn');
    if (!dropdown.contains(e.target) && !btn.contains(e.target)) {
        dropdown.classList.remove('active');
    }
});

// ─── THEME ─────────────────────────────────────────────────
function toggleTheme() {
    const html = document.documentElement;
    const newTheme = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);
    const icon = document.getElementById('themeIcon');
    if (newTheme === 'dark') {
        icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    } else {
        icon.innerHTML = '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>';
    }
}

// ─── SEARCH ────────────────────────────────────────────────
function openSearch() { document.getElementById('searchContainer').classList.add('active'); document.getElementById('searchInput').focus(); }
function closeSearch() { document.getElementById('searchContainer').classList.remove('active'); }

// ─── LOGIN FORM ────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    clearAllErrors('loginForm');
    let valid = true;

    const email       = document.getElementById('loginEmail').value.trim();
    const password    = document.getElementById('loginPassword').value.trim();
    const captchaInput = document.getElementById('loginCaptchaInput').value.trim();
    const rememberMe  = document.querySelector('#loginForm input[type="checkbox"]').checked;

    if (!email || !isValidEmail(email)) {
        showError('loginEmailErr', 'Please enter a valid email address');
        document.getElementById('loginEmail').classList.add('error');
        valid = false;
    }
    if (!password) {
        showError('loginPasswordErr', 'Please enter your password');
        document.getElementById('loginPassword').classList.add('error');
        valid = false;
    }
    if (!captchaInput) {
        showError('loginCaptchaErr', 'Please enter the captcha code');
        valid = false;
    } else if (captchaInput !== captchas.login) {
        showError('loginCaptchaErr', 'Captcha does not match. Please try again.');
        valid = false;
        generateCaptcha('login');
    }
    if (!valid) { shakeForm('loginForm'); return; }

    const btn = this.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Signing in…';

    try {
        const { ok, data } = await apiCall('POST', '/api/auth/login', {
            email, password, remember_me: rememberMe
        });

        if (ok && data.success) {
            showToast('Login successful! Redirecting…');
            setTimeout(() => showDashboard(data.admin.email, data.admin.full_name), 1200);
        } else {
            showError('loginEmailErr', data.message || 'Invalid email or password.');
            shakeForm('loginForm');
            generateCaptcha('login');
            document.getElementById('loginCaptchaInput').value = '';
        }
    } catch (err) {
        showToast('Network error. Please try again.', true);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Sign In';
    }
});

// ─── SIGNUP FORM ───────────────────────────────────────────
document.getElementById('signupForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    clearAllErrors('signupForm');
    let valid = true;

    const name            = document.getElementById('signupName').value.trim();
    const email           = document.getElementById('signupEmail').value.trim();
    const password        = document.getElementById('signupPassword').value.trim();
    const confirmPassword = document.getElementById('signupConfirmPassword').value.trim();
    const captchaInput    = document.getElementById('signupCaptchaInput').value.trim();

    if (!name) {
        showError('signupNameErr', 'Please enter your full name');
        document.getElementById('signupName').classList.add('error');
        valid = false;
    }
    if (!email || !isValidEmail(email)) {
        showError('signupEmailErr', 'Please enter a valid email address');
        document.getElementById('signupEmail').classList.add('error');
        valid = false;
    }
    if (!password || password.length < 8) {
        showError('signupPasswordErr', 'Password must be at least 8 characters');
        document.getElementById('signupPassword').classList.add('error');
        valid = false;
    }
    if (!confirmPassword || password !== confirmPassword) {
        showError('signupConfirmPasswordErr', 'Passwords do not match');
        document.getElementById('signupConfirmPassword').classList.add('error');
        valid = false;
    }
    if (!captchaInput) {
        showError('signupCaptchaErr', 'Please enter the captcha code');
        valid = false;
    } else if (captchaInput !== captchas.signup) {
        showError('signupCaptchaErr', 'Captcha does not match.');
        valid = false;
        generateCaptcha('signup');
    }
    if (!valid) { shakeForm('signupForm'); return; }

    const btn = this.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Creating account…';

    try {
        const { ok, data } = await apiCall('POST', '/api/auth/signup', {
            full_name: name, email, password, confirm_password: confirmPassword
        });

        if (ok && data.success) {
            showToast('Account created successfully!');
            generateCaptcha('signup');
            this.reset();
            checkStrength('');
            setTimeout(() => showPage('loginPage'), 1500);
        } else {
            showError('signupEmailErr', data.message || 'Signup failed.');
            shakeForm('signupForm');
            generateCaptcha('signup');
        }
    } catch (err) {
        showToast('Network error. Please try again.', true);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Create Account';
    }
});

// ─── FORGOT PASSWORD FORM ──────────────────────────────────
document.getElementById('forgotForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    clearAllErrors('forgotForm');
    let valid = true;

    const email        = document.getElementById('forgotEmail').value.trim();
    const captchaInput = document.getElementById('forgotCaptchaInput').value.trim();

    if (!email || !isValidEmail(email)) {
        showError('forgotEmailErr', 'Please enter a valid email address');
        document.getElementById('forgotEmail').classList.add('error');
        valid = false;
    }
    if (!captchaInput) {
        showError('forgotCaptchaErr', 'Please enter the captcha code');
        valid = false;
    } else if (captchaInput !== captchas.forgot) {
        showError('forgotCaptchaErr', 'Captcha does not match.');
        valid = false;
        generateCaptcha('forgot');
    }
    if (!valid) { shakeForm('forgotForm'); return; }

    const btn = this.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending…';

    try {
        await apiCall('POST', '/api/auth/forgot-password', { email });
        showToast('If that email is registered, a reset link has been sent.');
        generateCaptcha('forgot');
        this.reset();
    } catch (err) {
        showToast('Network error. Please try again.', true);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Send Reset Link';
    }
});

// ─── CLEAR ERRORS ON INPUT ─────────────────────────────────
document.querySelectorAll('input').forEach(input => {
    input.addEventListener('input', function() {
        this.classList.remove('error');
        const err = this.closest('.form-group')?.querySelector('.error-msg');
        if (err) err.classList.remove('show');
    });
});

// ─── RESPONSIVE SIDEBAR ────────────────────────────────────
window.addEventListener('resize', () => {
    const toggle = document.getElementById('menuToggle');
    if (toggle) toggle.style.display = window.innerWidth <= 768 ? 'flex' : 'none';
});

// ══════════════════════════════════════════════════════════
//  OPPORTUNITY MANAGEMENT  (US-2.x)
// ══════════════════════════════════════════════════════════

const opportunityState = {
    opportunities: [],
    editingId: null,
};

// ─── Load & Render ─────────────────────────────────────────
async function loadOpportunities() {
    const grid = document.querySelector('.opportunities-grid');
    if (!grid) return;

    grid.innerHTML = '<p style="color:var(--qf-text-light);padding:24px;">Loading…</p>';

    try {
        const { ok, data } = await apiCall('GET', '/api/opportunities');
        if (!ok) { grid.innerHTML = '<p style="color:var(--qf-text-light);padding:24px;">Failed to load opportunities.</p>'; return; }

        opportunityState.opportunities = data.opportunities || [];
        renderOpportunities();
    } catch (err) {
        grid.innerHTML = '<p style="color:var(--qf-text-light);padding:24px;">Network error. Please refresh.</p>';
    }
}

function renderOpportunities() {
    const grid = document.querySelector('.opportunities-grid');
    if (!grid) return;

    const opps = opportunityState.opportunities;

    if (opps.length === 0) {
        grid.innerHTML = `
            <div style="grid-column:1/-1;text-align:center;padding:60px 24px;color:var(--qf-text-light);">
                <svg viewBox="0 0 24 24" style="width:48px;height:48px;opacity:.3;margin-bottom:16px;display:block;margin-left:auto;margin-right:auto;">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
                <p style="font-size:16px;font-weight:600;margin-bottom:8px;">No opportunities yet</p>
                <p style="font-size:13px;">Click "Add New Opportunity" to create your first one.</p>
            </div>`;
        return;
    }

    grid.innerHTML = opps.map(opp => buildOpportunityCard(opp)).join('');
}

function buildOpportunityCard(opp) {
    const skillsHTML = opp.skills_list.map(s => `<span class="skill-tag">${escHtml(s)}</span>`).join('');
    const maxApplicants = opp.max_applicants ? `<span class="applicants-count">${opp.max_applicants} max applicants</span>` : '<span class="applicants-count">Open</span>';
    const startDateFormatted = formatDate(opp.start_date);

    return `
    <div class="opportunity-card" id="opp-card-${opp.id}">
        <div class="opportunity-card-header">
            <h5>${escHtml(opp.name)}</h5>
            <div class="opportunity-meta">
                <span>
                    <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    ${escHtml(opp.duration)}
                </span>
                <span>
                    <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    ${escHtml(startDateFormatted)}
                </span>
            </div>
        </div>
        <p class="opportunity-description">${escHtml(opp.description)}</p>
        <div class="opportunity-skills">
            <div class="opportunity-skills-label">Skills You'll Gain</div>
            <div class="skills-tags">${skillsHTML}</div>
        </div>
        <div class="opportunity-footer">
            ${maxApplicants}
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="view-course-btn" style="width:auto;padding:8px 14px;"
                    onclick="openOpportunityDetails('${opp.id}')">View Details</button>
                <button class="view-course-btn" style="width:auto;padding:8px 14px;background:var(--qf-primary);color:#fff;"
                    onclick="openEditOpportunity('${opp.id}')">Edit</button>
                <button class="view-course-btn" style="width:auto;padding:8px 14px;background:#e53e3e;color:#fff;border-color:#e53e3e;"
                    onclick="confirmDeleteOpportunity('${opp.id}', '${escHtml(opp.name)}')">Delete</button>
            </div>
        </div>
    </div>`;
}

// ─── Add / Edit Modal ──────────────────────────────────────
function openOpportunityModal() {
    opportunityState.editingId = null;
    document.querySelector('#opportunityModal .modal-header h3').textContent = 'Add New Opportunity';
    document.getElementById('opportunityForm').reset();
    document.getElementById('opportunityModal').classList.add('active');
}

function openEditOpportunity(id) {
    const opp = opportunityState.opportunities.find(o => o.id === id);
    if (!opp) return;

    opportunityState.editingId = id;
    document.querySelector('#opportunityModal .modal-header h3').textContent = 'Edit Opportunity';

    document.getElementById('oppName').value           = opp.name;
    document.getElementById('oppDuration').value       = opp.duration;
    document.getElementById('oppStartDate').value      = opp.start_date;
    document.getElementById('oppDescription').value    = opp.description;
    document.getElementById('oppSkills').value         = opp.skills;
    document.getElementById('oppCategory').value       = opp.category;
    document.getElementById('oppFuture').value         = opp.future_opportunities;
    document.getElementById('oppMaxApplicants').value  = opp.max_applicants || '';

    document.getElementById('opportunityModal').classList.add('active');
}

function closeOpportunityModal() {
    document.getElementById('opportunityModal').classList.remove('active');
    document.getElementById('opportunityForm').reset();
    opportunityState.editingId = null;
}

// ─── Opportunity Form Submit ────────────────────────────────
document.getElementById('opportunityForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const payload = {
        name:                 document.getElementById('oppName').value.trim(),
        duration:             document.getElementById('oppDuration').value.trim(),
        start_date:           document.getElementById('oppStartDate').value.trim(),
        description:          document.getElementById('oppDescription').value.trim(),
        skills:               document.getElementById('oppSkills').value.trim(),
        category:             document.getElementById('oppCategory').value.trim(),
        future_opportunities: document.getElementById('oppFuture').value.trim(),
        max_applicants:       document.getElementById('oppMaxApplicants').value.trim() || null,
    };

    // Client-side required field check
    const requiredFields = ['name','duration','start_date','description','skills','category','future_opportunities'];
    for (const f of requiredFields) {
        if (!payload[f]) {
            showToast('Please fill in all required fields.', true);
            return;
        }
    }

    const btn = this.querySelector('button[type="submit"]');
    btn.disabled = true;
    const isEdit = !!opportunityState.editingId;
    btn.textContent = isEdit ? 'Saving…' : 'Creating…';

    try {
        const method = isEdit ? 'PUT' : 'POST';
        const url    = isEdit ? `/api/opportunities/${opportunityState.editingId}` : '/api/opportunities';
        const { ok, data } = await apiCall(method, url, payload);

        if (ok && data.success) {
            showToast(data.message);
            closeOpportunityModal();

            if (isEdit) {
                // Update in-place
                const idx = opportunityState.opportunities.findIndex(o => o.id === opportunityState.editingId);
                if (idx !== -1) opportunityState.opportunities[idx] = data.opportunity;
            } else {
                opportunityState.opportunities.unshift(data.opportunity);
            }
            renderOpportunities();
        } else {
            showToast(data.message || 'Something went wrong.', true);
        }
    } catch (err) {
        showToast('Network error. Please try again.', true);
    } finally {
        btn.disabled = false;
        btn.textContent = isEdit ? 'Save Changes' : 'Create Opportunity';
    }
});

// ─── View Details Modal ────────────────────────────────────
function openOpportunityDetails(id) {
    const opp = opportunityState.opportunities.find(o => o.id === id);
    if (!opp) return;

    document.getElementById('opportunityDetailTitle').textContent       = opp.name;
    document.getElementById('opportunityDetailDuration').textContent    = opp.duration;
    document.getElementById('opportunityDetailStartDate').textContent   = formatDate(opp.start_date);
    document.getElementById('opportunityDetailApplicants').textContent  = opp.max_applicants || 'Open';
    document.getElementById('opportunityDetailDescription').textContent = opp.description;
    document.getElementById('opportunityDetailFuture').textContent      = opp.future_opportunities;

    // Skills
    const skillsContainer = document.getElementById('opportunityDetailSkills');
    skillsContainer.innerHTML = opp.skills_list.map(s => `<span class="skill-tag">${escHtml(s)}</span>`).join('');

    // Prerequisites / category field (reuse prereqs element)
    const prereqEl = document.getElementById('opportunityDetailPrereqs');
    if (prereqEl) prereqEl.textContent = `Category: ${opp.category}`;

    document.getElementById('opportunityDetailsModal').classList.add('active');
}

function closeOpportunityDetailsModal() {
    document.getElementById('opportunityDetailsModal').classList.remove('active');
}

// ─── Delete with Confirm ───────────────────────────────────
function confirmDeleteOpportunity(id, name) {
    if (!confirm(`Are you sure you want to permanently delete "${name}"? This cannot be undone.`)) return;
    deleteOpportunity(id);
}

async function deleteOpportunity(id) {
    try {
        const { ok, data } = await apiCall('DELETE', `/api/opportunities/${id}`);
        if (ok && data.success) {
            showToast('Opportunity deleted.');
            opportunityState.opportunities = opportunityState.opportunities.filter(o => o.id !== id);
            renderOpportunities();
        } else {
            showToast(data.message || 'Delete failed.', true);
        }
    } catch (err) {
        showToast('Network error. Please try again.', true);
    }
}

// ─── Close modals on backdrop click ───────────────────────
['opportunityModal', 'opportunityDetailsModal'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('click', function(e) {
            if (e.target === this) {
                if (id === 'opportunityModal') closeOpportunityModal();
                else closeOpportunityDetailsModal();
            }
        });
    }
});

// ══════════════════════════════════════════════════════════
//  UNCHANGED ORIGINAL FUNCTIONALITY BELOW
// ══════════════════════════════════════════════════════════

// Course Details Modal
function openCourseDetails(courseName, stats) {
    document.getElementById('modalCourseTitle').textContent  = courseName;
    document.getElementById('modalEnrolled').textContent     = stats.enrolled;
    document.getElementById('modalCompleted').textContent    = stats.completed;
    document.getElementById('modalInProgress').textContent   = stats.inProgress;
    document.getElementById('modalHalfDone').textContent     = stats.halfDone;
    document.getElementById('courseModal').classList.add('active');
}
function closeCourseModal() { document.getElementById('courseModal').classList.remove('active'); }
document.getElementById('courseModal').addEventListener('click', function(e) { if (e.target === this) closeCourseModal(); });

// Quick Add Student
function openQuickAddModal()  { document.getElementById('quickAddModal').classList.add('active'); }
function closeQuickAddModal() { document.getElementById('quickAddModal').classList.remove('active'); }
document.getElementById('quickAddModal').addEventListener('click', function(e) { if (e.target === this) closeQuickAddModal(); });
document.getElementById('quickAddForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showToast('Student added successfully!');
    closeQuickAddModal();
    this.reset();
});

// Bulk Upload Students
function openBulkUploadModal()  { document.getElementById('bulkUploadModal').classList.add('active'); }
function closeBulkUploadModal() { document.getElementById('bulkUploadModal').classList.remove('active'); }
document.getElementById('bulkUploadModal').addEventListener('click', function(e) { if (e.target === this) closeBulkUploadModal(); });
document.getElementById('bulkUploadForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showToast('Students uploaded successfully!');
    closeBulkUploadModal();
    this.reset();
    document.getElementById('fileName').textContent = '';
});
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) document.getElementById('fileName').textContent = '✓ Selected: ' + file.name;
}
function downloadSampleCSV() {
    const csvContent = 'First Name,Last Name,Email\nJohn,Doe,john.doe@qf.edu.qa\nJane,Smith,jane.smith@qf.edu.qa';
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url  = window.URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'sample_students.csv'; a.click();
    window.URL.revokeObjectURL(url);
}

// Collaborator Courses Modal
function openCollaboratorCourses(name, role) {
    document.getElementById('collaboratorName').textContent = name + ' — Submitted Courses';
    document.getElementById('collaboratorRole').textContent = role;
    document.getElementById('collaboratorCoursesModal').classList.add('active');
}
function closeCollaboratorCoursesModal() { document.getElementById('collaboratorCoursesModal').classList.remove('active'); }
document.getElementById('collaboratorCoursesModal').addEventListener('click', function(e) { if (e.target === this) closeCollaboratorCoursesModal(); });
function approveCourse(name) { showToast(`Course "${name}" approved!`); }
function rejectCourse(name)  { showToast(`Course "${name}" rejected.`); }

// Add Verifier Modal
function openAddVerifierModal()  { document.getElementById('addVerifierModal').classList.add('active'); }
function closeAddVerifierModal() { document.getElementById('addVerifierModal').classList.remove('active'); }
document.getElementById('addVerifierModal').addEventListener('click', function(e) { if (e.target === this) closeAddVerifierModal(); });
document.getElementById('addVerifierForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showToast('Verifier added and invitation sent!');
    closeAddVerifierModal();
    this.reset();
});

// Bulk Upload Verifiers
function openBulkUploadVerifierModal()  { document.getElementById('bulkUploadVerifierModal').classList.add('active'); }
function closeBulkUploadVerifierModal() { document.getElementById('bulkUploadVerifierModal').classList.remove('active'); }
document.getElementById('bulkUploadVerifierModal').addEventListener('click', function(e) { if (e.target === this) closeBulkUploadVerifierModal(); });
document.getElementById('bulkUploadVerifierForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showToast('Verifiers uploaded successfully! Email invitations sent.');
    closeBulkUploadVerifierModal();
    this.reset();
    document.getElementById('verifierFileName').textContent = '';
});
function handleVerifierFileSelect(event) {
    const file = event.target.files[0];
    if (file) document.getElementById('verifierFileName').textContent = '✓ Selected: ' + file.name;
}
function downloadSampleVerifierCSV() {
    const csvContent = 'First Name,Last Name,Email,Subject\nDr. John,Doe,john.doe@qf.edu.qa,Mathematics\nProf. Jane,Smith,jane.smith@qf.edu.qa,Physics';
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url  = window.URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'sample_verifiers.csv'; a.click();
    window.URL.revokeObjectURL(url);
}

// Verifier Details Modal
function openVerifierDetails(name, stats) {
    document.getElementById('verifierName').textContent         = name;
    document.getElementById('verifierTotalStudents').textContent = stats.totalStudents;
    document.getElementById('verifierCertified').textContent    = stats.certified;
    document.getElementById('verifierInProgress').textContent   = stats.inProgress;
    const container = document.getElementById('subjectsContainer');
    container.innerHTML = '';
    stats.subjects.forEach(subject => {
        const div = document.createElement('div');
        div.className = 'subject-item';
        div.innerHTML = `<span class="subject-name">${subject.name}</span><span class="subject-students">${subject.students} students</span>`;
        container.appendChild(div);
    });
    document.getElementById('verifierDetailsModal').classList.add('active');
}
function closeVerifierDetailsModal() { document.getElementById('verifierDetailsModal').classList.remove('active'); }
document.getElementById('verifierDetailsModal').addEventListener('click', function(e) { if (e.target === this) closeVerifierDetailsModal(); });

// Student & Verifier Filters
function filterStudents() {
    const statusFilter = document.getElementById('statusFilter').value;
    document.querySelectorAll('#studentsTableBody tr').forEach(row => {
        const rowStatus = row.getAttribute('data-status');
        row.style.display = (statusFilter === 'all' || rowStatus === statusFilter) ? '' : 'none';
    });
}
function filterVerifiers() {
    const statusFilter = document.getElementById('verifierStatusFilter').value;
    document.querySelectorAll('#verifiersTableBody tr').forEach(row => {
        const rowStatus = row.getAttribute('data-status');
        row.style.display = (statusFilter === 'all' || rowStatus === statusFilter) ? '' : 'none';
    });
}

// ─── Utilities ─────────────────────────────────────────────
function escHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
        return dateStr;
    }
}
