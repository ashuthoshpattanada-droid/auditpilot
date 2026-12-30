"use client";

import * as React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Check,
  X,
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
} from "lucide-react";
import {
  ApiError,
  approveItem,
  formatINR,
  getReviewQueue,
  rejectItem,
  type ReviewItem,
} from "../../lib/api";

function ActionTypeBadge({ type }: { type: string }) {
  if (type === "VARIANCE") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#E8FF1F]/15 border border-[#E8FF1F]/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#E8FF1F]">
        VARIANCE
      </span>
    );
  }
  if (type === "DUPLICATE") {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-500/15 border border-rose-500/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
        DUPLICATE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#A9B2FF]/15 border border-[#A9B2FF]/35 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#A9B2FF]">
      {type}
    </span>
  );
}

interface NoticeBanner {
  kind: "success" | "conflict" | "error";
  title: string;
  message: string;
}

export default function ApprovalsPage() {
  const [items, setItems] = React.useState<ReviewItem[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = React.useState<boolean>(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [reasons, setReasons] = React.useState<Record<string, string>>({});
  const [notice, setNotice] = React.useState<NoticeBanner | null>(null);

  const fetchQueue = React.useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await getReviewQueue();
      setItems(data.items);
    } catch (err) {
      setNotice({
        kind: "error",
        title: "Failed to load review queue",
        message:
          err instanceof Error ? err.message : "Could not reach backend API.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    getReviewQueue()
      .then((data) => {
        if (!cancelled) setItems(data.items);
      })
      .catch((err) => {
        if (cancelled) return;
        setNotice({
          kind: "error",
          title: "Failed to load review queue",
          message:
            err instanceof Error ? err.message : "Could not reach backend API.",
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleApprove(item: ReviewItem) {
    setBusyId(item.action_id);
    setNotice(null);
    try {
      const res = await approveItem(item.action_id, {
        expected_version: item.version ?? undefined,
      });
      setItems((prev) => prev.filter((i) => i.action_id !== item.action_id));
      const aliasSaved =
        res.vendor_memory && "raw_vendor_name" in res.vendor_memory
          ? ` Saved vendor alias '${res.vendor_memory.raw_vendor_name}' → '${res.vendor_memory.canonical_vendor_name}'.`
          : "";
      setNotice({
        kind: "success",
        title: `Approved ${item.action_id}`,
        message: `Ledger record #${item.record_id} (${item.invoice_id ?? "N/A"}) marked APPROVED with optimistic lock.${aliasSaved}`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.isConflict) {
        setNotice({
          kind: "conflict",
          title: "Optimistic Lock Conflict (409)",
          message: `${err.detail} The review queue has been refreshed so you can inspect the latest version.`,
        });
        await fetchQueue(true);
      } else {
        setNotice({
          kind: "error",
          title: `Failed to approve ${item.action_id}`,
          message: err instanceof Error ? err.message : "Unexpected error.",
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(item: ReviewItem) {
    setBusyId(item.action_id);
    setNotice(null);
    const reason = reasons[item.action_id]?.trim() || undefined;
    try {
      await rejectItem(item.action_id, reason, item.version ?? undefined);
      setItems((prev) => prev.filter((i) => i.action_id !== item.action_id));
      setReasons((prev) => {
        const next = { ...prev };
        delete next[item.action_id];
        return next;
      });
      setNotice({
        kind: "success",
        title: `Rejected ${item.action_id}`,
        message: `Ledger record #${item.record_id} (${item.invoice_id ?? "N/A"}) marked REJECTED${
          reason ? ` (${reason})` : ""
        } and logged to audit_log.`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.isConflict) {
        setNotice({
          kind: "conflict",
          title: "Optimistic Lock Conflict (409)",
          message: `${err.detail} The review queue has been refreshed so you can inspect the latest version.`,
        });
        await fetchQueue(true);
      } else {
        setNotice({
          kind: "error",
          title: `Failed to reject ${item.action_id}`,
          message: err instanceof Error ? err.message : "Unexpected error.",
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen w-full bg-black px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-[28px] font-bold tracking-tight text-white">
                Approval Queue
              </h1>
              <span className="font-mono text-[13px] text-white/45">
                {items.length} pending human review
              </span>
            </div>
            <p className="mt-1 text-sm text-white/50">
              Optimistic-locked SQLite proposals from{" "}
              <code className="font-mono text-white/75">/api/review-queue</code>
            </p>
          </div>

          <button
            type="button"
            onClick={() => void fetchQueue(true)}
            disabled={refreshing || loading}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.12] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>Refresh Queue</span>
          </button>
        </div>

        {/* Toast / Banner */}
        {notice && (
          <div
            role="alert"
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
              notice.kind === "conflict"
                ? "border-amber-400/45 bg-amber-400/12 text-amber-100"
                : notice.kind === "success"
                  ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-100"
                  : "border-rose-500/35 bg-rose-500/10 text-rose-100"
            }`}
          >
            {notice.kind === "conflict" ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            ) : notice.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            ) : (
              <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            )}
            <div className="flex-1">
              <div className="font-semibold">{notice.title}</div>
              <div className="mt-0.5 text-xs opacity-85">{notice.message}</div>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="rounded-lg p-1 opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-[28px] border border-white/10 bg-white/[0.05]"
              />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && items.length === 0 && (
          <section className="rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-10 text-center backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E8FF1F]/30 bg-[#E8FF1F]/15 text-[#E8FF1F]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold text-white">
              All review items resolved
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-white/50">
              There are currently zero <code className="font-mono text-white/75">PENDING</code>{" "}
              entries awaiting human sign-off in SQLite.
            </p>
            <Link
              href="/reports"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#0b0b0c] transition-colors hover:bg-white/90"
            >
              <span>View Final Report &amp; Audit Log</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        )}

        {/* Pending Review Cards */}
        {!loading && items.length > 0 && (
          <div className="space-y-4">
            {items.map((item) => {
              const isBusy = busyId === item.action_id;
              return (
                <article
                  key={item.action_id}
                  className="rounded-[28px] border border-white/[0.12] bg-white/[0.06] p-5 sm:p-6 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                >
                  {/* Card Header */}
                  <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <ActionTypeBadge type={item.action_type} />
                        <span className="font-mono text-xs font-semibold text-white">
                          {item.action_id}
                        </span>
                        <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] text-white/60">
                          Ledger #{item.record_id} · v{item.version ?? 1}
                        </span>
                      </div>
                      <h2 className="text-lg font-semibold tracking-tight text-white">
                        {item.invoice_id ?? "Unknown Invoice"} —{" "}
                        <span className="text-white/80">
                          {item.vendor_name ?? "Unknown Vendor"}
                        </span>
                      </h2>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-white/50">
                        <span>PO: {item.po_id ?? "MISSING"}</span>
                        <span>Payment: {item.payment_id ?? "MISSING"}</span>
                        <span>Vendor ID: {item.vendor_id ?? "—"}</span>
                      </div>
                    </div>

                    {/* Amounts in INR */}
                    <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-black/40 px-4 py-2.5 text-right font-mono">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-white/40">
                          Expected
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-white/80 tabular-nums">
                          {formatINR(item.expected_amount)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-white/40">
                          Billed
                        </div>
                        <div className="mt-0.5 text-xs font-semibold text-[#E8FF1F] tabular-nums">
                          {formatINR(item.billed_amount)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-white/40">
                          Paid
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-white/80 tabular-nums">
                          {formatINR(item.paid_amount)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Old vs Proposed SQLite Diff */}
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
                    <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.07] p-3.5">
                      <div className="mb-1 font-mono text-[10.5px] uppercase tracking-wider text-rose-300/80">
                        Current (Old Value)
                      </div>
                      <div className="break-words font-mono text-xs text-rose-100">
                        {item.old_value ?? "—"}
                      </div>
                    </div>

                    <div className="hidden md:flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/60">
                      <ArrowRight className="h-4 w-4" />
                    </div>

                    <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.07] p-3.5">
                      <div className="mb-1 font-mono text-[10.5px] uppercase tracking-wider text-emerald-300/80">
                        Proposed SQLite Change
                      </div>
                      <div className="break-words font-mono text-xs text-emerald-100">
                        {item.new_value ?? "—"}
                      </div>
                    </div>
                  </div>

                  {/* Evidence + Actions */}
                  <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 font-mono text-[11px] text-white/65">
                      <FileSearch className="h-3.5 w-3.5 text-[#A9B2FF]" />
                      <span>Evidence: {item.evidence_id ?? "None"}</span>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={reasons[item.action_id] ?? ""}
                        onChange={(e) =>
                          setReasons((prev) => ({
                            ...prev,
                            [item.action_id]: e.target.value,
                          }))
                        }
                        placeholder="Optional rejection reason…"
                        disabled={isBusy}
                        className="w-full rounded-full border border-white/15 bg-black/50 px-4 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#E8FF1F]/60 focus:outline-none sm:w-60 disabled:opacity-50"
                      />

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleReject(item)}
                          disabled={isBusy}
                          className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleApprove(item)}
                          disabled={isBusy}
                          className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#E8FF1F] px-5 py-2 text-xs font-semibold text-[#0b0b0c] transition-all hover:bg-[#f2ff66] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          {isBusy ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>{isBusy ? "Saving…" : "Approve"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
