"""FastAPI backend bridge for AuditPilot AI."""

from __future__ import annotations

from decimal import Decimal, InvalidOperation
from pathlib import Path
import re
import sqlite3
import sys
import tempfile
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from core.matcher import DEFAULT_DATA_DIR, DEFAULT_DB_PATH, reconcile_batch  # noqa: E402
from mcp_servers.sqlite_mcp import (  # noqa: E402
    _connect,
    apply_approved_ledger_change,
    save_vendor_mapping,
)

VENDOR_NAME_RE = re.compile(r"vendor_name='([^']+)'")

app = FastAPI(
    title="AuditPilot AI API",
    description="Thin FastAPI bridge over AuditPilot AI reconciliation and optimistic-locked SQLite ledger.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ReconcileRequest(BaseModel):
    """Optional CSV filenames inside data/ for batch reconciliation."""

    po_file: str = "purchase_orders.csv"
    invoice_file: str = "invoices.csv"
    payment_file: str = "payments.csv"


class ApproveRequest(BaseModel):
    """Optional payload for approving a pending review item."""

    expected_version: int | None = None
    new_billed_amount: str | float | None = None
    new_status: str = "APPROVED"
    approved_by: str = "human_reviewer"
    raw_vendor_name: str | None = None
    canonical_vendor_id: str | None = None
    canonical_vendor_name: str | None = None


class RejectRequest(BaseModel):
    """Optional payload for rejecting a pending review item."""

    reason: str | None = None
    expected_version: int | None = None


def _to_json_safe(value: Any) -> Any:
    """Recursively convert Decimal values to float for clean JSON serialization."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, dict):
        return {k: _to_json_safe(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_json_safe(item) for item in value]
    if isinstance(value, tuple):
        return [_to_json_safe(item) for item in value]
    return value


def _resolve_data_csv(filename: str) -> Path:
    """Resolve a CSV filename strictly within the data/ directory."""
    candidate = Path(filename)
    if not filename or "\x00" in filename or candidate.is_absolute() or ".." in candidate.parts or len(candidate.parts) != 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid CSV filename '{filename}': must be a direct filename inside data/.",
        )
    resolved = (DEFAULT_DATA_DIR / candidate).resolve()
    data_root = DEFAULT_DATA_DIR.resolve()
    if not resolved.is_relative_to(data_root) or not resolved.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"CSV file not found in data/: {filename}",
        )
    return resolved


def _is_decimal_string(raw: str | None) -> bool:
    """Return True if raw represents a finite non-negative Decimal."""
    if not raw or not raw.strip():
        return False
    try:
        dec = Decimal(raw.strip())
    except InvalidOperation:
        return False
    return dec.is_finite() and dec >= Decimal("0")


def _extract_vendor_alias(old_value: str | None, new_value: str | None) -> tuple[str, str] | None:
    """Extract (raw_vendor_name, canonical_vendor_name) if present and distinct."""
    if not old_value or not new_value:
        return None
    old_match = VENDOR_NAME_RE.search(old_value)
    new_match = VENDOR_NAME_RE.search(new_value)
    if not old_match or not new_match:
        return None
    raw_name = old_match.group(1).strip()
    canon_name = new_match.group(1).strip()
    if raw_name and canon_name and raw_name != canon_name:
        return raw_name, canon_name
    return None


def _resolve_review_item(conn: sqlite3.Connection, item_id: str) -> dict[str, Any] | None:
    """Look up an audit_log item (joined with ledger) by action_id, audit_log.id, or record_id."""
    cleaned = item_id.strip()
    if not cleaned:
        return None

    base_query = """
        SELECT
            a.id AS audit_id,
            a.action_id,
            a.record_id,
            a.action_type,
            a.old_value,
            a.new_value,
            a.evidence_id,
            a.decision,
            a.decided_at,
            l.id AS ledger_id,
            l.po_id,
            l.invoice_id,
            l.payment_id,
            l.vendor_id,
            l.vendor_name,
            l.expected_amount,
            l.billed_amount,
            l.paid_amount,
            l.status AS ledger_status,
            l.version AS ledger_version,
            l.updated_at AS ledger_updated_at
        FROM audit_log a
        LEFT JOIN ledger l ON CAST(a.record_id AS INTEGER) = l.id
    """

    row = conn.execute(f"{base_query} WHERE a.action_id = ?", (cleaned,)).fetchone()
    if row is None and cleaned.isdigit():
        row = conn.execute(f"{base_query} WHERE a.id = ?", (int(cleaned),)).fetchone()
    if row is None and cleaned.isdigit():
        row = conn.execute(
            f"""
            {base_query}
            WHERE a.record_id = ?
            ORDER BY CASE WHEN a.decision = 'PENDING' THEN 0 ELSE 1 END, a.id DESC
            LIMIT 1
            """,
            (cleaned,),
        ).fetchone()
    return dict(row) if row else None


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Return service health status."""
    return {"status": "ok"}


def _build_reconcile_response(
    po_path: Path,
    invoice_path: Path,
    payment_path: Path,
) -> dict[str, Any]:
    """Run reconcile_batch on resolved CSV paths and format the standard JSON response."""
    try:
        result = reconcile_batch(
            purchase_orders_path=po_path,
            invoices_path=invoice_path,
            payments_path=payment_path,
            db_path=DEFAULT_DB_PATH,
        )
    except (ValueError, UnicodeDecodeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid CSV input: {exc}",
        ) from exc

    with _connect() as conn:
        pending_row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM audit_log WHERE decision = 'PENDING'"
        ).fetchone()
        pending_approvals_count = int(pending_row["cnt"]) if pending_row else 0

    total_variance_inr = float(Decimal(str(result["total_variance"])))
    counts = result["counts"]

    response = {
        "kpis": {
            "total_records": int(counts["total"]),
            "matched_count": int(counts["matched"]),
            "flagged_count": int(counts["flagged"]),
            "quarantined_count": int(counts["quarantined"]),
            "total_variance_inr": total_variance_inr,
            "pending_approvals_count": pending_approvals_count,
        },
        "counts": counts,
        "total_variance": total_variance_inr,
        "matched_records": result["matched_records"],
        "flagged_records": result["flagged_records"],
        "quarantined_rows": result["quarantined_rows"],
    }
    return _to_json_safe(response)


