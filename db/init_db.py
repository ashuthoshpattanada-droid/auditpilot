"""Initialize the AuditPilot AI SQLite database schema."""

from pathlib import Path
import sqlite3

DB_PATH = Path(__file__).resolve().parent / "auditpilot.db"


def init_db(db_path: Path = DB_PATH) -> None:
    """Create the ledger, vendor_memory, and audit_log tables if missing."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS ledger (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                po_id TEXT,
                invoice_id TEXT,
                payment_id TEXT,
                vendor_id TEXT,
                vendor_name TEXT,
                expected_amount REAL,
                billed_amount REAL,
                paid_amount REAL,
                status TEXT,
                version INTEGER NOT NULL DEFAULT 1,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS vendor_memory (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                raw_vendor_name TEXT NOT NULL,
                canonical_vendor_id TEXT NOT NULL,
                canonical_vendor_name TEXT NOT NULL,
                approved_by TEXT,
                approved_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS audit_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                action_id TEXT NOT NULL,
                record_id TEXT,
                action_type TEXT NOT NULL,
                old_value TEXT,
                new_value TEXT,
                evidence_id TEXT,
                decision TEXT,
                decided_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.commit()


if __name__ == "__main__":
    init_db()
    print(f"Initialized database at {DB_PATH}")
