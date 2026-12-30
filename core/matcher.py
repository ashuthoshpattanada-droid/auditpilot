"""Deterministic schema validator and AP reconciliation matcher for AuditPilot AI."""

from __future__ import annotations

import csv
from datetime import datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import json
from pathlib import Path
import re
import sqlite3
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA_DIR = PROJECT_ROOT / "data"
DEFAULT_DB_PATH = PROJECT_ROOT / "db" / "auditpilot.db"

TWO_PLACES = Decimal("0.01")
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

REQUIRED_COLUMNS: dict[str, tuple[str, ...]] = {
    "purchase_orders": (
        "po_id",
        "vendor_id",
        "vendor_name",
        "amount",
        "currency",
        "po_date",
        "status",
    ),
    "invoices": (
        "invoice_id",
        "po_id",
        "vendor_id",
        "vendor_name",
        "amount",
        "currency",
        "invoice_date",
    ),
    "payments": (
        "payment_id",
        "invoice_id",
        "po_id",
        "amount",
        "currency",
        "payment_date",
        "method",
    ),
}

# Columns that must be non-empty on every valid row (po_id is optional on invoices/payments).
NON_EMPTY_FIELDS: dict[str, tuple[str, ...]] = {
    "purchase_orders": ("po_id", "vendor_id", "vendor_name", "amount", "currency", "po_date", "status"),
    "invoices": ("invoice_id", "vendor_id", "vendor_name", "amount", "currency", "invoice_date"),
    "payments": ("payment_id", "invoice_id", "amount", "currency", "payment_date", "method"),
}

DATE_FIELD: dict[str, str] = {
    "purchase_orders": "po_date",
    "invoices": "invoice_date",
    "payments": "payment_date",
}


def format_decimal(value: Decimal) -> str:
    """Format a Decimal to exactly two decimal places using ROUND_HALF_UP."""
    return str(value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP))


def _parse_decimal(raw: str) -> Decimal | None:
    """Parse a strict finite non-negative Decimal string, returning None if invalid."""
    if not raw:
        return None
    try:
        parsed = Decimal(raw)
    except InvalidOperation:
        return None
    if not parsed.is_finite() or parsed < Decimal("0"):
        return None
    return parsed.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _is_valid_iso_date(raw: str) -> bool:
    """Verify strict YYYY-MM-DD calendar date format."""
    if not ISO_DATE_RE.match(raw):
        return False
    try:
        datetime.strptime(raw, "%Y-%m-%d")
    except ValueError:
        return False
    return True


def _normalize_row(raw_row: dict[str | None, str | None]) -> tuple[dict[str, str], list[str]]:
    """Trim whitespace, standardize currency casing, and detect structural CSV issues."""
    errors: list[str] = []
    if None in raw_row:
        errors.append("extra unmapped CSV columns detected")

    normalized: dict[str, str] = {}
    for key, val in raw_row.items():
        if key is None:
            continue
        if val is None:
            errors.append(f"missing column value for '{key}'")
            normalized[key] = ""
            continue
        cleaned = val.strip()
        if key == "currency":
            cleaned = cleaned.upper()
        normalized[key] = cleaned

    return normalized, errors