async def _write_upload_csv(upload: UploadFile, tmp_dir: Path, fallback_name: str) -> Path:
    """Persist an uploaded CSV file safely inside a temporary directory."""
    raw_name = Path(upload.filename or fallback_name).name
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", raw_name) or fallback_name
    if not safe_name.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Uploaded file '{raw_name}' must be a .csv file.",
        )
    content = await upload.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Uploaded file '{raw_name}' is empty.",
        )
    dest = tmp_dir / safe_name
    dest.write_bytes(content)
    return dest


@app.post("/api/reconcile")
def run_reconciliation(payload: ReconcileRequest | None = None) -> dict[str, Any]:
    """Run deterministic 3-way AP reconciliation and return KPIs plus matched/flagged rows."""
    req = payload or ReconcileRequest()
    po_path = _resolve_data_csv(req.po_file)
    invoice_path = _resolve_data_csv(req.invoice_file)
    payment_path = _resolve_data_csv(req.payment_file)
    return _build_reconcile_response(po_path, invoice_path, payment_path)


@app.post("/api/reconcile/upload")
async def run_reconciliation_upload(
    po_file: UploadFile | None = File(default=None),
    invoice_file: UploadFile | None = File(default=None),
    payment_file: UploadFile | None = File(default=None),
) -> dict[str, Any]:
    """Run 3-way reconciliation using uploaded CSVs, falling back to defaults for omitted files."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        po_path = (
            await _write_upload_csv(po_file, tmp_dir, "purchase_orders.csv")
            if po_file is not None and po_file.filename
            else _resolve_data_csv("purchase_orders.csv")
        )
        invoice_path = (
            await _write_upload_csv(invoice_file, tmp_dir, "invoices.csv")
            if invoice_file is not None and invoice_file.filename
            else _resolve_data_csv("invoices.csv")
        )
        payment_path = (
            await _write_upload_csv(payment_file, tmp_dir, "payments.csv")
            if payment_file is not None and payment_file.filename
            else _resolve_data_csv("payments.csv")
        )
        return _build_reconcile_response(po_path, invoice_path, payment_path)


@app.get("/api/review-queue")
def get_review_queue() -> dict[str, Any]:
    """Return all pending human-approval items from audit_log joined with ledger."""
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT
                a.id AS audit_id,
                a.action_id,
                a.record_id,
                a.action_type,
                a.old_value,
                a.new_value,
                a.evidence_id,
                a.decision,
                a.decided_at,
                l.id AS ledger_id,
                l.po_id,
                l.invoice_id,
                l.payment_id,
                l.vendor_id,
                l.vendor_name,
                l.expected_amount,
                l.billed_amount,
                l.paid_amount,
                l.status AS ledger_status,
                l.version,
                l.updated_at
            FROM audit_log a
            LEFT JOIN ledger l ON CAST(a.record_id AS INTEGER) = l.id
            WHERE a.decision = 'PENDING'
            ORDER BY a.id ASC
            """
        ).fetchall()

    items: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        item["item_id"] = item["action_id"]
        items.append(_to_json_safe(item))

    return {"count": len(items), "items": items}


