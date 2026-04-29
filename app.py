"""
Qatar Foundation Admin Portal — Flask Backend
Tech Stack: Python 3 + Flask (stdlib sqlite3, no extra deps beyond Flask)
"""

import os, uuid, hashlib, secrets, sqlite3, logging
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, request, jsonify, session, render_template

from database import get_connection, init_db, row_to_dict, opportunity_to_dict

logging.basicConfig(level=logging.INFO)
app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', secrets.token_hex(32))
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'

# ── Helpers ───────────────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    salt   = secrets.token_hex(16)
    hashed = hashlib.sha256((salt + password).encode()).hexdigest()
    return f"{salt}:{hashed}"

def verify_password(password: str, stored: str) -> bool:
    try:
        salt, hashed = stored.split(":", 1)
        return hashlib.sha256((salt + password).encode()).hexdigest() == hashed
    except Exception:
        return False

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'admin_id' not in session:
            return jsonify({'success': False, 'message': 'Unauthorised. Please log in.'}), 401
        return f(*args, **kwargs)
    return decorated

def now_iso():
    return datetime.utcnow().isoformat()

def future_iso(hours=1):
    return (datetime.utcnow() + timedelta(hours=hours)).isoformat()

def future_iso_days(days=30):
    return (datetime.utcnow() + timedelta(days=days)).isoformat()

# ── Page ─────────────────────────────────────────────────────────────────────

@app.route('/')
def index():
    return render_template('admin.html')

# ── US-1.1  Sign Up ──────────────────────────────────────────────────────────

@app.route('/api/auth/signup', methods=['POST'])
def signup():
    data             = request.get_json(silent=True) or {}
    full_name        = (data.get('full_name')        or '').strip()
    email            = (data.get('email')             or '').strip().lower()
    password         = (data.get('password')          or '').strip()
    confirm_password = (data.get('confirm_password')  or '').strip()

    if not full_name:
        return jsonify({'success': False, 'message': 'Full name is required.'}), 400
    if not email or '@' not in email or '.' not in email.split('@')[-1]:
        return jsonify({'success': False, 'message': 'A valid email address is required.'}), 400
    if len(password) < 8:
        return jsonify({'success': False, 'message': 'Password must be at least 8 characters.'}), 400
    if password != confirm_password:
        return jsonify({'success': False, 'message': 'Passwords do not match.'}), 400

    with get_connection() as conn:
        existing = conn.execute('SELECT id FROM admins WHERE email=?', (email,)).fetchone()
        if existing:
            return jsonify({'success': False, 'message': 'An account with this email already exists.'}), 409

        conn.execute(
            'INSERT INTO admins(id,full_name,email,password_hash,created_at) VALUES(?,?,?,?,?)',
            (str(uuid.uuid4()), full_name, email, hash_password(password), now_iso())
        )

    return jsonify({'success': True, 'message': 'Account created successfully. Please log in.'}), 201

# ── US-1.2  Login ────────────────────────────────────────────────────────────

@app.route('/api/auth/login', methods=['POST'])
def login():
    data        = request.get_json(silent=True) or {}
    email       = (data.get('email')    or '').strip().lower()
    password    = (data.get('password') or '').strip()
    remember_me = bool(data.get('remember_me', False))

    if not email or not password:
        return jsonify({'success': False, 'message': 'Invalid email or password.'}), 401

    with get_connection() as conn:
        row = conn.execute('SELECT * FROM admins WHERE email=?', (email,)).fetchone()

    if not row or not verify_password(password, row['password_hash']):
        return jsonify({'success': False, 'message': 'Invalid email or password.'}), 401

    session['admin_id']    = row['id']
    session['admin_email'] = row['email']
    if remember_me:
        app.permanent_session_lifetime = timedelta(days=30)
        session.permanent = True
    else:
        session.permanent = False

    return jsonify({
        'success': True,
        'message': 'Login successful.',
        'admin':   {'id': row['id'], 'full_name': row['full_name'], 'email': row['email']}
    })

# ── Logout ───────────────────────────────────────────────────────────────────

