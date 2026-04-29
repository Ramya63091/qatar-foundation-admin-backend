# Qatar Foundation — Admin Portal Backend

**Tech Stack:** Python · Flask · SQLite · Flask-SQLAlchemy

---

## Project Structure

```
qatar_foundation/
├── app.py                  # Flask application & all API routes
├── database.py             # SQLAlchemy models (Admin, Opportunity, PasswordResetToken)
├── init_db.py              # One-time database initialiser
├── requirements.txt        # Python dependencies
├── templates/
│   └── admin.html          # Unmodified frontend HTML (served by Flask)
└── static/
    ├── admin.css           # Unmodified frontend CSS
    └── admin.js            # Updated JS — all forms now call the Flask API
```

---

## Setup & Run

### 1. Create a virtual environment (recommended)
```bash
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
```

### 2. Install dependencies
```bash
pip install -r requirements.txt
```

### 3. Initialise the database
```bash
python init_db.py
# Creates qatar_foundation.db (SQLite file) with all tables
```

### 4. Start the server
```bash
python app.py
# Server runs on http://localhost:5000
```

Open **http://localhost:5000** in your browser — the Admin Portal will load.

---

## API Reference

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Register a new admin (US-1.1) |
| POST | `/api/auth/login` | Login with email + password (US-1.2) |
| POST | `/api/auth/logout` | End current session |
| GET  | `/api/auth/me` | Check current session |
| POST | `/api/auth/forgot-password` | Request password reset link (US-1.3) |
| POST | `/api/auth/reset-password` | Set new password using token |

**Signup body:**
```json
{
  "full_name": "Jane Smith",
  "email": "jane@qf.org.qa",
  "password": "SecurePass1!",
  "confirm_password": "SecurePass1!"
}
```

**Login body:**
```json
{
  "email": "jane@qf.org.qa",
  "password": "SecurePass1!",
  "remember_me": true
}
```

### Opportunities

All opportunity endpoints require an active login session.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/opportunities` | Get all opportunities for the logged-in admin (US-2.1) |
| POST   | `/api/opportunities` | Create a new opportunity (US-2.2) |
| GET    | `/api/opportunities/<id>` | Get a single opportunity's details (US-2.4) |
| PUT    | `/api/opportunities/<id>` | Edit an opportunity (US-2.5) |
| DELETE | `/api/opportunities/<id>` | Delete an opportunity (US-2.6) |

**Create / Edit body:**
```json
{
  "name": "Full Stack Web Development",
  "duration": "6 Months",
  "start_date": "2026-03-01",
  "description": "Comprehensive full-stack program...",
  "skills": "HTML, CSS, JavaScript, React, Node.js",
  "category": "technology",
  "future_opportunities": "Roles such as Full Stack Developer...",
  "max_applicants": 50
}
```

---

## Security Notes

- Passwords are stored as **salted SHA-256 hashes** (never plain text).
- Login errors always return the same generic message — the specific field is never revealed.
- Password reset links expire after **1 hour** and are single-use.
- No actual emails are sent — reset links are logged to the console (as per spec).
- Opportunity access is **scoped to the authenticated admin** — cross-admin access is blocked at the database query level.
- Sessions use Flask's secure, server-side cookie mechanism.
- `Remember Me` extends the session lifetime to **30 days**; without it the session ends when the browser closes.

---

## User Stories Implemented

| ID | Title | Status |
|----|-------|--------|
| US-1.1 | Admin Sign Up | ✅ |
| US-1.2 | Admin Login | ✅ |
| US-1.3 | Forgot Password | ✅ |
| US-2.1 | View All Opportunities | ✅ |
| US-2.2 | Add a New Opportunity | ✅ |
| US-2.3 | Opportunities Persist After Login | ✅ |
| US-2.4 | View Opportunity Details | ✅ |
| US-2.5 | Edit an Opportunity | ✅ |
| US-2.6 | Delete an Opportunity | ✅ |