@app.post("/api/review/{item_id}/approve")
def approve_review_item(item_id: str, payload: ApproveRequest | None = None) -> dict[str, Any]:
    """Approve a pending review item via optimistic locking, update audit_log, and save vendor alias."""
    req = payload or ApproveRequest()

    with _connect() as conn:
        item = _resolve_review_item(conn, item_id)

    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Review item '{item_id}' not found.",
        )

    if item["decision"] != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Review item '{item['action_id']}' is already {item['decision']}.",
        )

    if item["ledger_id"] is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Linked ledger record '{item['record_id']}' not found.",
        )

    expected_version = (
        req.expected_version if req.expected_version is not None else int(item["ledger_version"])
    )

    new_billed_amount: str | None = None
    if req.new_billed_amount is not None:
        new_billed_amount = str(req.new_billed_amount)
    elif item["action_type"] == "VARIANCE" and _is_decimal_string(item["new_value"]):
        new_billed_amount = item["new_value"].strip()

    apply_result = apply_approved_ledger_change(
        action_id=item["action_id"],
        record_id=int(item["ledger_id"]),
        expected_version=expected_version,
        new_billed_amount=new_billed_amount,
        new_status=req.new_status,
        approved_by=req.approved_by,
    )

    if apply_result.get("status") != "APPLIED":
        err_msg = apply_result.get("error", "Failed to apply approved ledger change.")
        lower_err = err_msg.lower()
        if (
            "stale record version" in lower_err
            or "concurrent modification" in lower_err
            or "not pending" in lower_err
        ):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=err_msg)
        if "not found" in lower_err:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=err_msg)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err_msg)

    vendor_memory_result: dict[str, Any] | None = None
    raw_vendor = req.raw_vendor_name
    canon_vendor = req.canonical_vendor_name
    canon_vendor_id = req.canonical_vendor_id or item.get("vendor_id")

    if not (raw_vendor and canon_vendor):
        extracted = _extract_vendor_alias(item.get("old_value"), item.get("new_value"))
        if extracted:
            raw_vendor, canon_vendor = extracted

    if raw_vendor and canon_vendor and canon_vendor_id:
        vendor_memory_result = save_vendor_mapping(
            raw_vendor_name=raw_vendor,
            canonical_vendor_id=canon_vendor_id,
            canonical_vendor_name=canon_vendor,
            approved_by=req.approved_by,
        )

    return _to_json_safe(
        {
            "status": "APPROVED",
            "item_id": item["action_id"],
            "ledger_update": apply_result,
            "vendor_memory": vendor_memory_result,
        }
    )


@app.post("/api/review/{item_id}/reject")
def reject_review_item(item_id: str, payload: RejectRequest | None = None) -> dict[str, Any]:
    """Reject a pending review item with optimistic locking and record the decision in audit_log."""
    req = payload or RejectRequest()
    reason = req.reason.strip() if req.reason and req.reason.strip() else None

    try:
        with _connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            item = _resolve_review_item(conn, item_id)
            if item is None:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Review item '{item_id}' not found.",
                )

            if item["decision"] != "PENDING":
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Review item '{item['action_id']}' is already {item['decision']}.",
                )

            if item["ledger_id"] is None:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Linked ledger record '{item['record_id']}' not found.",
                )

            ledger_id = int(item["ledger_id"])
            actual_version = int(item["ledger_version"])
            expected_version = (
                req.expected_version if req.expected_version is not None else actual_version
            )

            if actual_version != expected_version:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"Stale record version for id={ledger_id}: expected version "
                        f"{expected_version}, found version {actual_version}."
                    ),
                )

            cur = conn.execute(
                """
                UPDATE ledger
                SET status = 'REJECTED',
                    version = version + 1,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND version = ?
                """,
                (ledger_id, expected_version),
            )
            if cur.rowcount != 1:
                conn.execute("ROLLBACK")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Concurrent modification detected during rejection; aborted with no write.",
                )

            updated_new_value = item.get("new_value")
            if reason:
                updated_new_value = (
                    f"{updated_new_value} [REJECTED: {reason}]"
                    if updated_new_value
                    else f"REJECTED: {reason}"
                )

            conn.execute(
                """
                UPDATE audit_log
                SET decision = 'REJECTED',
                    new_value = ?,
                    decided_at = CURRENT_TIMESTAMP
                WHERE action_id = ? AND record_id = ?
                """,
                (updated_new_value, item["action_id"], str(item["record_id"])),
            )
            conn.execute("COMMIT")
    except sqlite3.OperationalError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database busy or timed out: {exc}",
        ) from exc

    return {
        "status": "REJECTED",
        "item_id": item["action_id"],
        "record_id": ledger_id,
        "previous_version": expected_version,
        "new_version": expected_version + 1,
        "decision": "REJECTED",
        "reason": reason,
    }


@app.get("/api/audit-log")
def get_audit_log() -> dict[str, Any]:
    """Return audit_log entries, vendor_memory mappings, and decision summary counts."""
    with _connect() as conn:
        audit_rows = [
            dict(row)
            for row in conn.execute("SELECT * FROM audit_log ORDER BY id DESC").fetchall()
        ]
        vendor_rows = [
            dict(row)
            for row in conn.execute("SELECT * FROM vendor_memory ORDER BY id DESC").fetchall()
        ]
        count_rows = conn.execute(
            "SELECT decision, COUNT(*) AS cnt FROM audit_log GROUP BY decision"
        ).fetchall()

    summary = {"APPROVED": 0, "REJECTED": 0, "PENDING": 0}
    for row in count_rows:
        decision = row["decision"]
        if decision in summary:
            summary[decision] = int(row["cnt"])

    return _to_json_safe(
        {
            "summary": summary,
            "audit_log": audit_rows,
            "vendor_memory": vendor_rows,
        }
    )
