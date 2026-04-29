"""
Qatar Foundation Admin Portal — Database Layer (stdlib sqlite3, no extra deps)
"""

import sqlite3, os

DB_PATH = os.path.join(os.path.dirname(__file__), 'qatar_foundation.db')


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    """Create all tables if they don't already exist."""
    with get_connection() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS admins (
                id            TEXT PRIMARY KEY,
                full_name     TEXT NOT NULL,
                email         TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at    TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS opportunities (
                id                   TEXT PRIMARY KEY,
                admin_id             TEXT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
                name                 TEXT NOT NULL,
                duration             TEXT NOT NULL,
                start_date           TEXT NOT NULL,
                description          TEXT NOT NULL,
                skills               TEXT NOT NULL,
                category             TEXT NOT NULL,
                future_opportunities TEXT NOT NULL,
                max_applicants       INTEGER,
                created_at           TEXT NOT NULL,
                updated_at           TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id         TEXT PRIMARY KEY,
                admin_id   TEXT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
                token      TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                used       INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_admins_email  ON admins(email);
            CREATE INDEX IF NOT EXISTS idx_opps_admin_id ON opportunities(admin_id);
            CREATE INDEX IF NOT EXISTS idx_tokens_token  ON password_reset_tokens(token);
        """)


def row_to_dict(row):
    return dict(row) if row else None


def opportunity_to_dict(row):
    d = dict(row)
    d['skills_list'] = [s.strip() for s in d.get('skills', '').split(',') if s.strip()]
    return d
