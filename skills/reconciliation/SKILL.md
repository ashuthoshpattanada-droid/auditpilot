---
name: auditpilot-reconciliation
description: Accounts payable (AP) 3-way reconciliation workflow for AuditPilot AI. Use when validating purchase order, invoice, and payment CSVs, running deterministic matching, checking vendor memory, or proposing human-approved ledger updates.
---

# AuditPilot AI — Accounts Payable Reconciliation

Execute AP reconciliation deterministically across three specialized sub-agent roles using `fs_mcp` (read-only CSV access) and `sqlite_mcp` (ledger, `vendor_memory`, and `audit_log`).

## Sub-Agent Roles

1. **Extractor (`fs_mcp`)**
   - List available files with `list_data_files` and inspect schemas/samples with `read_csv_preview`.
   - Normalize and verify column headers before matching. Never read paths outside `data/`.
2. **Matcher (`fs_mcp` + `sqlite_mcp`)**
   - Always call `run_batch_reconciliation` to compute `Decimal` totals, variances, duplicates, and missing references—**never perform mental math**.
   - Check `lookup_vendor_memory` when a vendor name does not match verbatim against the PO.
3. **Verifier (`sqlite_mcp`)**
   - Inspect every flagged exception (`VARIANCE`, `DUPLICATE`, `MISSING_REF_OR_AMBIGUOUS`).
   - Attach the supporting `evidence_id`, `old_value`, and `new_value`, then call `propose_ledger_change` to create a `PENDING` entry in `audit_log` and retrieve the record's current `version`.

## Strict Human-Approval Gate

- **NEVER** call `apply_approved_ledger_change` without explicit human approval.
- Before requesting approval, present the human reviewer with:
  - `action_id` and `record_id`
  - `old_value` and proposed `new_value`
  - `evidence_id` and human-readable reason
  - Current ledger `version` (for optimistic locking)
- Call `save_vendor_mapping` only after a human approves canonicalizing an unrecognized vendor name variation.

## Failure & Escalation Rules

- **Malformed CSVs:** Retry extraction once if transient; otherwise rely on `quarantined_rows` from `run_batch_reconciliation`—never crash the batch or coerce invalid amounts/dates.
- **Database Busy / Timeout:** Immediately stop all writes, do not retry destructive updates blindly, and mark the reconciliation run incomplete.
- **Stale Version or Ambiguous Match:** If `apply_approved_ledger_change` reports a version mismatch, or if a missing-PO invoice has no unambiguous candidate PO, abort writes and route directly to human review.
