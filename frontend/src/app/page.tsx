"use client";

import * as React from "react";
import Link from "next/link";
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  IndianRupee,
  ArrowRight,
  AlertCircle,
  Upload,
  FileSpreadsheet,
  RotateCcw,
  X,
} from "lucide-react";
import {
  FinanceBento,
  type AuditBentoData,
  type ExceptionCategory,
  type FlaggedQueuePreview,
  type StreamPoint,
  type VendorExposureItem,
  type VolumeBucket,
} from "../components/ui/finance-bento";
import {
  formatINR,
  getAuditLog,
  getReviewQueue,
  runReconcile,
  runReconcileUpload,
  type AuditSummaryCounts,
  type ReconcileResponse,
  type ReconciliationRecord,
  type ReviewItem,
} from "../lib/api";

function parseAmount(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function sortByInvoiceId(records: ReconciliationRecord[]): ReconciliationRecord[] {
  return [...records].sort((a, b) => a.invoice_id.localeCompare(b.invoice_id));
}

function buildAuditBentoData(
  reconcile: ReconcileResponse,
  auditSummary: AuditSummaryCounts,
  reviewItems: ReviewItem[]
): AuditBentoData {
  const matched = reconcile.matched_records;
  const flagged = reconcile.flagged_records;
  const orderedAll = sortByInvoiceId([...matched, ...flagged]);

  const matchedAmountInr = matched.reduce(
    (sum, r) => sum + parseAmount(r.billed_amount),
    0
  );
  const flaggedAmountInr = flagged.reduce(
    (sum, r) => sum + parseAmount(r.billed_amount),
    0
  );
  const totalVolumeInr = matchedAmountInr + flaggedAmountInr;
  const totalVarianceInr = Math.max(0, reconcile.kpis.total_variance_inr);
  const varianceItemCount = flagged.filter((r) => r.status === "VARIANCE").length;

  // Cumulative stream points ordered by invoice ID across the real batch.
  const stream: StreamPoint[] = orderedAll.map((_, idx) => {
    const slice = orderedAll.slice(0, idx + 1);
    const m = slice
      .filter((r) => r.status === "MATCHED")
      .reduce((sum, r) => sum + parseAmount(r.billed_amount), 0);
    const f = slice
      .filter((r) => r.status !== "MATCHED")
      .reduce((sum, r) => sum + parseAmount(r.billed_amount), 0);
    const v = slice.reduce(
      (sum, r) => sum + Math.abs(parseAmount(r.variance)),
      0
    );
    return {
      label: orderedAll[idx].invoice_id,
      matched: m,
      variance: v,
      flagged: f,
    };
  });

  // Top 3 real pending items from /api/review-queue.
  const flaggedQueue: FlaggedQueuePreview[] = reviewItems.slice(0, 3).map((item) => {
    const poStatus = item.po_id
      ? `${item.action_type} · ${item.po_id}`
      : `${item.action_type === "MISSING_REF_OR_AMBIGUOUS" ? "MISSING PO" : item.action_type} · ${item.vendor_id ?? "Review"}`;
    return {
      invoiceId: item.invoice_id ?? `REC-${item.record_id}`,
      actionType: item.action_type,
      poStatus,
      amount: parseAmount(item.billed_amount ?? item.expected_amount),
    };
  });

  // 5 chronological invoice buckets for Matched vs. Flagged Volume waves.
  const bucketCount = Math.min(5, Math.max(1, orderedAll.length));
  const volumeBuckets: VolumeBucket[] = Array.from(
    { length: bucketCount },
    (_, idx) => {
      const start = Math.floor((idx * orderedAll.length) / bucketCount);
      const end = Math.max(
        start + 1,
        Math.floor(((idx + 1) * orderedAll.length) / bucketCount)
      );
      const slice = orderedAll.slice(start, end);
      const firstId = slice[0]?.invoice_id ?? `B${idx + 1}`;
      const lastId = slice[slice.length - 1]?.invoice_id ?? firstId;
      return {
        label: `B${idx + 1}`,
        rangeLabel: firstId === lastId ? firstId : `${firstId}–${lastId}`,
        matched: slice
          .filter((r) => r.status === "MATCHED")
          .reduce((sum, r) => sum + parseAmount(r.billed_amount), 0),
        flagged: slice
          .filter((r) => r.status !== "MATCHED")
          .reduce((sum, r) => sum + parseAmount(r.billed_amount), 0),
        variance: slice.reduce(
          (sum, r) => sum + Math.abs(parseAmount(r.variance)),
          0
        ),
      };
    }
  );

  // Exception Breakdown: Variance, Duplicate, Missing Ref.
  const categoryDefs = [
    { key: "VARIANCE", name: "Variance", shortCode: "VAR" },
    { key: "DUPLICATE", name: "Duplicate", shortCode: "DUP" },
    { key: "MISSING_REF_OR_AMBIGUOUS", name: "Missing Ref", shortCode: "REF" },
  ];
  const flaggedDenom = flaggedAmountInr > 0 ? flaggedAmountInr : 1;
  const exceptions: ExceptionCategory[] = categoryDefs.map((cat) => {
    const group = flagged.filter((r) => r.status === cat.key);
    const amount = group.reduce(
      (sum, r) => sum + parseAmount(r.billed_amount),
      0
    );
    const sparkValues =
      group.length > 0
        ? [
            ...group.map((r) => parseAmount(r.expected_amount)),
            ...group.map((r) => parseAmount(r.billed_amount)),
          ]
        : [0, 0];
    return {
      key: cat.key,
      name: cat.name,
      shortCode: cat.shortCode,
      count: group.length,
      amount,
      share: flaggedAmountInr > 0 ? amount / flaggedDenom : 0,
      sparkValues,
    };
  });

  // Aggregate real vendor exposure sorted descending by billed INR amount.
  const vendorMap = new Map<string, VendorExposureItem>();
  for (const rec of orderedAll) {
    const id = rec.vendor_id || "UNKNOWN";
    const existing = vendorMap.get(id) ?? {
      vendorId: id,
      vendorName: rec.vendor_name,
      billedAmount: 0,
      matchedCount: 0,
      flaggedCount: 0,
    };
    existing.billedAmount += parseAmount(rec.billed_amount);
    if (rec.status === "MATCHED") existing.matchedCount += 1;
    else existing.flaggedCount += 1;
    vendorMap.set(id, existing);
  }
  const vendorExposure = Array.from(vendorMap.values())
    .sort((a, b) => b.billedAmount - a.billedAmount)
    .slice(0, 5);

  const resolvedCount = auditSummary.APPROVED + auditSummary.REJECTED;
  const totalQueueCount = resolvedCount + auditSummary.PENDING;

  return {
    totalInvoices: reconcile.kpis.matched_count + reconcile.kpis.flagged_count,
    matchedCount: reconcile.kpis.matched_count,
    flaggedCount: reconcile.kpis.flagged_count,
    quarantinedCount: reconcile.kpis.quarantined_count,
    totalVolumeInr,
    matchedAmountInr,
    flaggedAmountInr,
    totalVarianceInr,
    varianceItemCount,
    pendingCount: reviewItems.length,
    resolvedCount,
    totalQueueCount,
    stream,
    flaggedQueue,
    volumeBuckets,
    exceptions,
    vendorExposure,
  };
}

function StatusBadge({ status }: { status: string }) {
  if (status === "MATCHED") {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
        MATCHED
      </span>
    );
  }
  if (status === "VARIANCE") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#E8FF1F]/15 border border-[#E8FF1F]/35 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#E8FF1F]">
        VARIANCE
      </span>
    );
  }
  if (status === "DUPLICATE") {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-500/15 border border-rose-500/35 px-2.5 py-0.5 font-mono text-[11px] font-medium text-rose-300">
        DUPLICATE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-amber-400/15 border border-amber-400/35 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-300">
      {status}
    </span>
  );
}

