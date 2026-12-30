# AuditPilot AI

**Autonomous Accounts Payable (AP) 3-Way Reconciliation, Anomaly Detection & Human-in-the-Loop Audit Workbench**

AuditPilot AI combines a **deterministic Python reconciliation engine**, **optimistic-locked SQLite ledger**, **MCP (Model Context Protocol) tool servers**, a **FastAPI REST bridge**, and a **dark-mode Next.js Bento dashboard** to validate Purchase Orders, Invoices, and Payments in INR (`₹`) with zero floating-point drift and a strict human approval gate.

---

## Screenshots

### Overview Dashboard & Top KPIs
Live reconciliation summary with one-click **Run Reconciliation**, optional **Upload Custom CSVs** drawer, INR (`₹`) KPI cards, **Total AP Volume Audited** stream chart, and **Reconciliation Health** 3-way match gauge.

![AuditPilot AI Overview Dashboard](docs/screenshots/overview-dashboard.jpg)

### AP Reconciliation Bento Analytics
**Match Rate** (`85.0%`, `17/20 OK`), **Exact Variance (`₹`)**, **Flagged Invoices** queue preview, **Audit Progress** tick bars, **Matched vs. Flagged Volume** mirrored curves, **Exception Breakdown** (`Variance`, `Duplicate`, `Missing Ref`), and **Batch / Vendor Exposure** across top vendors.

![AuditPilot AI Bento Analytics](docs/screenshots/bento-analytics.jpg)

---

## Problem Statement

Accounts Payable teams routinely reconcile thousands of **Purchase Orders (POs)**, **Vendor Invoices**, and **Payment Records** across spreadsheets and ERP exports. Manual and naive automated approaches suffer from:

1. **Overbilling & Amount Variances:** Invoices billed higher or lower than the approved PO or executed payment often slip through, especially when floating-point arithmetic introduces rounding errors.
2. **Duplicate Invoices:** Re-submitted invoices referencing the same PO, vendor, and amount risk double payment.
3. **Missing References & Vendor Name Variations:** Invoices arrive with blank or invalid `po_id` values or inconsistent legal names (e.g., `"APEX Tech Private Limited"` vs. `"Apex Tech Pvt Ltd"`).
4. **Malformed CSV Inputs:** Missing IDs, invalid dates, or non-numeric amounts crash batch pipelines or get silently coerced into bad data.
5. **Unchecked AI / Concurrent Writes:** Letting autonomous agents mutate financial ledgers directly—without human approval, version locking, or an immutable audit trail—creates compliance and race-condition risks.

---

## Solution

**AuditPilot AI** separates **deterministic math**, **safe state persistence**, and **human judgment** into a clean, auditable architecture:

- **Zero-mental-math Reconciliation (`core/matcher.py`):** Every monetary comparison uses Python `Decimal` rounded with `ROUND_HALF_UP` to 2 decimal places (`₹0.01`). Malformed rows are safely quarantined without crashing the batch.
- **Persistent Vendor Memory (`vendor_memory` table):** Once a human reviewer approves canonicalizing a vendor alias (e.g., `"APEX Tech Private Limited"` → `V-019`, `"Apex Tech Pvt Ltd"`), future reconciliation runs resolve it automatically.
- **Strict Human-in-the-Loop Approval Gate:** Flagged anomalies are queued as `PENDING` proposals in `audit_log` with evidence IDs and `old_value` → `new_value` diffs. Nothing modifies the ledger until explicitly approved or rejected.
- **Optimistic Locking (`version` column + `BEGIN IMMEDIATE`):** Every ledger update checks `WHERE id = ? AND version = ?`. Stale or concurrent edits immediately abort and return **HTTP `409 Conflict`** to the UI—zero silent overwrites.
- **Decoupled FastAPI + Next.js Stack:** A thin FastAPI bridge wraps the existing reconciliation and SQLite helpers into REST endpoints consumed by a responsive dark-mode Next.js App Router dashboard with custom CSV upload and browser-side audit CSV export.

---

## System Architecture

