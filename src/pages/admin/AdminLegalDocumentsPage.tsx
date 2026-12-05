import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approveLegalDocument,
  createLegalDocumentDraft,
  getAdminLegalDocuments,
  getLegalDocumentHistory,
  publishLegalDocument,
  requestLegalDocumentChanges,
  retireLegalDocument,
  submitLegalDocumentForReview,
  updateLegalDocumentDraft,
  type LegalDocumentDraftInput,
  type LegalDocumentRecord,
  type LegalDocumentType,
} from "../../features/legalDocuments/legalDocuments.api";
import { useAuthStore } from "../../features/auth/auth.store";
import { getRegistrationLegalDocuments } from "../../features/payment/payments.api";

const documentTypes: { value: LegalDocumentType; label: string }[] = [
  { value: "PRIVACY_NOTICE", label: "Privacy Notice" },
  { value: "STUDENT_TERMS", label: "Student Terms" },
  { value: "GUARDIAN_AUTHORIZATION", label: "Guardian Authorization" },
  { value: "REFUND_POLICY", label: "Refund and Cancellation Policy" },
  { value: "COPYRIGHT_POLICY", label: "Copyright and IP Policy" },
  { value: "MEDIA_RELEASE", label: "Media and Testimonial Release" },
  { value: "MARKETING_NOTICE", label: "Marketing Consent" },
  { value: "COOKIE_NOTICE", label: "Cookie Notice" },
  { value: "WEBSITE_TERMS", label: "Website Terms" },
];

const emptyForm = {
  documentType: "PRIVACY_NOTICE" as LegalDocumentType,
  version: "1.0.0",
  title: "",
  content: "",
  effectiveAt: "",
};

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-[#2A7F7F] focus:ring-2 focus:ring-[#2A7F7F]/15";
const formatDate = (value?: string | null) => value ? new Date(value).toLocaleString() : "Not set";
const toLocalDateTime = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
};

