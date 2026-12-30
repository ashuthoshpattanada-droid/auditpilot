"""Read-only Filesystem MCP Server for AuditPilot AI (MCP Python SDK v2).

Run standalone:
    python mcp_servers/fs_mcp.py
Or via MCP CLI:
    mcp run mcp_servers/fs_mcp.py --transport streamable-http
"""

from __future__ import annotations

import csv
from pathlib import Path
import sys
from typing import Any

from mcp.server import MCPServer

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from core.matcher import reconcile_batch  # noqa: E402

DATA_DIR = (PROJECT_ROOT / "data").resolve()
DB_PATH = (PROJECT_ROOT / "db" / "auditpilot.db").resolve()

mcp = MCPServer("AuditPilot-Filesystem")


def _resolve_data_file(filename: str) -> Path:
    """Resolve a filename strictly inside data/, rejecting any path traversal."""
    if not filename or "\x00" in filename:
        raise ValueError("Invalid filename: must be a non-empty file name inside data/.")

    candidate = Path(filename)
    if candidate.is_absolute() or ".." in candidate.parts or len(candidate.parts) != 1:
        raise ValueError(
            f"Access denied for '{filename}': only direct filenames inside data/ are allowed."
        )

    resolved = (DATA_DIR / candidate).resolve()
    if not resolved.is_relative_to(DATA_DIR) or resolved.parent != DATA_DIR:
        raise ValueError(f"Access denied for '{filename}': path escapes data/ directory.")
    if not resolved.is_file():
        raise FileNotFoundError(f"File not found in data/: {filename}")
    return resolved


@mcp.tool()
def list_data_files() -> list[str]:
    """Return sorted CSV filenames available in the data/ directory."""
    if not DATA_DIR.exists():
        return []
    return sorted(p.name for p in DATA_DIR.iterdir() if p.is_file() and p.suffix.lower() == ".csv")


@mcp.tool()
def read_csv_preview(filename: str, max_rows: int = 25) -> dict[str, Any]:
    """Return column headers, total row count, and preview rows for a CSV in data/."""
    if max_rows < 0:
        raise ValueError("max_rows must be non-negative.")

    csv_path = _resolve_data_file(filename)
    with csv_path.open("r", newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        columns = list(reader.fieldnames or [])
        preview_rows: list[dict[str, str | None]] = []
        total_rows = 0
        for row in reader:
            total_rows += 1
            if len(preview_rows) < max_rows:
                preview_rows.append({k: v for k, v in row.items() if k is not None})

    return {
        "filename": csv_path.name,
        "columns": columns,
        "total_rows": total_rows,
        "preview_rows": preview_rows,
    }


@mcp.tool()
def run_batch_reconciliation(
    po_file: str = "purchase_orders.csv",
    invoice_file: str = "invoices.csv",
    payment_file: str = "payments.csv",
) -> dict[str, Any]:
    """Run deterministic 3-way AP reconciliation on CSV files in data/."""
    po_path = _resolve_data_file(po_file)
    invoice_path = _resolve_data_file(invoice_file)
    payment_path = _resolve_data_file(payment_file)

    return reconcile_batch(
        purchase_orders_path=po_path,
        invoices_path=invoice_path,
        payments_path=payment_path,
        db_path=DB_PATH,
    )


if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=8000)
