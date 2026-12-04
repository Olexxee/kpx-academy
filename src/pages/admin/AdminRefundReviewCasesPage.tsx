import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, ChevronRight, ClipboardCheck, RefreshCw } from "lucide-react";
import {
  getAdminRefundReviewCase,
  listActiveRefundReviewAssignees,
  listAdminRefundReviewCases,
  updateAdminRefundReviewCase,
  type RefundReviewCaseRecord,
  type RefundReviewCaseStatus,
} from "../../features/refundReviewCases/refundReviewCases.api";

const pageSize = 25;
const statuses: RefundReviewCaseStatus[] = ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"];
const transitions: Record<RefundReviewCaseStatus, RefundReviewCaseStatus[]> = {
  OPEN: ["IN_REVIEW", "DISMISSED"],
  IN_REVIEW: ["OPEN", "RESOLVED", "DISMISSED"],
  RESOLVED: [],
  DISMISSED: [],
};
const field = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#2A7F7F] focus:ring-2 focus:ring-[#2A7F7F]/15";
const formatDate = (value?: string | null) => value ? new Date(value).toLocaleString() : "Not recorded";
const formatMoney = (amount?: string | number | null, currency?: string | null) => {
  if (amount == null || !currency) return "Not available";
  const numeric = Number(amount);
  return Number.isFinite(numeric)
    ? new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(numeric)
    : "Not available";
};
const errorMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "The request failed.";
};
const statusStyle = (status: RefundReviewCaseStatus) => ({
  OPEN: "bg-amber-50 text-amber-800",
  IN_REVIEW: "bg-blue-50 text-blue-800",
  RESOLVED: "bg-emerald-50 text-emerald-800",
  DISMISSED: "bg-slate-100 text-slate-700",
}[status]);