@app.route('/api/auth/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True, 'message': 'Logged out.'})

# ── US-1.3  Forgot Password ──────────────────────────────────────────────────

@app.route('/api/auth/forgot-password', methods=['POST'])
def forgot_password():
    data  = request.get_json(silent=True) or {}
    email = (data.get('email') or '').strip().lower()

    if not email or '@' not in email:
        return jsonify({'success': False, 'message': 'A valid email is required.'}), 400

    SUCCESS = 'If that email is registered, a reset link has been sent.'

    with get_connection() as conn:
        row = conn.execute('SELECT id FROM admins WHERE email=?', (email,)).fetchone()
        if row:
            # Invalidate previous tokens
            conn.execute(
                'UPDATE password_reset_tokens SET used=1 WHERE admin_id=? AND used=0',
                (row['id'],)
            )
            token = secrets.token_urlsafe(32)
            conn.execute(
                'INSERT INTO password_reset_tokens(id,admin_id,token,expires_at,used,created_at) VALUES(?,?,?,?,0,?)',
                (str(uuid.uuid4()), row['id'], token, future_iso(hours=1), now_iso())
            )
            reset_link = f"http://localhost:5000/api/auth/reset-password?token={token}"
            app.logger.info(f"[PASSWORD RESET] Link for {email}: {reset_link}")

    return jsonify({'success': True, 'message': SUCCESS})

@app.route('/api/auth/reset-password', methods=['POST'])
def reset_password():
    data         = request.get_json(silent=True) or {}
    token        = (data.get('token')    or '').strip()
    new_password = (data.get('password') or '').strip()

    if not token or len(new_password) < 8:
        return jsonify({'success': False, 'message': 'Valid token and new password (≥8 chars) are required.'}), 400

    with get_connection() as conn:
        rec = conn.execute(
            'SELECT * FROM password_reset_tokens WHERE token=? AND used=0', (token,)
        ).fetchone()
        if not rec:
            return jsonify({'success': False, 'message': 'Invalid or already-used reset link.'}), 400
        if datetime.utcnow().isoformat() > rec['expires_at']:
            return jsonify({'success': False, 'message': 'This reset link has expired. Please request a new one.'}), 400

        conn.execute('UPDATE admins SET password_hash=? WHERE id=?', (hash_password(new_password), rec['admin_id']))
        conn.execute('UPDATE password_reset_tokens SET used=1 WHERE id=?', (rec['id'],))

    return jsonify({'success': True, 'message': 'Password updated. You can now log in.'})

# ── Session check ────────────────────────────────────────────────────────────

@app.route('/api/auth/me', methods=['GET'])
def me():
    if 'admin_id' not in session:
        return jsonify({'authenticated': False})
    with get_connection() as conn:
        row = conn.execute('SELECT id,full_name,email FROM admins WHERE id=?', (session['admin_id'],)).fetchone()
    if not row:
        session.clear()
        return jsonify({'authenticated': False})
    return jsonify({'authenticated': True, 'admin': row_to_dict(row)})

# ── US-2.1  View All Opportunities ──────────────────────────────────────────

@app.route('/api/opportunities', methods=['GET'])
@login_required
def get_opportunities():
    with get_connection() as conn:
        rows = conn.execute(
            'SELECT * FROM opportunities WHERE admin_id=? ORDER BY created_at DESC',
            (session['admin_id'],)
        ).fetchall()
    return jsonify({'success': True, 'opportunities': [opportunity_to_dict(r) for r in rows]})

# ── US-2.2  Create Opportunity ───────────────────────────────────────────────

@app.route('/api/opportunities', methods=['POST'])
@login_required
def create_opportunity():
    data = request.get_json(silent=True) or {}

    name       = (data.get('name')               or '').strip()
    duration   = (data.get('duration')           or '').strip()
    start_date = (data.get('start_date')         or '').strip()
    desc       = (data.get('description')        or '').strip()
    skills     = (data.get('skills')             or '').strip()
    category   = (data.get('category')           or '').strip()
    future     = (data.get('future_opportunities') or '').strip()
    max_app    = data.get('max_applicants')

    errors = [f for f, v in [
        ('Opportunity Name', name), ('Duration', duration), ('Start Date', start_date),
        ('Description', desc), ('Skills', skills), ('Category', category), ('Future Opportunities', future)
    ] if not v]
    if errors:
        return jsonify({'success': False, 'message': f'{", ".join(errors)} is required.'}), 400

    if max_app is not None and str(max_app).strip():
        try:
            max_app = int(max_app)
        except (ValueError, TypeError):
            return jsonify({'success': False, 'message': 'Maximum Applicants must be a number.'}), 400
    else:
        max_app = None

    opp_id = str(uuid.uuid4())
    ts     = now_iso()

    with get_connection() as conn:
        conn.execute("""
            INSERT INTO opportunities
              (id,admin_id,name,duration,start_date,description,skills,category,future_opportunities,max_applicants,created_at,updated_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
        """, (opp_id, session['admin_id'], name, duration, start_date, desc, skills, category, future, max_app, ts, ts))
        row = conn.execute('SELECT * FROM opportunities WHERE id=?', (opp_id,)).fetchone()

    return jsonify({'success': True, 'message': 'Opportunity created.', 'opportunity': opportunity_to_dict(row)}), 201

# ── US-2.4  Get Single Opportunity ──────────────────────────────────────────

@app.route('/api/opportunities/<string:opp_id>', methods=['GET'])
@login_required
def get_opportunity(opp_id):
    with get_connection() as conn:
        row = conn.execute(
            'SELECT * FROM opportunities WHERE id=? AND admin_id=?', (opp_id, session['admin_id'])
        ).fetchone()
    if not row:
        return jsonify({'success': False, 'message': 'Opportunity not found.'}), 404
    return jsonify({'success': True, 'opportunity': opportunity_to_dict(row)})

# ── US-2.5  Edit Opportunity ─────────────────────────────────────────────────

@app.route('/api/opportunities/<string:opp_id>', methods=['PUT'])
@login_required
def update_opportunity(opp_id):
    with get_connection() as conn:
        existing = conn.execute(
            'SELECT id FROM opportunities WHERE id=? AND admin_id=?', (opp_id, session['admin_id'])
        ).fetchone()
    if not existing:
        return jsonify({'success': False, 'message': 'Opportunity not found.'}), 404

    data = request.get_json(silent=True) or {}
    name       = (data.get('name')               or '').strip()
    duration   = (data.get('duration')           or '').strip()
    start_date = (data.get('start_date')         or '').strip()
    desc       = (data.get('description')        or '').strip()
    skills     = (data.get('skills')             or '').strip()
    category   = (data.get('category')           or '').strip()
    future     = (data.get('future_opportunities') or '').strip()
    max_app    = data.get('max_applicants')

    errors = [f for f, v in [
        ('Opportunity Name', name), ('Duration', duration), ('Start Date', start_date),
        ('Description', desc), ('Skills', skills), ('Category', category), ('Future Opportunities', future)
    ] if not v]
    if errors:
        return jsonify({'success': False, 'message': f'{", ".join(errors)} is required.'}), 400

    if max_app is not None and str(max_app).strip():
        try:
            max_app = int(max_app)
        except (ValueError, TypeError):
            return jsonify({'success': False, 'message': 'Maximum Applicants must be a number.'}), 400
    else:
        max_app = None

    with get_connection() as conn:
        conn.execute("""
            UPDATE opportunities SET
              name=?, duration=?, start_date=?, description=?, skills=?,
              category=?, future_opportunities=?, max_applicants=?, updated_at=?
            WHERE id=? AND admin_id=?
        """, (name, duration, start_date, desc, skills, category, future, max_app, now_iso(), opp_id, session['admin_id']))
        row = conn.execute('SELECT * FROM opportunities WHERE id=?', (opp_id,)).fetchone()

    return jsonify({'success': True, 'message': 'Opportunity updated.', 'opportunity': opportunity_to_dict(row)})

# ── US-2.6  Delete Opportunity ───────────────────────────────────────────────

@app.route('/api/opportunities/<string:opp_id>', methods=['DELETE'])
@login_required
def delete_opportunity(opp_id):
    with get_connection() as conn:
        existing = conn.execute(
            'SELECT id FROM opportunities WHERE id=? AND admin_id=?', (opp_id, session['admin_id'])
        ).fetchone()
        if not existing:
            return jsonify({'success': False, 'message': 'Opportunity not found or access denied.'}), 404
        conn.execute('DELETE FROM opportunities WHERE id=? AND admin_id=?', (opp_id, session['admin_id']))

    return jsonify({'success': True, 'message': 'Opportunity deleted.'})

# ── Start ─────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    init_db()
    app.run(debug=True, host='0.0.0.0', port=5001)
