"""
Run this once (or any time) to initialise / migrate the SQLite database.
Usage:  python init_db.py
"""
from database import init_db
init_db()
print("Database ready.")