export default function AdminRefundReviewCasesPage() {
  const client = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<RefundReviewCaseStatus | "">("OPEN");
  const [reasonFilter, setReasonFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const [nextStatus, setNextStatus] = useState<RefundReviewCaseStatus>("OPEN");
  const [assignedAdminId, setAssignedAdminId] = useState("");
  const [resolution, setResolution] = useState("");
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");

  const listQuery = useQuery({
    queryKey: ["admin", "refund-review-cases", statusFilter, reasonFilter, paymentFilter, page],
    queryFn: () => listAdminRefundReviewCases({
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(reasonFilter.trim() ? { reasonCode: reasonFilter.trim() } : {}),
      ...(paymentFilter.trim() ? { paymentId: paymentFilter.trim() } : {}),
      page,
      limit: pageSize,
    }),
  });

  const assigneesQuery = useQuery({
    queryKey: ["admin", "refund-review-assignees"],
    queryFn: listActiveRefundReviewAssignees,
    staleTime: 60_000,
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "refund-review-case", selectedId],
    queryFn: () => getAdminRefundReviewCase(selectedId),
    enabled: Boolean(selectedId),
  });

  const selected = detailQuery.data;

  useEffect(() => {
    if (!selected) return;
    setNextStatus(selected.status);
    setAssignedAdminId(selected.assignedAdminId ?? "");
    setResolution(selected.resolution ?? "");
    setReason("");
    setActionError("");
  }, [selected?.id, selected?.updatedAt]);

  const update = useMutation({
    mutationFn: () => updateAdminRefundReviewCase(selectedId, {
      status: nextStatus,
      assignedAdminId: assignedAdminId.trim() || null,
      ...(resolution.trim() ? { resolution: resolution.trim() } : {}),
      reason: reason.trim(),
    }),
    onSuccess: async () => {
      setReason("");
      setActionError("");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "refund-review-cases"] }),
        client.invalidateQueries({ queryKey: ["admin", "refund-review-case", selectedId] }),
      ]);
    },
    onError: (error: unknown) => setActionError(errorMessage(error)),
  });

  const cases = listQuery.data?.cases ?? [];
  const pagination = listQuery.data?.pagination;

  const selectCase = (item: RefundReviewCaseRecord) => {
    setSelectedId(item.id);
    setActionError("");
  };

  const applyFilters = () => {
    setPage(1);
    setSelectedId("");
  };

  const canEdit = selected ? !["RESOLVED", "DISMISSED"].includes(selected.status) : false;
  const availableStatuses = selected ? [selected.status, ...transitions[selected.status]] : statuses;

  return (
    <section className="mx-auto max-w-7xl space-y-7 p-4 sm:p-6 lg:p-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2A7F7F]">Payments · Governance</p>
          <h1 className="mt-3 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Refund review cases</h1>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">Investigate provider mismatches, missing refund references and unresolved refund webhook events. This workspace records review decisions; it does not initiate or alter Paystack refunds.</p>
        </div>
        <button type="button" onClick={() => { void listQuery.refetch(); if (selectedId) void detailQuery.refetch(); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        <AlertTriangle size={19} className="mt-0.5 shrink-0" />
        <p>Do not resolve a case from the webhook notification alone. Confirm the authoritative Paystack refund resource and reconcile the original payment before closing it. Case resolution does not change registration, workshop or souvenir order status.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <section className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <label className="text-xs font-semibold text-slate-600">Status
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as RefundReviewCaseStatus | ""); setPage(1); setSelectedId(""); }} className={field}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">Reason code
              <input value={reasonFilter} onChange={(event) => setReasonFilter(event.target.value)} className={field} placeholder="e.g. PAYMENT_NOT_FOUND" />
            </label>
            <label className="text-xs font-semibold text-slate-600">Payment ID
              <input value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)} className={field} placeholder="Exact payment ID" />
            </label>
            <button type="button" onClick={applyFilters} className="rounded-xl bg-[#2A7F7F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#236b6b]">Apply filters</button>
          </div>

          {listQuery.isError && <ErrorBanner message={errorMessage(listQuery.error)} />}
          {listQuery.isLoading ? <p className="p-6 text-sm text-slate-500">Loading refund cases…</p> : cases.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No refund review cases match these filters.</p>
          ) : cases.map((item) => (
            <button key={item.id} type="button" onClick={() => selectCase(item)} className={`w-full rounded-2xl border p-4 text-left transition hover:border-[#2A7F7F] ${selectedId === item.id ? "border-[#2A7F7F] bg-[#2A7F7F]/5" : "border-slate-200 bg-white"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-slate-800">{item.reasonCode}</span>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusStyle(item.status)}`}>{item.status.replaceAll("_", " ")}</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-900">{item.summary}</p>
              <p className="mt-2 text-xs text-slate-500">Payment: {item.payment?.reference ?? item.paymentId ?? "Not matched"}</p>
              <p className="mt-1 text-xs text-slate-500">Refund: {item.refund?.reference ?? item.sourceWebhookEvent?.refundReference ?? "Reference unavailable"}</p>
              <p className="mt-2 text-[11px] text-slate-400">Opened {formatDate(item.createdAt)} · {item.assignedAdmin?.name ? `Assigned to ${item.assignedAdmin.name}` : "Unassigned"}</p>
            </button>
          ))}

          {pagination && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">Page {pagination.page} of {Math.max(1, pagination.totalPages)} · {pagination.total} cases</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-40"><ChevronLeft size={14}/> Previous</button>
              <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-40">Next <ChevronRight size={14}/></button>
            </div>
          </div>}
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          {!selectedId ? <p className="py-12 text-center text-sm text-slate-500">Select a case to inspect its evidence and timeline.</p>
          : detailQuery.isLoading ? <p className="py-12 text-center text-sm text-slate-500">Loading case details…</p>
          : detailQuery.isError ? <ErrorBanner message={errorMessage(detailQuery.error)} />
          : selected ? <div className="space-y-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-[#2A7F7F]">{selected.reasonCode}</p>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyle(selected.status)}`}>{selected.status.replaceAll("_", " ")}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold text-slate-900">Case details</h2>
              <p className="mt-2 text-sm leading-6 text-slate-700">{selected.summary}</p>
              <p className="mt-2 text-xs text-slate-400">Case ID: {selected.id} · Opened {formatDate(selected.createdAt)}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Info label="Original payment" value={selected.payment?.reference ?? selected.paymentId ?? "Not matched"} />
              <Info label="Payment status" value={selected.payment?.status ?? "Unavailable"} />
              <Info label="Original amount" value={formatMoney(selected.payment?.amount, selected.payment?.currency)} />
              <Info label="Refund amount" value={formatMoney(selected.refund?.amount ?? selected.sourceWebhookEvent?.amount, selected.refund?.currency ?? selected.sourceWebhookEvent?.currency)} />
              <Info label="Refund reference" value={selected.refund?.reference ?? selected.sourceWebhookEvent?.refundReference ?? "Not supplied"} />
              <Info label="Provider refund status" value={selected.refund?.status ?? selected.sourceWebhookEvent?.refundStatus ?? "Not verified"} />
            </div>

            {selected.sourceWebhookEvent?.processingError && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-xs font-bold text-amber-900">RECONCILIATION ERROR</p><p className="mt-1 text-sm text-amber-900">{selected.sourceWebhookEvent.processingError}</p></div>}
            {selected.details && <details className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-xs font-semibold text-slate-600">Diagnostic metadata</summary><pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all text-xs text-slate-600">{JSON.stringify(selected.details, null, 2)}</pre></details>}

            <div className="border-t border-slate-100 pt-5">
              <div className="flex items-center gap-2"><ClipboardCheck size={17} className="text-[#2A7F7F]"/><h3 className="font-semibold text-slate-900">Review decision</h3></div>
              {canEdit ? <div className="mt-4 space-y-4">
                <label className="block text-xs font-semibold text-slate-600">Status
                  <select value={nextStatus} onChange={(event) => setNextStatus(event.target.value as RefundReviewCaseStatus)} className={field}>
                    {availableStatuses.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-600">Assigned admin
                  <select value={assignedAdminId} onChange={(event) => setAssignedAdminId(event.target.value)} className={field}>
                    <option value="">Unassigned</option>
                    {selected.assignedAdmin && !selected.assignedAdmin.active && (
                      <option value={selected.assignedAdmin.id} disabled>
                        {selected.assignedAdmin.name} · inactive (reassign)
                      </option>
                    )}
                    {(assigneesQuery.data ?? []).map((admin) => (
                      <option key={admin.id} value={admin.id}>{admin.name} · {admin.role.replaceAll("_", " ")}</option>
                    ))}
                  </select>
                  {assigneesQuery.isError && <span className="mt-1 block font-normal text-red-600">Could not load active admins: {errorMessage(assigneesQuery.error)}</span>}
                  <span className="mt-1 block font-normal text-slate-500">Only active admin accounts are available for new assignments. An assignee is required while a case is IN REVIEW.</span>
                  {selected.assignedAdmin && !selected.assignedAdmin.active && (
                    <span className="mt-1 block font-medium text-amber-700">The existing assignee is inactive. You may resolve or dismiss this case without changing that historical assignment, but must reassign it before keeping it in review.</span>
                  )}
                </label>
                {["RESOLVED", "DISMISSED"].includes(nextStatus) && <label className="block text-xs font-semibold text-slate-600">Resolution note
                  <textarea rows={3} maxLength={5000} value={resolution} onChange={(event) => setResolution(event.target.value)} className={field} placeholder="Document the evidence checked and why this case can be closed." />
                </label>}
                <label className="block text-xs font-semibold text-slate-600">Reason for this update
                  <textarea rows={2} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} className={field} placeholder="Required audit reason for this action." />
                </label>
                {actionError && <ErrorBanner message={actionError} />}
                <button type="button" disabled={update.isPending || !reason.trim() || (["RESOLVED", "DISMISSED"].includes(nextStatus) && !resolution.trim()) || (nextStatus === "IN_REVIEW" && (!assignedAdminId.trim() || (selected.assignedAdmin?.active === false && assignedAdminId === selected.assignedAdminId)))} onClick={() => update.mutate()} className="w-full rounded-xl bg-[#2A7F7F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#236b6b] disabled:cursor-not-allowed disabled:opacity-50">
                  {update.isPending ? "Saving review…" : "Save review decision"}
                </button>
              </div> : <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><p className="font-semibold">This case is closed and immutable.</p><p className="mt-1">{selected.resolution ?? "No resolution note recorded."}</p><p className="mt-2 text-xs text-slate-500">Resolved by {selected.resolvedByAdmin?.name ?? "admin"} · {formatDate(selected.resolvedAt)}</p></div>}
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="font-semibold text-slate-900">Case timeline</h3>
              <ol className="mt-4 space-y-4">
                {(selected.events ?? []).map((event) => <li key={event.id} className="relative border-l-2 border-slate-200 pb-1 pl-4">
                  <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-[#2A7F7F]" />
                  <p className="text-xs font-bold text-slate-800">{event.eventType.replaceAll("_", " ")}</p>
                  <p className="mt-1 text-xs text-slate-500">{event.actorNameSnapshot ?? "System"} · {formatDate(event.createdAt)}</p>
                  {event.previousStatus && <p className="mt-1 text-xs text-slate-600">{event.previousStatus.replaceAll("_", " ")} → {event.newStatus?.replaceAll("_", " ")}</p>}
                  {event.reason && <p className="mt-1 text-sm leading-5 text-slate-700">{event.reason}</p>}
                </li>)}
              </ol>
            </div>
          </div> : null}
        </section>
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 break-all text-sm font-medium text-slate-800">{value}</p></div>;
}

function ErrorBanner({ message }: { message: string }) {
  return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{message}</div>;
}