export default function AdminLegalDocumentsPage() {
  const client = useQueryClient();
  const role = useAuthStore((state) => state.user?.role ?? null);
  const isSuperAdmin = role === "SUPER_ADMIN";
  const [editing, setEditing] = useState<LegalDocumentRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");
  const [approvalTarget, setApprovalTarget] = useState<string | null>(null);
  const [approvalReference, setApprovalReference] = useState("");
  const [legalCounselReviewed, setLegalCounselReviewed] = useState(false);
  const [privacyReviewed, setPrivacyReviewed] = useState(false);
  const [academyFactsVerified, setAcademyFactsVerified] = useState(false);
  const [changesTarget, setChangesTarget] = useState<string | null>(null);
  const [changeReason, setChangeReason] = useState("");
  const [historyTarget, setHistoryTarget] = useState<string | null>(null);

  const documents = useQuery({
    queryKey: ["legal-documents", "admin"],
    queryFn: getAdminLegalDocuments,
  });
  const registrationReadiness = useQuery({
    queryKey: ["legal-documents", "registration"],
    queryFn: getRegistrationLegalDocuments,
  });
  const history = useQuery({
    queryKey: ["legal-documents", "history", historyTarget],
    queryFn: () => getLegalDocumentHistory(historyTarget as string),
    enabled: Boolean(historyTarget),
  });

  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["legal-documents", "admin"] }),
      client.invalidateQueries({ queryKey: ["legal-documents", "public"] }),
      client.invalidateQueries({ queryKey: ["legal-documents", "registration"] }),
    ]);
  };

  const payload = useMemo(() => ({
    title: form.title.trim(),
    content: form.content.trim(),
    ...(form.effectiveAt ? { effectiveAt: new Date(form.effectiveAt).toISOString() } : {}),
  }), [form]);

  const save = useMutation({
    mutationFn: () => editing
      ? updateLegalDocumentDraft(editing.id, payload)
      : createLegalDocumentDraft({
          ...payload,
          documentType: form.documentType,
          version: form.version.trim(),
        } as LegalDocumentDraftInput),
    onSuccess: async () => {
      setNotice(editing ? "Draft updated. No published version was changed." : "Draft created.");
      setEditing(null);
      setForm(emptyForm);
      await refresh();
    },
  });

  const submitForReview = useMutation({
    mutationFn: submitLegalDocumentForReview,
    onSuccess: async () => {
      setNotice("Draft submitted for review and locked against content changes.");
      await refresh();
    },
  });

  const approve = useMutation({
    mutationFn: ({ id }: { id: string }) => approveLegalDocument(id, {
      legalCounselReviewConfirmed: true,
      privacyReviewConfirmed: true,
      academyFactsVerified: true,
      approvalReference: approvalReference.trim(),
    }),
    onSuccess: async () => {
      setNotice("Review approval recorded. The document is approved but not yet public.");
      setApprovalTarget(null);
      setApprovalReference("");
      setLegalCounselReviewed(false);
      setPrivacyReviewed(false);
      setAcademyFactsVerified(false);
      await refresh();
    },
  });

  const requestChanges = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => requestLegalDocumentChanges(id, reason),
    onSuccess: async () => {
      setNotice("The document was returned to draft with the review reason recorded.");
      setChangesTarget(null);
      setChangeReason("");
      await refresh();
    },
  });

  const publish = useMutation({
    mutationFn: publishLegalDocument,
    onSuccess: async () => {
      setNotice("Approved legal document published. Its content and version are immutable.");
      await refresh();
    },
  });

  const retire = useMutation({
    mutationFn: retireLegalDocument,
    onSuccess: async () => {
      setNotice("Published version withdrawn. Historical acceptance evidence remains intact.");
      await refresh();
    },
  });

  const missingRequired = [
    ...new Set([
      ...(registrationReadiness.data?.missingTypes ?? []).filter((type) => type !== "GUARDIAN_AUTHORIZATION"),
    ]),
  ];
  const missingConditional = [
    ...new Set([
      ...(registrationReadiness.data?.conditionalMissingTypes ?? []),
      ...(registrationReadiness.data?.missingTypes ?? []).filter((type) => type === "GUARDIAN_AUTHORIZATION"),
    ]),
  ];

  const startEdit = (document: LegalDocumentRecord) => {
    setEditing(document);
    setForm({
      documentType: document.documentType,
      version: document.version,
      title: document.title,
      content: document.content,
      effectiveAt: toLocalDateTime(document.effectiveAt),
    });
    setNotice("");
  };

  const cancelEdit = () => {
    setEditing(null);
    setForm(emptyForm);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    save.mutate();
  };

  const errorMessage = (error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback;

  if (documents.isLoading) return <section className="p-6 lg:p-10"><p className="text-sm text-slate-500">Loading legal documents…</p></section>;
  if (documents.isError) return <section className="p-6 lg:p-10"><p role="alert" className="text-sm text-red-700">Could not load legal documents. Refresh the page to try again.</p></section>;

  return (
    <section className="mx-auto max-w-7xl space-y-7 p-4 sm:p-6 lg:p-10">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2A7F7F]">Governance</p>
        <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Legal documents</h1>
        <p className="max-w-4xl text-sm leading-6 text-slate-600">Manage versioned drafts through review, approval, publication and withdrawal. Only a super administrator can approve, publish or withdraw a version.</p>
      </header>

      <section aria-labelledby="registration-readiness" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 id="registration-readiness" className="font-semibold text-slate-900">Registration publication readiness</h2>
        <p className="mt-1 text-sm text-slate-600">Readiness is calculated from effective published versions, not from drafts or approval status.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Required for every student</p>
            {registrationReadiness.isLoading
              ? <p className="mt-2 text-sm text-slate-500">Checking current published versions…</p>
              : !registrationReadiness.data
                ? <p className="mt-2 text-sm font-semibold text-red-700">Unable to verify readiness. Treat registration as blocked until the API responds.</p>
                : missingRequired.length === 0
                  ? <p className="mt-2 text-sm font-semibold text-emerald-700">Privacy Notice and Student Terms are published.</p>
                  : <p className="mt-2 text-sm font-semibold text-red-700">Blocking: {missingRequired.join(", ")}</p>}
          </div>
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Required for under-18 students</p>
            {registrationReadiness.isLoading
              ? <p className="mt-2 text-sm text-slate-500">Checking current published versions…</p>
              : !registrationReadiness.data
                ? <p className="mt-2 text-sm font-semibold text-red-700">Unable to verify readiness. Treat minor registration as blocked.</p>
                : missingConditional.length === 0
                  ? <p className="mt-2 text-sm font-semibold text-emerald-700">Guardian Authorization is published.</p>
                  : <p className="mt-2 text-sm font-semibold text-amber-800">Minor-registration blocker: {missingConditional.join(", ")}</p>}
          </div>
        </div>
      </section>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        <strong>Technical approval is not a substitute for legal approval.</strong> The approval checklist records an administrator's attestation that qualified Nigerian legal counsel, the privacy/compliance representative and the Academy's factual owners have completed their reviews. Never use it to certify an AI-generated or incomplete draft.
      </div>

      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">{editing ? "Edit draft" : "Create a legal document draft"}</h2>
          {editing && <button type="button" onClick={cancelEdit} className="text-sm font-semibold text-slate-600 underline underline-offset-4">Cancel editing</button>}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">Document type
            <select value={form.documentType} disabled={Boolean(editing)} onChange={(event) => setForm((current) => ({ ...current, documentType: event.target.value as LegalDocumentType }))} className={inputClass}>
              {documentTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-700">Version
            <input required maxLength={40} pattern="[A-Za-z0-9][A-Za-z0-9._-]*" value={form.version} disabled={Boolean(editing)} onChange={(event) => setForm((current) => ({ ...current, version: event.target.value }))} className={inputClass} placeholder="1.0.0" />
          </label>
          <label className="block text-sm font-semibold text-slate-700 md:col-span-2">Document title
            <input required minLength={3} maxLength={200} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className={inputClass} placeholder="KPX Academy Privacy Notice" />
          </label>
          <label className="block text-sm font-semibold text-slate-700 md:col-span-2">Document content
            <textarea required minLength={100} maxLength={200000} rows={16} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} className={inputClass} placeholder="Enter the complete reviewed legal document text." />
            <span className="mt-1 block text-xs font-normal text-slate-500">{form.content.length.toLocaleString()} / 200,000 characters. Required registration documents must include complete sections, a Version line matching the registry version, and an Effective date matching this field. Unresolved placeholders block submission.</span>
          </label>
          <label className="block text-sm font-semibold text-slate-700 md:col-span-2">Effective date (required before review for registration documents)
            <input type="datetime-local" value={form.effectiveAt} onChange={(event) => setForm((current) => ({ ...current, effectiveAt: event.target.value }))} className={inputClass} />
            <span className="mt-1 block text-xs font-normal text-slate-500">Drafts may be saved without a date, but Privacy Notice, Student Terms and Guardian Authorization cannot be submitted for review until this date is set and the document's Effective date line matches it.</span>
          </label>
        </div>
        {save.isError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage(save.error, "Could not save this legal document.")}</p>}
        {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        <button type="submit" disabled={save.isPending} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2A7F7F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#236b6b] disabled:opacity-60">{save.isPending ? "Saving…" : editing ? "Save draft changes" : "Create draft"}</button>
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Document register and history</h2>
          <span className="text-xs text-slate-500">{documents.data?.length ?? 0} versions</span>
        </div>
        {(documents.data ?? []).length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No legal document drafts exist yet.</p>}
        {(documents.data ?? []).map((document) => (
          <article key={document.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${document.status === "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : document.status === "RETIRED" ? "bg-slate-100 text-slate-600" : document.status === "APPROVED" ? "bg-blue-50 text-blue-700" : document.status === "IN_REVIEW" ? "bg-violet-50 text-violet-700" : "bg-amber-50 text-amber-700"}`}>{document.status}</span>
                  <span className="text-xs font-semibold text-slate-500">{document.documentType}</span>
                  <span className="text-xs text-slate-500">Version {document.version}</span>
                </div>
                <h3 className="mt-3 font-semibold text-slate-900">{document.title}</h3>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{document.content}</p>
                <p className="mt-3 break-all text-[11px] text-slate-400">SHA-256: {document.contentHash}</p>
                <p className="mt-1 text-xs text-slate-500">Effective: {formatDate(document.effectiveAt)} · Submitted: {formatDate(document.submittedAt)} · Approved: {formatDate(document.approvedAt)} · Published: {formatDate(document.publishedAt)} · Withdrawn: {formatDate(document.retiredAt)}</p>
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[#2A7F7F]">Preview complete document</summary>
                  <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">{document.content}</pre>
                </details>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {document.status === "DRAFT" && (
                  <>
                    <button type="button" onClick={() => startEdit(document)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Edit draft</button>
                    <button type="button" disabled={submitForReview.isPending} onClick={() => {
                      if (["PRIVACY_NOTICE", "STUDENT_TERMS", "GUARDIAN_AUTHORIZATION"].includes(document.documentType) && !document.effectiveAt) {
                        setNotice("Set an effective date before submitting this registration document for review.");
                        return;
                      }
                      submitForReview.mutate(document.id);
                    }} className="rounded-lg bg-[#2A7F7F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#236b6b] disabled:opacity-60">Submit for review</button>
                  </>
                )}
                {document.status === "IN_REVIEW" && isSuperAdmin && (
                  <>
                    <button type="button" onClick={() => { setApprovalTarget(document.id); setChangesTarget(null); }} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800">Review and approve</button>
                    <button type="button" onClick={() => { setChangesTarget(document.id); setApprovalTarget(null); }} className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50">Request changes</button>
                  </>
                )}
                {document.status === "APPROVED" && isSuperAdmin && (
                  <button type="button" disabled={publish.isPending} onClick={() => { if (window.confirm("Publish this approved, immutable legal document version?")) publish.mutate(document.id); }} className="rounded-lg bg-[#2A7F7F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#236b6b] disabled:opacity-60">Publish approved version</button>
                )}
                {document.status === "PUBLISHED" && isSuperAdmin && (
                  <button type="button" disabled={retire.isPending} onClick={() => { if (window.confirm("Withdraw this published legal document version? Existing consent evidence will be preserved.")) retire.mutate(document.id); }} className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60">Withdraw version</button>
                )}
                <button type="button" onClick={() => setHistoryTarget(historyTarget === document.id ? null : document.id)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Audit history</button>
              </div>
            </div>

            {approvalTarget === document.id && (
              <div className="mt-5 space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
                <h4 className="font-semibold text-blue-950">Approval attestations</h4>
                <p className="text-xs leading-5 text-blue-900">A different administrator must approve this version than the administrator who submitted it. Approval is available only after the listed reviews and factual checks are actually complete. This records an administrator attestation; it does not replace the underlying legal advice or review record.</p>
                <label className="flex items-start gap-2 text-sm text-blue-950"><input type="checkbox" checked={legalCounselReviewed} onChange={(event) => setLegalCounselReviewed(event.target.checked)} className="mt-1" />Qualified Nigerian legal counsel has reviewed this exact version.</label>
                <label className="flex items-start gap-2 text-sm text-blue-950"><input type="checkbox" checked={privacyReviewed} onChange={(event) => setPrivacyReviewed(event.target.checked)} className="mt-1" />The Academy's privacy/compliance representative has reviewed this exact version.</label>
                <label className="flex items-start gap-2 text-sm text-blue-950"><input type="checkbox" checked={academyFactsVerified} onChange={(event) => setAcademyFactsVerified(event.target.checked)} className="mt-1" />All Academy identity, contact, processor, retention and policy facts in this document are verified.</label>
                <label className="block text-sm font-medium text-blue-950">Internal legal-review reference
                  <input value={approvalReference} onChange={(event) => setApprovalReference(event.target.value)} maxLength={120} className={inputClass} placeholder="Reference to the Academy's review record" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={approve.isPending || !legalCounselReviewed || !privacyReviewed || !academyFactsVerified || approvalReference.trim().length < 3} onClick={() => approve.mutate({ id: document.id })} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Record approval</button>
                  <button type="button" onClick={() => setApprovalTarget(null)} className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-900">Cancel</button>
                </div>
              </div>
            )}

            {changesTarget === document.id && (
              <form onSubmit={(event) => { event.preventDefault(); requestChanges.mutate({ id: document.id, reason: changeReason.trim() }); }} className="mt-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <label className="block text-sm font-semibold text-amber-950">Reason for requesting changes
                  <textarea required minLength={10} maxLength={1000} rows={3} value={changeReason} onChange={(event) => setChangeReason(event.target.value)} className={inputClass} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={requestChanges.isPending || changeReason.trim().length < 10} className="rounded-lg bg-amber-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Return to draft</button>
                  <button type="button" onClick={() => setChangesTarget(null)} className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900">Cancel</button>
                </div>
              </form>
            )}

            {historyTarget === document.id && (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="font-semibold text-slate-900">Immutable audit history</h4>
                {history.isLoading && <p className="mt-2 text-sm text-slate-500">Loading history…</p>}
                {history.isError && <p role="alert" className="mt-2 text-sm text-red-700">Could not load audit history.</p>}
                {history.data && history.data.length === 0 && <p className="mt-2 text-sm text-slate-500">No audit events recorded.</p>}
                <ol className="mt-3 space-y-3">
                  {(history.data ?? []).map((event) => (
                    <li key={event.id} className="border-l-2 border-slate-300 pl-3">
                      <p className="text-sm font-semibold text-slate-800">{event.action.replaceAll("_", " ")}</p>
                      <p className="text-xs text-slate-500">{formatDate(event.createdAt)} · {event.actorNameSnapshot ?? "Unknown administrator"} ({event.actorRoleSnapshot ?? "unknown role"})</p>
                      {event.actorAdminId && <p className="text-[11px] text-slate-400">Administrator ID: {event.actorAdminId}</p>}
                      {event.reason && <p className="mt-1 text-xs text-slate-600">{event.reason}</p>}
                      {event.metadata && <pre className="mt-1 overflow-auto whitespace-pre-wrap text-[11px] text-slate-500">{JSON.stringify(event.metadata, null, 2)}</pre>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </article>
        ))}
        {(submitForReview.isError || approve.isError || requestChanges.isError || publish.isError || retire.isError) && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {submitForReview.isError ? errorMessage(submitForReview.error, "Could not submit this document.") :
              approve.isError ? errorMessage(approve.error, "Could not approve this document.") :
              requestChanges.isError ? errorMessage(requestChanges.error, "Could not return this document for changes.") :
              publish.isError ? errorMessage(publish.error, "Could not publish this document.") :
              errorMessage(retire.error, "Could not withdraw this document.")}
          </p>
        )}
      </section>
    </section>
  );
}
