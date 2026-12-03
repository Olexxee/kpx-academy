import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listAdminPrivacyRequests,
  updateAdminPrivacyRequest,
  type PrivacyRequestRecord,
  type PrivacyRequestStatus,
  type PrivacyRequestType,
  type UpdatePrivacyRequestInput,
} from "../../features/privacyRequests/privacyRequests.api";

const statuses: PrivacyRequestStatus[] = [
  "RECEIVED",
  "IDENTITY_CHECK",
  "IN_REVIEW",
  "AWAITING_INFORMATION",
  "APPROVED",
  "PARTIALLY_APPROVED",
  "REJECTED",
  "COMPLETED",
];

const requestTypes: PrivacyRequestType[] = [
  "ACCESS",
  "CORRECTION",
  "ERASURE",
  "RESTRICTION",
  "OBJECTION",
  "PORTABILITY",
  "CONSENT_WITHDRAWAL",
  "COMPLAINT",
];

const methods: NonNullable<UpdatePrivacyRequestInput["identityVerificationMethod"]>[] = [
  "EMAIL_REPLY",
  "KNOWN_ACCOUNT_CHANNEL",
  "MANUAL_DOCUMENT_REVIEW",
  "GUARDIAN_AUTHORITY_CHECK",
  "OTHER",
];

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#2A7F7F] focus:ring-2 focus:ring-[#2A7F7F]/15";
const formatDate = (value?: string | null) => value ? new Date(value).toLocaleString() : "Not set";

