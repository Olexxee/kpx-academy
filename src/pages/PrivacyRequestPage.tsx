import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Container } from "../components/ui/Container";
import {
  submitPrivacyRequest,
  type PrivacyRequestType,
  type PrivacyRequesterType,
  type SubmitPrivacyRequestResult,
} from "../features/privacyRequests/privacyRequests.api";

const requestTypes: { value: PrivacyRequestType; label: string }[] = [
  { value: "ACCESS", label: "Access my personal information" },
  { value: "CORRECTION", label: "Correct my personal information" },
  { value: "ERASURE", label: "Request erasure" },
  { value: "RESTRICTION", label: "Restrict processing" },
  { value: "OBJECTION", label: "Object to processing" },
  { value: "PORTABILITY", label: "Request data portability" },
  { value: "CONSENT_WITHDRAWAL", label: "Withdraw consent" },
  { value: "COMPLAINT", label: "Make a privacy complaint" },
];

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#2A7F7F] focus:ring-2 focus:ring-[#2A7F7F]/15";

const errorMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "Your request could not be submitted. Please try again.";
};

export default function PrivacyRequestPage() {
  const [requestType, setRequestType] = useState<PrivacyRequestType>("ACCESS");
  const [requesterType, setRequesterType] = useState<PrivacyRequesterType>("STUDENT");
  const [requesterName, setRequesterName] = useState("");
  const [requesterEmail, setRequesterEmail] = useState("");
  const [details, setDetails] = useState("");
  const [result, setResult] = useState<SubmitPrivacyRequestResult | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const response = await submitPrivacyRequest({
        requestType,
        requesterType,
        requesterName: requesterName.trim(),
        requesterEmail: requesterEmail.trim(),
        ...(details.trim() ? { details: details.trim() } : {}),
      });
      setResult(response);
    } catch (caught: unknown) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="min-h-[70vh] bg-background py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-secondary">Privacy rights</p>
          <h1 className="mt-3 font-heading text-3xl font-bold text-primary sm:text-4xl">Submit a privacy request</h1>
          <p className="mt-4 text-sm leading-7 text-text-muted">
            Use this form to ask KPX Academy about personal information it holds or how it is used. The Academy will review the request and may need to verify your identity or authority before taking action.
          </p>

          {result ? (
            <div className="mt-8 rounded-card border border-border bg-surface p-6 sm:p-8">
              <h2 className="font-heading text-2xl font-bold text-primary">Request received</h2>
              <p className="mt-3 text-sm leading-6 text-text-muted">Keep this reference number for follow-up. Submission does not mean your identity has been verified or that the requested action has already been completed.</p>
              <p className="mt-5 rounded-xl bg-background p-4 font-mono text-lg font-bold tracking-wide text-primary">{result.requestReference}</p>
              <p className="mt-3 text-xs text-text-muted">Received: {new Date(result.receivedAt).toLocaleString()}</p>
              <button type="button" onClick={() => { setResult(null); setRequesterName(""); setRequesterEmail(""); setDetails(""); }} className="mt-6 text-sm font-semibold text-secondary underline underline-offset-4">Submit another request</button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-5 rounded-card border border-border bg-surface p-6 sm:p-8">
              <div>
                <label htmlFor="requestType" className="mb-2 block text-sm font-semibold text-primary">What would you like to request?</label>
                <select id="requestType" value={requestType} onChange={(event) => setRequestType(event.target.value as PrivacyRequestType)} className={inputClass}>
                  {requestTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="requesterType" className="mb-2 block text-sm font-semibold text-primary">I am submitting as</label>
                <select id="requesterType" value={requesterType} onChange={(event) => setRequesterType(event.target.value as PrivacyRequesterType)} className={inputClass}>
                  <option value="STUDENT">A current student</option>
                  <option value="GUARDIAN">A parent or guardian</option>
                  <option value="FORMER_STUDENT">A former student</option>
                  <option value="OTHER">Another affected person</option>
                </select>
              </div>
              <div>
                <label htmlFor="requesterName" className="mb-2 block text-sm font-semibold text-primary">Your full name</label>
                <input id="requesterName" required minLength={2} maxLength={160} autoComplete="name" value={requesterName} onChange={(event) => setRequesterName(event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="requesterEmail" className="mb-2 block text-sm font-semibold text-primary">Email address for follow-up</label>
                <input id="requesterEmail" required type="email" maxLength={254} autoComplete="email" value={requesterEmail} onChange={(event) => setRequesterEmail(event.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="details" className="mb-2 block text-sm font-semibold text-primary">Details (optional)</label>
                <textarea id="details" rows={5} maxLength={5000} value={details} onChange={(event) => setDetails(event.target.value)} className={inputClass} placeholder="Describe the request and, if known, the programme or service it relates to." />
                <p className="mt-1 text-xs text-text-muted">{details.length.toLocaleString()} / 5,000 characters</p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                Do not include passwords, payment card details, government ID numbers or copies of identity documents in this form. KPX Academy may contact you separately to verify identity or authority.
              </div>

              {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? "Submitting request…" : "Submit privacy request"}
              </button>
              <p className="text-xs leading-5 text-text-muted">
                See the <Link to="/privacy" className="font-semibold text-secondary underline underline-offset-4">Privacy Notice</Link> for information about how KPX Academy handles personal information.
              </p>
            </form>
          )}
        </div>
      </Container>
    </section>
  );
}