```mermaid
flowchart LR
    subgraph UI["Frontend — Next.js App Router (localhost:3000)"]
        OV["Overview (/)\nKPIs + AP Bento + CSV Upload"]
        AQ["Approval Queue (/approvals)\nApprove / Reject + 409 Handling"]
        RP["Final Report (/reports)\naudit_log + vendor_memory + CSV Export"]
    end

    subgraph API["Backend Bridge — FastAPI (localhost:8000)"]
        FA["backend/main.py\nREST API + CORSMiddleware\nMultipart CSV Upload"]
    end

    subgraph CORE["Deterministic Engine & MCP Servers"]
        MT["core/matcher.py\nSchema Validator & 3-Way Matcher\n(Decimal ROUND_HALF_UP)"]
        FS["mcp_servers/fs_mcp.py\nRead-Only CSV MCP (Port 8000)"]
        SQ["mcp_servers/sqlite_mcp.py\nLedger & Vendor Memory MCP (Port 8001)"]
    end

    subgraph DATA["Storage Layer"]
        CSV["data/*.csv\nPOs · Invoices · Payments"]
        DB[("db/auditpilot.db (SQLite)\nledger · audit_log · vendor_memory")]
    end

    OV -->|"POST /api/reconcile\nPOST /api/reconcile/upload"| FA
    AQ -->|"GET /api/review-queue\nPOST /api/review/{id}/approve|reject"| FA
    RP -->|"GET /api/audit-log"| FA
    UI -.->|"GET /api/health"| FA

    FA --> MT
    FA --> SQ
    FS --> MT
    FS --> CSV
    MT --> CSV
    MT -->|"Read vendor_memory"| DB
    SQ -->|"BEGIN IMMEDIATE\nOptimistic Lock"| DB
```

### Architecture Layers

| Layer | File(s) | Responsibility |
| --- | --- | --- |
| **Presentation (Next.js 16 + Tailwind v4)** | `frontend/src/app/**`, `frontend/src/components/**`, `frontend/src/lib/api.ts` | Dark-mode Bento UI (`Geist` / `Geist Mono`), INR (`₹`) formatting, live backend health dot, custom CSV upload drawer, optimistic-lock `409 Conflict` banners, and CSV export. |
| **REST Bridge (FastAPI + Uvicorn)** | `backend/main.py` | Wraps core reconciliation and SQLite helpers into clean JSON endpoints, converts `Decimal` values safely for JSON, handles temporary CSV uploads with fallback to defaults, and maps stale version errors to HTTP `409`. |
| **Reconciliation Engine** | `core/matcher.py` | Deterministic CSV validation, row quarantine, vendor memory resolution, duplicate detection, currency check, and exact `Decimal` 3-way matching. |
| **MCP Tool Servers** | `mcp_servers/fs_mcp.py`, `mcp_servers/sqlite_mcp.py` | Exposes read-only CSV tools (strictly sandboxed inside `data/`) and transactional SQLite tools (`query_ledger`, `lookup_vendor_memory`, `save_vendor_mapping`, `propose_ledger_change`, `apply_approved_ledger_change`) for agentic workflows. |
| **Persistence (SQLite)** | `db/init_db.py`, `db/auditpilot.db` | Stores `ledger` (with `version` for optimistic locking), `audit_log` (proposals, evidence, decisions, timestamps), and `vendor_memory` (approved canonical vendor aliases). |
| **Agent Skill Spec** | `skills/reconciliation/SKILL.md` | Defines the Extractor → Matcher → Verifier sub-agent roles, human-approval gate, and escalation rules. |

---

## How the Reconciliation Model Works

AuditPilot AI runs a **6-stage deterministic pipeline** (no LLM hallucinations in financial calculations):

1. **Schema Validation & Quarantine (`validate_and_load_csv`)**
   - Verifies required headers across `purchase_orders`, `invoices`, and `payments`.
   - Trims whitespace, uppercases currency codes, enforces finite non-negative `Decimal` amounts (`ROUND_HALF_UP`), and checks strict `YYYY-MM-DD` calendar dates.
   - Any row failing validation (missing IDs, invalid dates, text amounts, extra/missing columns) is placed in `quarantined_rows` with its `source_file`, `row_number`, and exact failure reason—without crashing the batch.