export default function AdminPrivacyRequestsPage() {
  const client = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<PrivacyRequestStatus | "">("");
  const [typeFilter, setTypeFilter] = useState<PrivacyRequestType | "">("");
  const [selected, setSelected] = useState<PrivacyRequestRecord | null>(null);
  const [status, setStatus] = useState<PrivacyRequestStatus>("RECEIVED");
  const [verifyIdentity, setVerifyIdentity] = useState(false);
  const [verificationMethod, setVerificationMethod] = useState<NonNullable<UpdatePrivacyRequestInput["identityVerificationMethod"]>>("EMAIL_REPLY");
  const [identityNote, setIdentityNote] = useState("");
  const [assignedAdminId, setAssignedAdminId] = useState("");
  const [registrationId, setRegistrationId] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [decisionReason, setDecisionReason] = useState("");
  const [resolutionSummary, setResolutionSummary] = useState("");
  const [actionError, setActionError] = useState("");

  const requests = useQuery({
    queryKey: ["privacy-requests", "admin", statusFilter, typeFilter],
    queryFn: () => listAdminPrivacyRequests({
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(typeFilter ? { requestType: typeFilter } : {}),
      page: 1,
      limit: 50,
    }),
  });


  const openRequest = (request: PrivacyRequestRecord) => {
    setSelected(request);
    setStatus(request.status);
    setVerifyIdentity(false);
    setVerificationMethod("EMAIL_REPLY");
    setIdentityNote(request.identityVerificationNote ?? "");
    setAssignedAdminId(request.assignedAdminId ?? "");
    setRegistrationId(request.registrationId ?? "");
    setDueAt(request.dueAt ? new Date(new Date(request.dueAt).getTime() - new Date(request.dueAt).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
    setDecisionReason(request.decisionReason ?? "");
    setResolutionSummary(request.resolutionSummary ?? "");
    setActionError("");
  };


  const update = useMutation({
    mutationFn: (payload: UpdatePrivacyRequestInput) => updateAdminPrivacyRequest(selected!.id, payload),
    onSuccess: async (updated) => {
      setSelected(updated);
      setStatus(updated.status);
      setVerifyIdentity(false);
      setIdentityNote(updated.identityVerificationNote ?? "");
      setAssignedAdminId(updated.assignedAdminId ?? "");
      setRegistrationId(updated.registrationId ?? "");
      setDueAt(updated.dueAt ? new Date(new Date(updated.dueAt).getTime() - new Date(updated.dueAt).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
      setDecisionReason(updated.decisionReason ?? "");
      setResolutionSummary(updated.resolutionSummary ?? "");
      setActionError("");
      await client.invalidateQueries({ queryKey: ["privacy-requests", "admin"] });
    },
    onError: (error: unknown) => {
      setActionError(error instanceof Error ? error.message : "The privacy request could not be updated.");
    },
  });

  const submitUpdate = () => {
    if (!selected) return;
    const payload: UpdatePrivacyRequestInput = {
      status,
      verifyIdentity,
      ...(verifyIdentity ? {
        identityVerificationMethod: verificationMethod,
        identityVerificationNote: identityNote.trim(),
      } : identityNote.trim() ? { identityVerificationNote: identityNote.trim() } : {}),
      assignedAdminId: assignedAdminId.trim() || null,
      registrationId: registrationId.trim() || null,
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      ...(decisionReason.trim() ? { decisionReason: decisionReason.trim() } : {}),
      ...(resolutionSummary.trim() ? { resolutionSummary: resolutionSummary.trim() } : {}),
    };
    setActionError("");
    update.mutate(payload);
  };

  if (requests.isLoading) return <section className="p-6 lg:p-10"><p className="text-sm text-slate-500">Loading privacy requests…</p></section>;
  if (requests.isError) return <section className="p-6 lg:p-10"><p role="alert" className="text-sm text-red-700">Could not load privacy requests.</p></section>;

  return (
    <section className="mx-auto max-w-7xl space-y-7 p-4 sm:p-6 lg:p-10">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2A7F7F]">Governance</p>
        <h1 className="mt-3 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Privacy requests</h1>
        <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">Triage data-subject requests, record identity/authority checks and document decisions. This queue does not automatically export, correct or erase data.</p>
      </header>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        Do not move a request into substantive review or approval until the requester identity or guardian authority has been verified. Do not paste passwords, government ID numbers or identity-document contents into case notes. Set due dates using the Academy's legally approved response-time procedure.
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">Filter by status
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as PrivacyRequestStatus | "")} className={inputClass}>
                <option value="">All statuses</option>
                {statuses.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">Filter by request type
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as PrivacyRequestType | "")} className={inputClass}>
                <option value="">All request types</option>
                {requestTypes.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
              </select>
            </label>
          </div>

          <p className="text-xs text-slate-500">{requests.data?.pagination.total ?? 0} requests · first 50 shown</p>
          {(requests.data?.requests ?? []).length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No privacy requests match these filters.</p>}
          {(requests.data?.requests ?? []).map((request) => (
            <button key={request.id} type="button" onClick={() => openRequest(request)} className={`w-full rounded-2xl border p-4 text-left transition hover:border-[#2A7F7F] ${selected?.id === request.id ? "border-[#2A7F7F] bg-[#2A7F7F]/5" : "border-slate-200 bg-white"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-slate-800">{request.requestReference}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{request.status.replaceAll("_", " ")}</span>
              </div>
              <p className="mt-2 font-semibold text-slate-900">{request.requesterName}</p>
              <p className="mt-1 text-xs text-slate-500">{request.requesterEmail} · {request.requestType.replaceAll("_", " ")}</p>
              <p className="mt-2 text-xs text-slate-500">Received {formatDate(request.receivedAt)} · Due {formatDate(request.dueAt)}</p>
            </button>
          ))}
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          {!selected ? (
            <p className="py-12 text-center text-sm text-slate-500">Select a request to review its details and record an action.</p>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2A7F7F]">{selected.requestReference}</p>
                <h2 className="mt-2 text-lg font-semibold text-slate-900">{selected.requesterName}</h2>
                <p className="mt-1 text-sm text-slate-600">{selected.requesterEmail}</p>
                <p className="mt-2 text-xs text-slate-500">{selected.requesterType.replaceAll("_", " ")} · {selected.requestType.replaceAll("_", " ")}</p>
              </div>
              {selected.details && <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">REQUEST DETAILS</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selected.details}</p></div>}
              <div className="grid gap-3 sm:grid-cols-2 text-xs text-slate-600">
                <p>Identity verified: <strong>{selected.identityVerifiedAt ? formatDate(selected.identityVerifiedAt) : "No"}</strong></p>
                <p>Assigned: <strong>{selected.assignedAdmin?.name ?? "Unassigned"}</strong></p>
                {selected.registration && <p className="sm:col-span-2">Linked registration: <strong>{selected.registration.name} · {selected.registration.trainingProgram?.title ?? "Programme unavailable"}</strong></p>}
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h3 className="font-semibold text-slate-900">Update case</h3>
                <div className="mt-4 space-y-4">
                  <label className="block text-xs font-semibold text-slate-600">Status
                    <select value={status} onChange={(event) => setStatus(event.target.value as PrivacyRequestStatus)} className={inputClass}>
                      {statuses.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
                    </select>
                  </label>
                  <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                    <input type="checkbox" checked={verifyIdentity} onChange={(event) => setVerifyIdentity(event.target.checked)} className="mt-1 h-4 w-4 accent-[#2A7F7F]" />
                    <span>Identity or guardian authority has been verified using the method below.</span>
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Verification method
                    <select value={verificationMethod} onChange={(event) => setVerificationMethod(event.target.value as typeof verificationMethod)} className={inputClass}>
                      {methods.map((method) => <option key={method} value={method}>{method.replaceAll("_", " ")}</option>)}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Verification note (no ID numbers or document copies)
                    <textarea rows={2} maxLength={2000} value={identityNote} onChange={(event) => setIdentityNote(event.target.value)} className={inputClass} />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Assigned admin ID (optional)
                    <input value={assignedAdminId} onChange={(event) => setAssignedAdminId(event.target.value)} className={inputClass} placeholder="Admin user ID" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Linked registration ID (optional)
                    <input value={registrationId} onChange={(event) => setRegistrationId(event.target.value)} className={inputClass} placeholder="Registration ID" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Due date (optional)
                    <input type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} className={inputClass} />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Decision reason (required for rejection)
                    <textarea rows={2} maxLength={5000} value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} className={inputClass} />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Resolution summary (required for completion)
                    <textarea rows={3} maxLength={5000} value={resolutionSummary} onChange={(event) => setResolutionSummary(event.target.value)} className={inputClass} />
                  </label>
                </div>
              </div>

              {actionError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
              <button type="button" onClick={submitUpdate} disabled={update.isPending} className="w-full rounded-xl bg-[#2A7F7F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#236b6b] disabled:opacity-60">
                {update.isPending ? "Saving case…" : "Save case update"}
              </button>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
