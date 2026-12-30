"""SQLite Ledger & Vendor Memory MCP Server for AuditPilot AI (MCP Python SDK v2).

Run standalone (port 8001 to avoid colliding with fs_mcp on port 8000):
    python mcp_servers/sqlite_mcp.py
Or via MCP CLI:
    mcp run mcp_servers/sqlite_mcp.py --transport streamable-http
"""

from __future__ import annotations

from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
import sqlite3
from typing import Any
import uuid

from mcp.server import MCPServer

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DB_PATH = (PROJECT_ROOT / "db" / "auditpilot.db").resolve()
DB_TIMEOUT_SECONDS = 5.0
TWO_PLACES = Decimal("0.01")

mcp = MCPServer("AuditPilot-SQLite")


def _connect() -> sqlite3.Connection:
    """Open a SQLite connection to auditpilot.db with a short busy timeout."""
    conn = sqlite3.connect(DB_PATH, timeout=DB_TIMEOUT_SECONDS, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute(f"PRAGMA busy_timeout = {int(DB_TIMEOUT_SECONDS * 1000)}")
    return conn


def _parse_amount(raw: str) -> str:
    """Validate and normalize a finite non-negative Decimal currency string."""
    try:
        dec = Decimal(raw.strip())
    except (InvalidOperation, AttributeError) as exc:
        raise ValueError(f"Invalid decimal amount '{raw}'.") from exc
    if not dec.is_finite() or dec < Decimal("0"):
        raise ValueError(f"Amount must be finite and non-negative, got '{raw}'.")
    return str(dec.quantize(TWO_PLACES, rounding=ROUND_HALF_UP))


@mcp.tool()
def query_ledger(status: str | None = None) -> list[dict[str, Any]]:
    """Read-only lookup of ledger rows (including version), optionally filtered by status."""
    try:
        with _connect() as conn:
            if status is not None and status.strip():
                rows = conn.execute(
                    "SELECT * FROM ledger WHERE status = ? ORDER BY id",
                    (status.strip(),),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM ledger ORDER BY id").fetchall()
            return [dict(row) for row in rows]
    except sqlite3.OperationalError as exc:
        raise RuntimeError(f"Database read failed or timed out: {exc}") from exc


@mcp.tool()
def lookup_vendor_memory(raw_vendor_name: str) -> dict[str, Any] | None:
    """Check vendor_memory for an approved canonical mapping for raw_vendor_name."""
    cleaned = raw_vendor_name.strip()
    if not cleaned:
        return None
    try:
        with _connect() as conn:
            row = conn.execute(
                """
                SELECT id, raw_vendor_name, canonical_vendor_id, canonical_vendor_name,
                       approved_by, approved_at
                FROM vendor_memory
                WHERE TRIM(raw_vendor_name) = ?
                   OR LOWER(TRIM(raw_vendor_name)) = LOWER(?)
                ORDER BY id DESC
                LIMIT 1
                """,
                (cleaned, cleaned),
            ).fetchone()
            return dict(row) if row else None
    except sqlite3.OperationalError as exc:
        raise RuntimeError(f"Database read failed or timed out: {exc}") from exc


@mcp.tool()
def save_vendor_mapping(
    raw_vendor_name: str,
    canonical_vendor_id: str,
    canonical_vendor_name: str,
    approved_by: str,
) -> dict[str, Any]:
    """Store an approved vendor name mapping in vendor_memory for future runs."""
    raw_clean = raw_vendor_name.strip()
    canon_id = canonical_vendor_id.strip()
    canon_name = canonical_vendor_name.strip()
    approver = approved_by.strip()
    if not all([raw_clean, canon_id, canon_name, approver]):
        return {
            "status": "ERROR",
            "error": "raw_vendor_name, canonical_vendor_id, canonical_vendor_name, and approved_by are required.",
        }

    try:
        with _connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            existing = conn.execute(
                "SELECT id FROM vendor_memory WHERE LOWER(TRIM(raw_vendor_name)) = LOWER(?)",
                (raw_clean,),
            ).fetchone()
            if existing:
                conn.execute(
                    """
                    UPDATE vendor_memory
                    SET raw_vendor_name = ?,
                        canonical_vendor_id = ?,
                        canonical_vendor_name = ?,
                        approved_by = ?,
                        approved_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                    """,
                    (raw_clean, canon_id, canon_name, approver, existing["id"]),
                )
                row_id = existing["id"]
            else:
                cur = conn.execute(
                    """
                    INSERT INTO vendor_memory (
                        raw_vendor_name, canonical_vendor_id, canonical_vendor_name, approved_by
                    ) VALUES (?, ?, ?, ?)
                    """,
                    (raw_clean, canon_id, canon_name, approver),
                )
                row_id = cur.lastrowid
            conn.execute("COMMIT")
            return {
                "status": "SAVED",
                "id": row_id,
                "raw_vendor_name": raw_clean,
                "canonical_vendor_id": canon_id,
                "canonical_vendor_name": canon_name,
                "approved_by": approver,
            }
    except sqlite3.OperationalError as exc:
        return {"status": "ERROR", "error": f"Database write failed or timed out: {exc}"}


@mcp.tool()
def propose_ledger_change(
    record_id: int,
    action_type: str,
    old_value: str,
    new_value: str,
    evidence_id: str,
) -> dict[str, Any]:
    """Insert a PENDING change proposal into audit_log without modifying ledger."""
    action_clean = action_type.strip()
    evidence_clean = evidence_id.strip()
    if not action_clean or not evidence_clean:
        return {"status": "ERROR", "error": "action_type and evidence_id are required."}

    action_id = f"ACT-{uuid.uuid4().hex[:12].upper()}"
    try:
        with _connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            ledger_row = conn.execute(
                "SELECT id, version FROM ledger WHERE id = ?",
                (record_id,),
            ).fetchone()
            if ledger_row is None:
                conn.execute("ROLLBACK")
                return {
                    "status": "ERROR",
                    "error": f"Ledger record id={record_id} not found.",
                }

            conn.execute(
                """
                INSERT INTO audit_log (
                    action_id, record_id, action_type, old_value, new_value, evidence_id, decision
                ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING')
                """,
                (
                    action_id,
                    str(record_id),
                    action_clean,
                    old_value,
                    new_value,
                    evidence_clean,
                ),
            )
            conn.execute("COMMIT")
            return {
                "status": "PENDING",
                "action_id": action_id,
                "record_id": record_id,
                "current_version": ledger_row["version"],
                "action_type": action_clean,
                "old_value": old_value,
                "new_value": new_value,
                "evidence_id": evidence_clean,
            }
    except sqlite3.OperationalError as exc:
        return {"status": "ERROR", "error": f"Database busy or timed out: {exc}"}


@mcp.tool()
def apply_approved_ledger_change(
    action_id: str,
    record_id: int,
    expected_version: int,
    new_billed_amount: str | None = None,
    new_status: str = "APPROVED",
    approved_by: str = "human_reviewer",
) -> dict[str, Any]:
    """Transactionally apply an approved audit_log proposal using optimistic locking."""
    formatted_amount: str | None = None
    if new_billed_amount is not None:
        try:
            formatted_amount = _parse_amount(new_billed_amount)
        except ValueError as exc:
            return {"status": "ERROR", "error": str(exc)}

    status_clean = new_status.strip()
    if not status_clean:
        return {"status": "ERROR", "error": "new_status cannot be empty."}

    try:
        with _connect() as conn:
            conn.execute("BEGIN IMMEDIATE")

            audit_row = conn.execute(
                """
                SELECT id, decision FROM audit_log
                WHERE action_id = ? AND record_id = ?
                """,
                (action_id.strip(), str(record_id)),
            ).fetchone()
            if audit_row is None:
                conn.execute("ROLLBACK")
                return {
                    "status": "ERROR",
                    "error": f"No matching audit_log entry for action_id='{action_id}' and record_id={record_id}.",
                }
            if audit_row["decision"] != "PENDING":
                conn.execute("ROLLBACK")
                return {
                    "status": "ERROR",
                    "error": (
                        f"Action '{action_id}' is not PENDING (current decision: "
                        f"'{audit_row['decision']}'). Aborted with no write."
                    ),
                }

            ledger_row = conn.execute(
                "SELECT id, version FROM ledger WHERE id = ?",
                (record_id,),
            ).fetchone()
            if ledger_row is None:
                conn.execute("ROLLBACK")
                return {
                    "status": "ERROR",
                    "error": f"Ledger record id={record_id} not found. Aborted with no write.",
                }

            actual_version = ledger_row["version"]
            if actual_version != expected_version:
                conn.execute("ROLLBACK")
                return {
                    "status": "ERROR",
                    "error": (
                        f"Stale record version for id={record_id}: expected version {expected_version}, "
                        f"found version {actual_version}. Aborted with no write."
                    ),
                }

            if formatted_amount is not None:
                cur = conn.execute(
                    """
                    UPDATE ledger
                    SET billed_amount = ?,
                        status = ?,
                        version = version + 1,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ? AND version = ?
                    """,
                    (formatted_amount, status_clean, record_id, expected_version),
                )
            else:
                cur = conn.execute(
                    """
                    UPDATE ledger
                    SET status = ?,
                        version = version + 1,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ? AND version = ?
                    """,
                    (status_clean, record_id, expected_version),
                )

            if cur.rowcount != 1:
                conn.execute("ROLLBACK")
                return {
                    "status": "ERROR",
                    "error": "Concurrent modification detected during update; aborted with no write.",
                }

            conn.execute(
                """
                UPDATE audit_log
                SET decision = 'APPROVED',
                    decided_at = CURRENT_TIMESTAMP
                WHERE action_id = ? AND record_id = ?
                """,
                (action_id.strip(), str(record_id)),
            )
            conn.execute("COMMIT")
            return {
                "status": "APPLIED",
                "action_id": action_id.strip(),
                "record_id": record_id,
                "previous_version": expected_version,
                "new_version": expected_version + 1,
                "new_status": status_clean,
                "new_billed_amount": formatted_amount,
                "approved_by": approved_by.strip(),
                "decision": "APPROVED",
            }
    except sqlite3.OperationalError as exc:
        return {"status": "ERROR", "error": f"Database busy or timed out: {exc}"}


if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=8001)