2. **Vendor Memory Resolution (`load_vendor_memory`, `_resolve_vendor`)**
   - Checks exact `(vendor_id, vendor_name)` equality between invoice and PO.
   - If the name differs, checks SQLite `vendor_memory` for a previously human-approved canonical mapping.
   - Unrecognized mismatches are flagged as `MISSING_REF_OR_AMBIGUOUS`.

3. **Missing / Invalid Reference & Candidate PO Lookup (`_find_candidate_po`)**
   - If `po_id` is blank, searches POs for a unique match on both `vendor_id` and exact `Decimal` `amount`.
   - Attaches a `CANDIDATE:<po_id>` evidence ID and routes to human review so a reviewer can confirm the link and persist the vendor alias.

4. **Duplicate Invoice Detection**
   - Tracks a composite key `(po_id, vendor_id, amount_dec)` across the batch.
   - Any repeat occurrence is flagged as `DUPLICATE` with evidence `DUP:<original_inv_id>|PO:<po_id>`.

5. **Currency & Exact 3-Way Amount Matching**
   - Verifies currency consistency across PO, Invoice, and Payment.
   - Compares `po_amt`, `inv_amt`, and `pay_amt` as exact `Decimal` values.
   - Missing payments or amount mismatches are flagged as `VARIANCE` with `abs_variance` computed strictly in `Decimal`.
   - Invoices matching across PO, Invoice, and Payment are marked `MATCHED`.

6. **Human Approval Gate & Optimistic Locking**
   - Each exception in the review queue carries `action_id`, `record_id`, `old_value`, proposed `new_value`, `evidence_id`, and current ledger `version`.
   - **Approve:** Runs inside SQLite `BEGIN IMMEDIATE`, checks `decision == 'PENDING'` and `version == expected_version`, updates `ledger` (`version = version + 1`), marks `audit_log.decision = 'APPROVED'`, and saves any approved vendor alias into `vendor_memory`.
   - **Reject:** Accepts an optional `reason`, enforces the same optimistic lock, marks `ledger` and `audit_log` as `REJECTED`, and records the rejection reason in `audit_log`.
   - **Conflict Protection:** If another user or process modifies the record first, the transaction rolls back and returns **HTTP `409 Conflict`**; the frontend displays a warning banner and refreshes the queue.

---

## Sample Dataset Results

The repository includes a 20-invoice INR batch in `data/` plus a malformed test file (`data/invoices_malformed.csv`):

| Metric | Value | Notes |
| --- | --- | --- |
| Total Invoices Audited | **20** | Total AP Volume: **₹4,43,601** |
| Matched (`MATCHED`) | **17** (**85.0%**) | Volume: **₹3,98,851** (`89.9%` of volume) |
| Flagged Exceptions | **3** | Volume: **₹44,750** (`10.1%` of volume) |
| Exact Variance (`₹`) | **₹2,000.00** | `INV-0018`: billed ₹12,000 vs. PO/Payment ₹10,000 |
| Duplicate Invoice | **1** | `INV-0019` (₹14,250): duplicate of `INV-0005` on `PO-0005` |
| Missing PO / Vendor Alias | **1** | `INV-0020` (₹18,500): missing `po_id`, `'APEX Tech Private Limited'` vs. candidate `PO-0019` (`'Apex Tech Pvt Ltd'`) |
| Malformed CSV Quarantine Test | **4 / 4 quarantined** | Upload `data/invoices_malformed.csv` via the UI to verify quarantine handling |

---

## REST API Reference

