const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly isConflict: boolean;
  readonly detail: string;

  constructor(status: number, detail: string) {
    const message =
      status === 409
        ? `Conflict (409): ${detail}`
        : `Request failed (${status}): ${detail}`;
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isConflict = status === 409;
    this.detail = detail;
  }
}

export interface HealthResponse {
  status: string;
}

export interface ReconcileKpis {
  total_records: number;
  matched_count: number;
  flagged_count: number;
  quarantined_count: number;
  total_variance_inr: number;
  pending_approvals_count: number;
}

export interface ReconciliationRecord {
  status: string;
  invoice_id: string;
  po_id: string | null;
  payment_id: string | null;
  vendor_id: string;
  vendor_name: string;
  expected_amount: string | null;
  billed_amount: string | null;
  paid_amount: string | null;
  variance?: string;
  currency: string;
  evidence_id?: string;
  old_value?: string | null;
  new_value?: string | null;
  reason?: string;
  resolved_via_vendor_memory?: boolean;
}

export interface QuarantinedRow {
  source_file: string;
  row_number: number;
  reason: string;
  raw_row: Record<string, string | null>;
}

export interface ReconcileResponse {
  kpis: ReconcileKpis;
  counts: {
    total: number;
    matched: number;
    flagged: number;
    quarantined: number;
  };
  total_variance: number;
  matched_records: ReconciliationRecord[];
  flagged_records: ReconciliationRecord[];
  quarantined_rows: QuarantinedRow[];
}

export interface ReviewItem {
  item_id: string;
  audit_id: number;
  action_id: string;
  record_id: string;
  action_type: string;
  old_value: string | null;
  new_value: string | null;
  evidence_id: string | null;
  decision: string;
  decided_at: string | null;
  ledger_id: number | null;
  po_id: string | null;
  invoice_id: string | null;
  payment_id: string | null;
  vendor_id: string | null;
  vendor_name: string | null;
  expected_amount: number | null;
  billed_amount: number | null;
  paid_amount: number | null;
  ledger_status: string | null;
  version: number | null;
  updated_at: string | null;
}

export interface ReviewQueueResponse {
  count: number;
  items: ReviewItem[];
}

export interface ApprovePayload {
  expected_version?: number;
  new_billed_amount?: string | number;
  new_status?: string;
  approved_by?: string;
  raw_vendor_name?: string;
  canonical_vendor_id?: string;
  canonical_vendor_name?: string;
}

export interface VendorMemoryEntry {
  id: number;
  raw_vendor_name: string;
  canonical_vendor_id: string;
  canonical_vendor_name: string;
  approved_by: string | null;
  approved_at: string | null;
}

export interface ApproveResponse {
  status: string;
  item_id: string;
  ledger_update: Record<string, unknown>;
  vendor_memory: VendorMemoryEntry | { status: string; [key: string]: unknown } | null;
}

export interface RejectResponse {
  status: string;
  item_id: string;
  record_id: number;
  previous_version: number;
  new_version: number;
  decision: string;
  reason: string | null;
}

export interface AuditLogEntry {
  id: number;
  action_id: string;
  record_id: string | null;
  action_type: string;
  old_value: string | null;
  new_value: string | null;
  evidence_id: string | null;
  decision: string;
  decided_at: string | null;
}

export interface AuditSummaryCounts {
  APPROVED: number;
  REJECTED: number;
  PENDING: number;
}

export interface AuditLogResponse {
  summary: AuditSummaryCounts;
  audit_log: AuditLogEntry[];
  vendor_memory: VendorMemoryEntry[];
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;
  const headers: HeadersInit = isFormData
    ? { ...init?.headers }
    : {
        "Content-Type": "application/json",
        ...init?.headers,
      };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Network error";
    throw new Error(
      `Unable to reach FastAPI backend at ${API_BASE_URL} (${reason}).`
    );
  }

  let body: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  } else {
    const text = await response.text().catch(() => "");
    body = text || null;
  }

  if (!response.ok) {
    let detail = response.statusText || "Unexpected server error";
    if (body && typeof body === "object" && "detail" in body) {
      const rawDetail = (body as { detail: unknown }).detail;
      detail =
        typeof rawDetail === "string" ? rawDetail : JSON.stringify(rawDetail);
    } else if (typeof body === "string" && body.trim()) {
      detail = body.trim();
    }
    throw new ApiError(response.status, detail);
  }

  return body as T;
}

export function checkHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health", { method: "GET" });
}

export function runReconcile(payload?: {
  po_file?: string;
  invoice_file?: string;
  payment_file?: string;
}): Promise<ReconcileResponse> {
  return requestJson<ReconcileResponse>("/api/reconcile", {
    method: "POST",
    body: payload ? JSON.stringify(payload) : undefined,
  });
}

export function runReconcileUpload(files: {
  po?: File;
  invoice?: File;
  payment?: File;
}): Promise<ReconcileResponse> {
  const formData = new FormData();
  if (files.po) formData.append("po_file", files.po);
  if (files.invoice) formData.append("invoice_file", files.invoice);
  if (files.payment) formData.append("payment_file", files.payment);

  return requestJson<ReconcileResponse>("/api/reconcile/upload", {
    method: "POST",
    body: formData,
  });
}

export function getReviewQueue(): Promise<ReviewQueueResponse> {
  return requestJson<ReviewQueueResponse>("/api/review-queue", {
    method: "GET",
  });
}

export function approveItem(
  id: string | number,
  payload?: ApprovePayload
): Promise<ApproveResponse> {
  return requestJson<ApproveResponse>(
    `/api/review/${encodeURIComponent(String(id))}/approve`,
    {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
    }
  );
}

export function rejectItem(
  id: string | number,
  reason?: string,
  expectedVersion?: number
): Promise<RejectResponse> {
  const body: { reason?: string; expected_version?: number } = {};
  if (reason && reason.trim()) body.reason = reason.trim();
  if (expectedVersion !== undefined) body.expected_version = expectedVersion;

  return requestJson<RejectResponse>(
    `/api/review/${encodeURIComponent(String(id))}/reject`,
    {
      method: "POST",
      body: Object.keys(body).length > 0 ? JSON.stringify(body) : undefined,
    }
  );
}

export function getAuditLog(): Promise<AuditLogResponse> {
  return requestJson<AuditLogResponse>("/api/audit-log", { method: "GET" });
}

export function formatINR(
  value: number | string | null | undefined,
  decimals = 2
): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  const sign = num < 0 ? "−" : "";
  return `${sign}₹${Math.abs(num).toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