export default function OverviewPage() {
  const [reconcile, setReconcile] = React.useState<ReconcileResponse | null>(
    null
  );
  const [auditSummary, setAuditSummary] = React.useState<AuditSummaryCounts>({
    APPROVED: 0,
    REJECTED: 0,
    PENDING: 0,
  });
  const [reviewItems, setReviewItems] = React.useState<ReviewItem[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [running, setRunning] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = React.useState<string>("");
  const [tableTab, setTableTab] = React.useState<"flagged" | "matched" | "all">(
    "flagged"
  );
  const [drawerOpen, setDrawerOpen] = React.useState<boolean>(false);
  const [customFiles, setCustomFiles] = React.useState<{
    po?: File;
    invoice?: File;
    payment?: File;
  }>({});
  const [activeSourceLabel, setActiveSourceLabel] = React.useState<string>(
    "Default Sample CSVs"
  );
  const poInputRef = React.useRef<HTMLInputElement>(null);
  const invoiceInputRef = React.useRef<HTMLInputElement>(null);
  const paymentInputRef = React.useRef<HTMLInputElement>(null);

  const hasCustomFiles = Boolean(
    customFiles.po || customFiles.invoice || customFiles.payment
  );

  const executeReconcile = React.useCallback(
    async (overrideFiles?: { po?: File; invoice?: File; payment?: File }) => {
      const filesToUse = overrideFiles ?? customFiles;
      const usingCustom = Boolean(
        filesToUse.po || filesToUse.invoice || filesToUse.payment
      );
      setRunning(true);
      setError(null);
      try {
        const [recRes, auditRes, queueRes] = await Promise.all([
          usingCustom ? runReconcileUpload(filesToUse) : runReconcile(),
          getAuditLog(),
          getReviewQueue(),
        ]);
        setReconcile(recRes);
        setAuditSummary(auditRes.summary);
        setReviewItems(queueRes.items);
        if (usingCustom) {
          const names = [
            filesToUse.po && `PO: ${filesToUse.po.name}`,
            filesToUse.invoice && `INV: ${filesToUse.invoice.name}`,
            filesToUse.payment && `PAY: ${filesToUse.payment.name}`,
          ].filter(Boolean);
          setActiveSourceLabel(`Custom (${names.join(", ")})`);
        } else {
          setActiveSourceLabel("Default Sample CSVs");
        }
        setLastUpdated(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load reconciliation data."
        );
      } finally {
        setRunning(false);
      }
    },
    [customFiles]
  );

  const handleResetDefaults = React.useCallback(async () => {
    setCustomFiles({});
    if (poInputRef.current) poInputRef.current.value = "";
    if (invoiceInputRef.current) invoiceInputRef.current.value = "";
    if (paymentInputRef.current) paymentInputRef.current.value = "";
    await executeReconcile({});
  }, [executeReconcile]);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([runReconcile(), getAuditLog(), getReviewQueue()])
      .then(([recRes, auditRes, queueRes]) => {
        if (cancelled) return;
        setReconcile(recRes);
        setAuditSummary(auditRes.summary);
        setReviewItems(queueRes.items);
        setLastUpdated(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load reconciliation data."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const bentoData = React.useMemo(() => {
    if (!reconcile) return null;
    return buildAuditBentoData(reconcile, auditSummary, reviewItems);
  }, [reconcile, auditSummary, reviewItems]);

  const rows: ReconciliationRecord[] = React.useMemo(() => {
    if (!reconcile) return [];
    if (tableTab === "flagged") return reconcile.flagged_records;
    if (tableTab === "matched") return reconcile.matched_records;
    return [...reconcile.flagged_records, ...reconcile.matched_records];
  }, [reconcile, tableTab]);

  return (
    <div className="min-h-screen w-full bg-black px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-[28px] font-bold tracking-tight text-white">
                AuditPilot Overview
              </h1>
              <span className="text-[13px] font-medium text-white/40 font-mono">
                {lastUpdated
                  ? `Reconciled at ${lastUpdated}`
                  : "Live FastAPI reconciliation"}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-xs">
              <span className="inline-flex items-center gap-1.5 text-white/65">
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#E8FF1F]" />
                <span>Using: {activeSourceLabel}</span>
              </span>
              {(hasCustomFiles || activeSourceLabel !== "Default Sample CSVs") && (
                <button
                  type="button"
                  onClick={() => void handleResetDefaults()}
                  disabled={running || loading}
                  className="inline-flex items-center gap-1 text-[#A9B2FF] underline-offset-2 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset to Default CSVs</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              className={`inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${
                drawerOpen || hasCustomFiles
                  ? "border-white/25 bg-white/[0.12] text-white"
                  : "border-white/15 bg-white/[0.06] text-white/80 hover:bg-white/[0.1] hover:text-white"
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Custom CSVs</span>
              {hasCustomFiles && (
                <span className="ml-0.5 rounded-full bg-[#E8FF1F] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0b0b0c]">
                  {[customFiles.po, customFiles.invoice, customFiles.payment].filter(Boolean).length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void executeReconcile()}
              disabled={running || loading}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#E8FF1F] px-5 py-2.5 text-[13px] font-semibold text-[#0b0b0c] transition-all hover:bg-[#f2ff66] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 shadow-[0_0_24px_-8px_rgba(232,255,31,0.55)] cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${running || loading ? "animate-spin" : ""}`}
              />
              <span>{running ? "Reconciling…" : "Run Reconciliation"}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Custom CSV Upload Drawer */}
        {drawerOpen && (
          <section className="rounded-[24px] border border-white/[0.12] bg-white/[0.05] p-4 sm:p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Custom Batch CSVs (Optional)
                </h2>
                <p className="text-xs text-white/45">
                  Any omitted file automatically falls back to the default sample CSV in{" "}
                  <code className="font-mono text-white/70">data/</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close upload drawer"
                className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {(
                [
                  {
                    key: "po",
                    label: "PO CSV",
                    fallback: "purchase_orders.csv",
                    ref: poInputRef,
                  },
                  {
                    key: "invoice",
                    label: "Invoice CSV",
                    fallback: "invoices.csv",
                    ref: invoiceInputRef,
                  },
                  {
                    key: "payment",
                    label: "Payment CSV",
                    fallback: "payments.csv",
                    ref: paymentInputRef,
                  },
                ] as const
              ).map(({ key, label, fallback, ref }) => {
                const selected = customFiles[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl border border-white/10 bg-black/40 p-3.5"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <label
                        htmlFor={`csv-${key}`}
                        className="font-mono text-[11px] font-semibold uppercase tracking-wider text-white/65"
                      >
                        {label}
                      </label>
                      {selected && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomFiles((prev) => ({
                              ...prev,
                              [key]: undefined,
                            }));
                            if (ref.current) ref.current.value = "";
                          }}
                          className="font-mono text-[10px] text-rose-300 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      ref={ref}
                      id={`csv-${key}`}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        setCustomFiles((prev) => ({
                          ...prev,
                          [key]: file,
                        }));
                      }}
                      className="block w-full text-xs text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/12 file:px-3 file:py-1.5 file:font-mono file:text-[11px] file:font-medium file:text-white hover:file:bg-white/20 file:cursor-pointer cursor-pointer"
                    />
                    <div className="mt-2 truncate font-mono text-[10.5px] text-white/40">
                      {selected
                        ? `Selected: ${selected.name}`
                        : `Fallback: ${fallback}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Error Banner */}
        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div className="flex-1">
              <p className="font-medium text-rose-100">Backend Connection Error</p>
              <p className="mt-0.5 text-rose-200/80 font-mono text-xs">{error}</p>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !reconcile && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-[28px] border border-white/10 bg-white/[0.05]"
              />
            ))}
          </div>
        )}

        {reconcile && bentoData && (
          <>
            {/* Real Reconciliation KPI Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-white/55">
                    Matched
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-[40px] font-extralight leading-none tracking-tight text-white tabular-nums">
                    {reconcile.kpis.matched_count}
                  </span>
                  <span className="font-mono text-xs text-white/45">
                    / {reconcile.kpis.total_records} rows
                  </span>
                </div>
                <div className="mt-2 font-mono text-[11.5px] text-emerald-300/90">
                  3-way PO · INV · PAY verified
                </div>
              </div>

              <div className="rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-white/55">
                    Flagged Exceptions
                  </span>
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-[40px] font-extralight leading-none tracking-tight text-white tabular-nums">
                    {reconcile.kpis.flagged_count}
                  </span>
                  <span className="font-mono text-xs text-white/45">
                    {reconcile.kpis.quarantined_count} quarantined
                  </span>
                </div>
                <div className="mt-2 font-mono text-[11.5px] text-rose-300/90">
                  Requires deterministic review
                </div>
              </div>

              <div className="rounded-[28px] bg-[#E8FF1F] p-5 text-[#0b0b0c] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-black/60">
                    Total Variance (₹)
                  </span>
                  <IndianRupee className="h-4 w-4 text-black/70" />
                </div>
                <div className="mt-3 text-[34px] font-light leading-none tracking-tight tabular-nums">
                  {formatINR(reconcile.kpis.total_variance_inr)}
                </div>
                <div className="mt-2 font-mono text-[11.5px] font-medium text-black/65">
                  Exact Decimal delta in INR
                </div>
              </div>

              <Link
                href="/approvals"
                className="group rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-colors hover:border-[#E8FF1F]/40 hover:bg-white/[0.09]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-white/55">
                    Pending Approvals
                  </span>
                  <ShieldAlert className="h-4 w-4 text-[#E8FF1F]" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-[40px] font-extralight leading-none tracking-tight text-white tabular-nums">
                    {auditSummary.PENDING}
                  </span>
                  <span className="font-mono text-xs text-white/45">
                    {auditSummary.APPROVED} approved · {auditSummary.REJECTED}{" "}
                    rejected
                  </span>
                </div>
                <div className="mt-2 inline-flex items-center gap-1 font-mono text-[11.5px] text-[#E8FF1F]">
                  <span>Open Approval Queue</span>
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            </div>

            {/* AuditPilot AP Bento Grid */}
            <div className="-mx-4 sm:-mx-6">
              <FinanceBento
                className="mx-auto max-w-[1320px]"
                data={bentoData}
                title="AP Reconciliation Bento"
                subtitle={`${bentoData.matchedCount} matched · ${bentoData.flaggedCount} flagged`}
              />
            </div>

            {/* Matched & Flagged Records Table */}
            <section className="rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-5 sm:p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    Reconciliation Results
                  </h2>
                  <p className="text-xs text-white/45">
                    Live output from{" "}
                    <code className="font-mono text-white/70">
                      {activeSourceLabel === "Default Sample CSVs"
                        ? "POST /api/reconcile"
                        : "POST /api/reconcile/upload"}
                    </code>
                  </p>
                </div>
                <div className="inline-flex rounded-[14px] border border-white/12 bg-white/[0.06] p-1">
                  {(
                    [
                      [
                        "flagged",
                        `Flagged (${reconcile.flagged_records.length})`,
                      ],
                      [
                        "matched",
                        `Matched (${reconcile.matched_records.length})`,
                      ],
                      [
                        "all",
                        `All (${reconcile.flagged_records.length + reconcile.matched_records.length})`,
                      ],
                    ] as const
                  ).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setTableTab(tab)}
                      className={`rounded-[10px] px-3 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                        tableTab === tab
                          ? "bg-white text-[#0b0b0c]"
                          : "text-white/60 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-mono uppercase tracking-wider text-white/45">
                      <th className="pb-3 pr-4">Invoice</th>
                      <th className="pb-3 pr-4">PO / Payment</th>
                      <th className="pb-3 pr-4">Vendor</th>
                      <th className="pb-3 pr-4 text-right">Expected</th>
                      <th className="pb-3 pr-4 text-right">Billed</th>
                      <th className="pb-3 pr-4 text-right">Paid</th>
                      <th className="pb-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">
                    {rows.map((rec) => (
                      <tr
                        key={`${rec.status}-${rec.invoice_id}`}
                        className="transition-colors hover:bg-white/[0.03]"
                      >
                        <td className="py-3 pr-4 font-mono text-xs font-medium text-white">
                          {rec.invoice_id}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-white/65">
                          <div>{rec.po_id ?? "—"}</div>
                          <div className="text-[11px] text-white/40">
                            {rec.payment_id ?? "No payment"}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="text-[13px] font-medium text-white">
                            {rec.vendor_name}
                          </div>
                          {rec.reason && (
                            <div className="mt-0.5 max-w-md text-[11.5px] text-white/45">
                              {rec.reason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs text-white/70 tabular-nums">
                          {formatINR(rec.expected_amount)}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs text-white tabular-nums">
                          {formatINR(rec.billed_amount)}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs text-white/70 tabular-nums">
                          {formatINR(rec.paid_amount)}
                        </td>
                        <td className="py-3">
                          <StatusBadge status={rec.status} />
                        </td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center font-mono text-xs text-white/40"
                        >
                          No records in this view.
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