Base URL: `http://localhost:8000` (interactive Swagger docs at `http://localhost:8000/docs`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check returning `{"status": "ok"}`. |
| `POST` | `/api/reconcile` | Runs 3-way reconciliation on default sample CSVs in `data/` (or specified filenames inside `data/`). Returns `kpis`, `counts`, `total_variance`, `matched_records`, `flagged_records`, and `quarantined_rows`. |
| `POST` | `/api/reconcile/upload` | Accepts optional multipart `UploadFile` fields (`po_file`, `invoice_file`, `payment_file`), falling back to default sample CSVs for any omitted file. Returns the exact same JSON shape as `/api/reconcile`. |
| `GET` | `/api/review-queue` | Returns all `PENDING` human-approval items joined with their current `ledger` row and `version`. |
| `POST` | `/api/review/{item_id}/approve` | Approves an item (`action_id`, `audit_log.id`, or `record_id`) using optimistic locking (`409 Conflict` on stale version), updates `audit_log`, and persists vendor aliases to `vendor_memory`. |
| `POST` | `/api/review/{item_id}/reject` | Rejects an item with optional `{"reason": "...", "expected_version": N}` using optimistic locking and logs the decision in `audit_log`. |
| `GET` | `/api/audit-log` | Returns `summary` counts (`APPROVED`, `REJECTED`, `PENDING`), full `audit_log`, and `vendor_memory`. |

---

## Project Structure

```text
auditpilot/
├── backend/
│   └── main.py                  # FastAPI REST bridge & custom CSV upload endpoint
├── core/
│   └── matcher.py               # Deterministic schema validator & 3-way AP matcher
├── data/
│   ├── purchase_orders.csv      # Sample POs (INR)
│   ├── invoices.csv             # Sample invoices (with variance, duplicate, missing PO)
│   ├── payments.csv             # Sample payments
│   └── invoices_malformed.csv   # Malformed test CSV for quarantine verification
├── db/
│   ├── init_db.py               # SQLite schema initializer
│   └── auditpilot.db            # SQLite database (ledger, audit_log, vendor_memory)
├── docs/
│   └── screenshots/             # README dashboard screenshots
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── layout.tsx       # Root dark theme, Geist fonts & Sidebar shell
│       │   ├── page.tsx         # Overview KPIs, AP Bento & custom CSV upload drawer
│       │   ├── approvals/       # Human Approval Queue with 409 conflict handling
│       │   └── reports/         # Final Report, audit_log, vendor_memory & CSV export
│       ├── components/
│       │   ├── Sidebar.tsx      # Navigation & live /api/health status indicator
│       │   └── ui/
│       │       └── finance-bento.tsx  # Pure DOM + SVG AP Reconciliation Bento grid
│       └── lib/
│           └── api.ts           # Typed FastAPI client & INR formatter
├── mcp_servers/
│   ├── fs_mcp.py                # Read-only Filesystem MCP server (port 8000)
│   └── sqlite_mcp.py            # SQLite Ledger & Vendor Memory MCP server (port 8001)
├── skills/
│   └── reconciliation/
│       └── SKILL.md             # Multi-role AP reconciliation workflow spec
└── requirements.txt             # Python dependencies
```

---

## Getting Started

### Prerequisites
- **Python 3.10+** (with `pip`)
- **Node.js 20+** (with `npm`)

### 1. Start the FastAPI Backend

```bash
pip install -r requirements.txt
# Optional: initialize an empty DB if db/auditpilot.db is missing
python3 db/init_db.py

python3 -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

Verify the API docs at **http://localhost:8000/docs**.

### 2. Start the Next.js Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** in your browser. The sidebar status dot turns **green** once `http://localhost:8000/api/health` responds.

### 3. (Optional) Standalone CLI / MCP Servers

Run the reconciliation engine directly on the sample batch and malformed test CSV:

```bash
python3 core/matcher.py
```

Or launch the standalone MCP servers (`fs_mcp` on port `8000`, `sqlite_mcp` on port `8001`):

```bash
python3 mcp_servers/fs_mcp.py
python3 mcp_servers/sqlite_mcp.py
```

> **Note:** `fs_mcp.py` and the FastAPI backend both default to port `8000`—run one at a time or specify a different `--port` for Uvicorn.

---

## Tech Stack

- **Backend:** Python, FastAPI, Uvicorn, Pydantic, SQLite (`BEGIN IMMEDIATE` optimistic locking), `decimal.Decimal`
- **Agent Tooling:** Model Context Protocol (`mcp[cli]`) Python SDK v2
- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, `Geist` / `Geist Mono`, pure DOM + SVG Bento visualizations (zero external chart dependencies)