def validate_and_load_csv(
    csv_path: Path,
    entity_type: str,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Validate CSV headers and rows, normalizing valid rows and quarantining invalid ones."""
    if entity_type not in REQUIRED_COLUMNS:
        raise ValueError(f"Unsupported entity_type: {entity_type}")

    required_cols = REQUIRED_COLUMNS[entity_type]
    non_empty_cols = NON_EMPTY_FIELDS[entity_type]
    date_col = DATE_FIELD[entity_type]

    valid_rows: list[dict[str, Any]] = []
    quarantined_rows: list[dict[str, Any]] = []

    with csv_path.open("r", newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames is None:
            raise ValueError(f"CSV file is empty or missing header: {csv_path}")

        trimmed_headers = [h.strip() for h in reader.fieldnames]
        reader.fieldnames = trimmed_headers
        missing_cols = [col for col in required_cols if col not in trimmed_headers]
        if missing_cols:
            raise ValueError(
                f"{csv_path.name} missing required columns: {', '.join(missing_cols)}"
            )

        for row_number, raw_row in enumerate(reader, start=2):
            normalized, row_errors = _normalize_row(raw_row)

            for col in non_empty_cols:
                if not normalized.get(col):
                    row_errors.append(f"missing required field '{col}'")

            amount_dec = _parse_decimal(normalized.get("amount", ""))
            if normalized.get("amount") and amount_dec is None:
                row_errors.append(f"invalid non-numeric or negative amount '{normalized['amount']}'")

            date_val = normalized.get(date_col, "")
            if date_val and not _is_valid_iso_date(date_val):
                row_errors.append(f"invalid {date_col} format '{date_val}' (expected YYYY-MM-DD)")

            if row_errors:
                quarantined_rows.append(
                    {
                        "source_file": csv_path.name,
                        "row_number": row_number,
                        "reason": "; ".join(row_errors),
                        "raw_row": {k: v for k, v in raw_row.items() if k is not None},
                    }
                )
                continue

            normalized["amount_dec"] = amount_dec
            normalized["amount"] = format_decimal(amount_dec)
            normalized["row_number"] = row_number
            valid_rows.append(normalized)

    return valid_rows, quarantined_rows


def load_vendor_memory(db_path: Path = DEFAULT_DB_PATH) -> dict[str, tuple[str, str]]:
    """Load approved vendor name mappings from SQLite vendor_memory table."""
    if not db_path.exists():
        return {}

    memory: dict[str, tuple[str, str]] = {}
    with sqlite3.connect(db_path) as conn:
        table_exists = conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='vendor_memory'"
        ).fetchone()
        if not table_exists:
            return {}

        rows = conn.execute(
            "SELECT raw_vendor_name, canonical_vendor_id, canonical_vendor_name FROM vendor_memory"
        ).fetchall()
        for raw_name, canon_id, canon_name in rows:
            if raw_name:
                memory[raw_name.strip()] = (canon_id.strip(), canon_name.strip())
    return memory


def _resolve_vendor(
    vendor_id: str,
    vendor_name: str,
    po: dict[str, Any],
    vendor_memory: dict[str, tuple[str, str]],
) -> tuple[bool, bool, str]:
    """Check whether invoice vendor matches PO verbatim or via vendor_memory."""
    if vendor_id == po["vendor_id"] and vendor_name == po["vendor_name"]:
        return True, False, po["vendor_name"]

    mapped = vendor_memory.get(vendor_name)
    if mapped and mapped == (po["vendor_id"], po["vendor_name"]):
        return True, True, mapped[1]

    return False, False, vendor_name


def _find_candidate_po(
    inv: dict[str, Any],
    purchase_orders: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Find a likely candidate PO when po_id is missing, matching vendor_id and amount."""
    candidates = [
        po
        for po in purchase_orders
        if po["vendor_id"] == inv["vendor_id"] and po["amount_dec"] == inv["amount_dec"]
    ]
    if len(candidates) == 1:
        return candidates[0]
    return None


def _reconcile_invoice(
    inv: dict[str, Any],
    po_by_id: dict[str, dict[str, Any]],
    po_list: list[dict[str, Any]],
    payment_by_invoice: dict[str, dict[str, Any]],
    vendor_memory: dict[str, tuple[str, str]],
    seen_invoice_keys: dict[tuple[str, str, Decimal], str],
) -> tuple[str, dict[str, Any], Decimal]:
    """Classify a single valid invoice against POs, payments, and vendor memory."""
    inv_id = inv["invoice_id"]
    po_id = inv["po_id"]
    payment = payment_by_invoice.get(inv_id)
    payment_id = payment["payment_id"] if payment else None

    if not po_id or po_id not in po_by_id:
        candidate_po = _find_candidate_po(inv, po_list) if not po_id else None
        if candidate_po:
            ev_parts = [f"CANDIDATE:{candidate_po['po_id']}"]
            if payment_id:
                ev_parts.append(f"PAY:{payment_id}")
            reason = (
                f"Missing po_id on invoice {inv_id} and vendor name variation "
                f"('{inv['vendor_name']}' vs '{candidate_po['vendor_name']}'); "
                f"candidate PO {candidate_po['po_id']} matches vendor_id {inv['vendor_id']} "
                f"and amount {inv['amount']}."
            )
            old_val = f"po_id='', vendor_name='{inv['vendor_name']}'"
            new_val = f"po_id='{candidate_po['po_id']}', vendor_name='{candidate_po['vendor_name']}'"
            ev_id = "|".join(ev_parts)
        else:
            reason = (
                f"Missing po_id on invoice {inv_id} with no unique matching PO."
                if not po_id
                else f"Referenced po_id '{po_id}' not found in purchase_orders."
            )
            old_val = f"po_id='{po_id}'"
            new_val = None
            ev_id = f"INV:{inv_id}"

        return (
            "flagged",
            {
                "status": "MISSING_REF_OR_AMBIGUOUS",
                "invoice_id": inv_id,
                "po_id": po_id or None,
                "payment_id": payment_id,
                "vendor_id": inv["vendor_id"],
                "vendor_name": inv["vendor_name"],
                "expected_amount": candidate_po["amount"] if candidate_po else None,
                "billed_amount": inv["amount"],
                "paid_amount": payment["amount"] if payment else None,
                "currency": inv["currency"],
                "evidence_id": ev_id,
                "old_value": old_val,
                "new_value": new_val,
                "reason": reason,
            },
            Decimal("0.00"),
        )

    po = po_by_id[po_id]
    vendor_ok, used_memory, resolved_vendor_name = _resolve_vendor(
        inv["vendor_id"], inv["vendor_name"], po, vendor_memory
    )
    if not vendor_ok:
        return (
            "flagged",
            {
                "status": "MISSING_REF_OR_AMBIGUOUS",
                "invoice_id": inv_id,
                "po_id": po_id,
                "payment_id": payment_id,
                "vendor_id": inv["vendor_id"],
                "vendor_name": inv["vendor_name"],
                "expected_amount": po["amount"],
                "billed_amount": inv["amount"],
                "paid_amount": payment["amount"] if payment else None,
                "currency": inv["currency"],
                "evidence_id": f"PO:{po_id}",
                "old_value": f"vendor_id='{inv['vendor_id']}', vendor_name='{inv['vendor_name']}'",
                "new_value": f"vendor_id='{po['vendor_id']}', vendor_name='{po['vendor_name']}'",
                "reason": (
                    f"Unrecognized vendor mismatch for {po_id}: invoice has "
                    f"({inv['vendor_id']}, '{inv['vendor_name']}') vs PO "
                    f"({po['vendor_id']}, '{po['vendor_name']}')."
                ),
            },
            Decimal("0.00"),
        )

    dedup_key = (po_id, po["vendor_id"], inv["amount_dec"])
    if dedup_key in seen_invoice_keys:
        original_inv_id = seen_invoice_keys[dedup_key]
        return (
            "flagged",
            {
                "status": "DUPLICATE",
                "invoice_id": inv_id,
                "po_id": po_id,
                "payment_id": payment_id,
                "vendor_id": po["vendor_id"],
                "vendor_name": resolved_vendor_name,
                "expected_amount": po["amount"],
                "billed_amount": inv["amount"],
                "paid_amount": payment["amount"] if payment else None,
                "currency": inv["currency"],
                "evidence_id": f"DUP:{original_inv_id}|PO:{po_id}",
                "old_value": inv_id,
                "new_value": f"DUPLICATE_OF:{original_inv_id}",
                "reason": (
                    f"Duplicate invoice {inv_id} for {po_id}, vendor {po['vendor_id']} "
                    f"({resolved_vendor_name}), and amount {inv['amount']} {inv['currency']}; "
                    f"already submitted as {original_inv_id}."
                ),
            },
            Decimal("0.00"),
        )
    seen_invoice_keys[dedup_key] = inv_id

    if inv["currency"] != po["currency"] or (payment and payment["currency"] != inv["currency"]):
        return (
            "flagged",
            {
                "status": "VARIANCE",
                "invoice_id": inv_id,
                "po_id": po_id,
                "payment_id": payment_id,
                "vendor_id": po["vendor_id"],
                "vendor_name": resolved_vendor_name,
                "expected_amount": po["amount"],
                "billed_amount": inv["amount"],
                "paid_amount": payment["amount"] if payment else None,
                "currency": inv["currency"],
                "evidence_id": f"PO:{po_id}" + (f"|PAY:{payment_id}" if payment_id else ""),
                "old_value": inv["currency"],
                "new_value": po["currency"],
                "reason": f"Currency mismatch across PO ({po['currency']}) and invoice ({inv['currency']}).",
            },
            Decimal("0.00"),
        )

    po_amt = po["amount_dec"]
    inv_amt = inv["amount_dec"]
    pay_amt = payment["amount_dec"] if payment else None

    if inv_amt != po_amt or pay_amt is None or pay_amt != po_amt:
        variance = (inv_amt - po_amt).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
        abs_variance = abs(variance).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
        if pay_amt is None:
            reason = f"Missing payment record for invoice {inv_id} (PO {po_id}: {po['amount']})."
            new_val = po["amount"]
        elif inv_amt != po_amt and pay_amt == po_amt:
            reason = (
                f"Invoice {inv_id} billed {inv['amount']} {inv['currency']} vs "
                f"PO {po_id} ({po['amount']}) and Payment {payment_id} ({payment['amount']}); "
                f"variance of {format_decimal(abs_variance)} {inv['currency']} requires review."
            )
            new_val = po["amount"]
        else:
            paid_var = abs(inv_amt - pay_amt).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
            abs_variance = max(abs_variance, paid_var)
            reason = (
                f"Amount mismatch across PO {po_id} ({po['amount']}), "
                f"Invoice {inv_id} ({inv['amount']}), and Payment {payment_id} ({payment['amount']})."
            )
            new_val = po["amount"]

        return (
            "flagged",
            {
                "status": "VARIANCE",
                "invoice_id": inv_id,
                "po_id": po_id,
                "payment_id": payment_id,
                "vendor_id": po["vendor_id"],
                "vendor_name": resolved_vendor_name,
                "expected_amount": po["amount"],
                "billed_amount": inv["amount"],
                "paid_amount": payment["amount"] if payment else None,
                "variance": format_decimal(variance),
                "currency": inv["currency"],
                "evidence_id": f"PO:{po_id}" + (f"|PAY:{payment_id}" if payment_id else ""),
                "old_value": inv["amount"],
                "new_value": new_val,
                "reason": reason,
            },
            abs_variance,
        )

    return (
        "matched",
        {
            "status": "MATCHED",
            "invoice_id": inv_id,
            "po_id": po_id,
            "payment_id": payment_id,
            "vendor_id": po["vendor_id"],
            "vendor_name": resolved_vendor_name,
            "expected_amount": po["amount"],
            "billed_amount": inv["amount"],
            "paid_amount": payment["amount"],
            "currency": inv["currency"],
            "resolved_via_vendor_memory": used_memory,
        },
        Decimal("0.00"),
    )


def reconcile_batch(
    purchase_orders_path: Path,
    invoices_path: Path,
    payments_path: Path,
    db_path: Path = DEFAULT_DB_PATH,
) -> dict[str, Any]:
    """Validate CSV inputs and run deterministic 3-way AP reconciliation."""
    po_rows, po_quarantined = validate_and_load_csv(purchase_orders_path, "purchase_orders")
    inv_rows, inv_quarantined = validate_and_load_csv(invoices_path, "invoices")
    pay_rows, pay_quarantined = validate_and_load_csv(payments_path, "payments")

    quarantined_rows = [*po_quarantined, *inv_quarantined, *pay_quarantined]
    vendor_memory = load_vendor_memory(db_path)

    po_by_id = {row["po_id"]: row for row in po_rows}
    payment_by_invoice = {row["invoice_id"]: row for row in pay_rows}

    matched_records: list[dict[str, Any]] = []
    flagged_records: list[dict[str, Any]] = []
    seen_invoice_keys: dict[tuple[str, str, Decimal], str] = {}
    total_variance = Decimal("0.00")

    for inv in inv_rows:
        bucket, record, row_variance = _reconcile_invoice(
            inv=inv,
            po_by_id=po_by_id,
            po_list=po_rows,
            payment_by_invoice=payment_by_invoice,
            vendor_memory=vendor_memory,
            seen_invoice_keys=seen_invoice_keys,
        )
        total_variance += row_variance
        if bucket == "matched":
            matched_records.append(record)
        else:
            flagged_records.append(record)

    total_count = len(matched_records) + len(flagged_records) + len(quarantined_rows)
    return {
        "counts": {
            "total": total_count,
            "matched": len(matched_records),
            "flagged": len(flagged_records),
            "quarantined": len(quarantined_rows),
        },
        "total_variance": format_decimal(total_variance),
        "matched_records": matched_records,
        "flagged_records": flagged_records,
        "quarantined_rows": quarantined_rows,
    }


def validate_invoices_file(invoices_path: Path) -> dict[str, Any]:
    """Validate an invoices CSV standalone and return valid/quarantined summary."""
    valid_rows, quarantined_rows = validate_and_load_csv(invoices_path, "invoices")
    return {
        "counts": {
            "total": len(valid_rows) + len(quarantined_rows),
            "valid": len(valid_rows),
            "quarantined": len(quarantined_rows),
        },
        "quarantined_rows": quarantined_rows,
    }


if __name__ == "__main__":
    batch_summary = reconcile_batch(
        purchase_orders_path=DEFAULT_DATA_DIR / "purchase_orders.csv",
        invoices_path=DEFAULT_DATA_DIR / "invoices.csv",
        payments_path=DEFAULT_DATA_DIR / "payments.csv",
        db_path=DEFAULT_DB_PATH,
    )
    print("=== AuditPilot AI: Clean 20-Record Batch Reconciliation ===")
    print(json.dumps(batch_summary, indent=2))

    malformed_summary = validate_invoices_file(DEFAULT_DATA_DIR / "invoices_malformed.csv")
    print("\n=== AuditPilot AI: Malformed Invoices Validation ===")
    print(json.dumps(malformed_summary, indent=2))
