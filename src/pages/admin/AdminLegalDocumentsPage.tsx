import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createLegalDocumentDraft,
  getAdminLegalDocuments,
  publishLegalDocument,
  retireLegalDocument,
  updateLegalDocumentDraft,
  type LegalDocumentDraftInput,
  type LegalDocumentRecord,
  type LegalDocumentType,
} from "../../features/legalDocuments/legalDocuments.api";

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
  const [editing, setEditing] = useState<LegalDocumentRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");
  const documents = useQuery({
    queryKey: ["legal-documents", "admin"],
    queryFn: getAdminLegalDocuments,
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
      setNotice(editing ? "Draft updated. The published version has not changed." : "Legal document draft created.");
      setEditing(null);
      setForm(emptyForm);
      await refresh();
    },
  });

  const publish = useMutation({
    mutationFn: publishLegalDocument,
    onSuccess: async () => {
      setNotice("Legal document published. Its content and version are now immutable.");
      await refresh();
    },
  });

  const retire = useMutation({
    mutationFn: retireLegalDocument,
    onSuccess: async () => {
      setNotice("Legal document retired.");
      await refresh();
    },
  });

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

  if (documents.isLoading) return <section className="p-6 lg:p-10"><p className="text-sm text-slate-500">Loading legal documents…</p></section>;
  if (documents.isError) return <section className="p-6 lg:p-10"><p role="alert" className="text-sm text-red-700">Could not load legal documents. Refresh the page to try again.</p></section>;

  return (
    <section className="mx-auto max-w-7xl space-y-7 p-4 sm:p-6 lg:p-10">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2A7F7F]">Governance</p>
        <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Legal documents</h1>
        <p className="max-w-4xl text-sm leading-6 text-slate-600">Create draft versions, review their content and publish only after legal approval. Published versions cannot be edited; create a new version for changes.</p>
      </header>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        <strong>Publication is a legal governance action.</strong> Do not publish placeholder text, incomplete business details or drafts that have not been reviewed by qualified counsel. Publishing makes a version immutable and may immediately change the documents required during registration.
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
            <span className="mt-1 block text-xs font-normal text-slate-500">{form.content.length.toLocaleString()} / 200,000 characters. Unresolved placeholders block publication.</span>
          </label>
          <label className="block text-sm font-semibold text-slate-700 md:col-span-2">Effective date (optional)
            <input type="datetime-local" value={form.effectiveAt} onChange={(event) => setForm((current) => ({ ...current, effectiveAt: event.target.value }))} className={inputClass} />
            <span className="mt-1 block text-xs font-normal text-slate-500">If omitted, the document becomes effective when published. Future effective dates are supported.</span>
          </label>
        </div>

        {save.isError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{save.error instanceof Error ? save.error.message : "Could not save this legal document."}</p>}
        {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        <button type="submit" disabled={save.isPending} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2A7F7F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#236b6b] disabled:opacity-60">{save.isPending ? "Saving…" : editing ? "Save draft changes" : "Create draft"}</button>
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Document register</h2>
          <span className="text-xs text-slate-500">{documents.data?.length ?? 0} versions</span>
        </div>
        {(documents.data ?? []).length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No legal document drafts exist yet.</p>}
        {(documents.data ?? []).map((document) => (
          <article key={document.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${document.status === "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : document.status === "RETIRED" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700"}`}>{document.status}</span>
                  <span className="text-xs font-semibold text-slate-500">{document.documentType}</span>
                  <span className="text-xs text-slate-500">Version {document.version}</span>
                </div>
                <h3 className="mt-3 font-semibold text-slate-900">{document.title}</h3>
                <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-6 text-slate-600">{document.content}</p>
                <p className="mt-3 break-all text-[11px] text-slate-400">SHA-256: {document.contentHash}</p>
                <p className="mt-1 text-xs text-slate-500">Effective: {formatDate(document.effectiveAt)} · Published: {formatDate(document.publishedAt)}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {document.status === "DRAFT" && (
                  <>
                    <button type="button" onClick={() => startEdit(document)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Edit draft</button>
                    <button type="button" disabled={publish.isPending} onClick={() => { if (window.confirm("Publish this immutable legal document version? Confirm it has been reviewed and all placeholders are resolved.")) publish.mutate(document.id); }} className="rounded-lg bg-[#2A7F7F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#236b6b] disabled:opacity-60">Publish</button>
                  </>
                )}
                {document.status === "PUBLISHED" && <button type="button" disabled={retire.isPending} onClick={() => { if (window.confirm("Retire this published legal document version? Existing consent evidence will be preserved.")) retire.mutate(document.id); }} className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60">Retire version</button>}
              </div>
            </div>
          </article>
        ))}
        {(publish.isError || retire.isError) && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{publish.error instanceof Error ? publish.error.message : retire.error instanceof Error ? retire.error.message : "The requested legal document action failed."}</p>}
      </section>
    </section>
  );
}
