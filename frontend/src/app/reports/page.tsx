"use client";

import * as React from "react";
import {
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Database,
} from "lucide-react";
import {
  getAuditLog,
  type AuditLogEntry,
  type AuditLogResponse,
} from "../../lib/api";

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadAuditCsv(rows: AuditLogEntry[]) {
  const headers = [
    "id",
    "action_id",
    "record_id",
    "action_type",
    "old_value",
    "new_value",
    "evidence_id",
    "decision",
    "decided_at",
  ];
  const lines = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((key) => escapeCsvCell(row[key as keyof AuditLogEntry]))
        .join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "auditpilot-audit-log.csv";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function DecisionBadge({ decision }: { decision: string }) {
  if (decision === "APPROVED") {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-400/15 border border-emerald-400/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
        APPROVED
      </span>
    );
  }
  if (decision === "REJECTED") {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-500/15 border border-rose-500/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
        REJECTED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#E8FF1F]/15 border border-[#E8FF1F]/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#E8FF1F]">
      {decision}
    </span>
  );
}

export default function ReportsPage() {
  const [data, setData] = React.useState<AuditLogResponse | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadReport = React.useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await getAuditLog();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch audit log."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    getAuditLog()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch audit log."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen w-full bg-black px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-[28px] font-bold tracking-tight text-white">
                Final Report
              </h1>
              <span className="font-mono text-[13px] text-white/45">
                Audit trail &amp; vendor memory
              </span>
            </div>
            <p className="mt-1 text-sm text-white/50">
              Live snapshot from{" "}
              <code className="font-mono text-white/75">/api/audit-log</code>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadReport(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.12] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => data && downloadAuditCsv(data.audit_log)}
              disabled={!data || data.audit_log.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#E8FF1F] px-5 py-2 text-xs font-semibold text-[#0b0b0c] transition-all hover:bg-[#f2ff66] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <div className="font-medium text-rose-100">
                Could not load Final Report
              </div>
              <div className="mt-0.5 font-mono text-xs text-rose-200/80">
                {error}
              </div>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !data && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-[28px] border border-white/10 bg-white/[0.05]"
              />
            ))}
          </div>
        )}

        {data && (
          <>
            {/* Summary Count Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-[28px] border border-emerald-400/25 bg-emerald-400/[0.08] p-5 backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11.5px] font-semibold uppercase tracking-wider text-emerald-300/85">
                    APPROVED
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-3 text-[42px] font-extralight leading-none tracking-tight text-white tabular-nums">
                  {data.summary.APPROVED}
                </div>
              </div>

              <div className="rounded-[28px] border border-rose-500/25 bg-rose-500/[0.08] p-5 backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11.5px] font-semibold uppercase tracking-wider text-rose-300/85">
                    REJECTED
                  </span>
                  <XCircle className="h-4 w-4 text-rose-400" />
                </div>
                <div className="mt-3 text-[42px] font-extralight leading-none tracking-tight text-white tabular-nums">
                  {data.summary.REJECTED}
                </div>
              </div>

              <div className="rounded-[28px] border border-[#E8FF1F]/30 bg-[#E8FF1F]/[0.08] p-5 backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11.5px] font-semibold uppercase tracking-wider text-[#E8FF1F]">
                    PENDING
                  </span>
                  <Clock className="h-4 w-4 text-[#E8FF1F]" />
                </div>
                <div className="mt-3 text-[42px] font-extralight leading-none tracking-tight text-white tabular-nums">
                  {data.summary.PENDING}
                </div>
              </div>
            </div>

            {/* audit_log Table */}
            <section className="rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-5 sm:p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    <code className="font-mono text-base text-white/90">
                      audit_log
                    </code>
                  </h2>
                  <p className="text-xs text-white/45">
                    {data.audit_log.length} recorded decision
                    {data.audit_log.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 font-mono text-[11px] uppercase tracking-wider text-white/45">
                      <th className="pb-3 pr-4">Action ID</th>
                      <th className="pb-3 pr-4">Record</th>
                      <th className="pb-3 pr-4">Type</th>
                      <th className="pb-3 pr-4">Old Value</th>
                      <th className="pb-3 pr-4">New Value</th>
                      <th className="pb-3 pr-4">Evidence</th>
                      <th className="pb-3 pr-4">Decision</th>
                      <th className="pb-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">
                    {data.audit_log.map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-white/[0.03]"
                      >
                        <td className="py-3 pr-4 font-mono text-xs font-medium text-white whitespace-nowrap">
                          {row.action_id}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-white/65">
                          #{row.record_id ?? "—"}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-white/75 whitespace-nowrap">
                          {row.action_type}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-rose-200/85 max-w-[200px] break-words">
                          {row.old_value ?? "—"}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-emerald-200/85 max-w-[220px] break-words">
                          {row.new_value ?? "—"}
                        </td>
                        <td className="py-3 pr-4 font-mono text-[11px] text-white/55">
                          {row.evidence_id ?? "—"}
                        </td>
                        <td className="py-3 pr-4">
                          <DecisionBadge decision={row.decision} />
                        </td>
                        <td className="py-3 font-mono text-[11px] text-white/45 whitespace-nowrap">
                          {row.decided_at ?? "—"}
                        </td>
                      </tr>
                    ))}
                    {data.audit_log.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-8 text-center font-mono text-xs text-white/40"
                        >
                          No entries in audit_log yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* vendor_memory Table */}
            <section className="rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-5 sm:p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#A9B2FF]/30 bg-[#A9B2FF]/15 text-[#A9B2FF]">
                  <Database className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    <code className="font-mono text-base text-white/90">
                      vendor_memory
                    </code>
                  </h2>
                  <p className="text-xs text-white/45">
                    {data.vendor_memory.length} approved canonical mapping
                    {data.vendor_memory.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 font-mono text-[11px] uppercase tracking-wider text-white/45">
                      <th className="pb-3 pr-4">ID</th>
                      <th className="pb-3 pr-4">Raw Vendor Name</th>
                      <th className="pb-3 pr-4">Canonical ID</th>
                      <th className="pb-3 pr-4">Canonical Vendor Name</th>
                      <th className="pb-3 pr-4">Approved By</th>
                      <th className="pb-3">Approved At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">
                    {data.vendor_memory.map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-white/[0.03]"
                      >
                        <td className="py-3 pr-4 font-mono text-xs text-white/55">
                          #{row.id}
                        </td>
                        <td className="py-3 pr-4 text-[13px] text-rose-200/90">
                          {row.raw_vendor_name}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-[#A9B2FF]">
                          {row.canonical_vendor_id}
                        </td>
                        <td className="py-3 pr-4 text-[13px] font-medium text-emerald-200">
                          {row.canonical_vendor_name}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-white/65">
                          {row.approved_by ?? "—"}
                        </td>
                        <td className="py-3 font-mono text-[11px] text-white/45 whitespace-nowrap">
                          {row.approved_at ?? "—"}
                        </td>
                      </tr>
                    ))}
                    {data.vendor_memory.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center font-mono text-xs text-white/40"
                        >
                          No learned vendor aliases yet. Approving a vendor
                          variation in the Approval Queue will persist it here.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
