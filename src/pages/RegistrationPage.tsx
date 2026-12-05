import React, { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Mail, ShieldCheck, User } from "lucide-react";
import {
  getRegistrationLegalDocuments,
  initializePayment,
  verifyGuardianAuthorization,
  verifyPayment,
  type RegistrationLegalDocumentsResponse,
  type InitializePaymentData,
  type RegistrationAgeBand,
  type GuardianRelationship,
} from "../features/payment/payments.api";
import { useTrainingPrograms } from "../features/training/hooks/useTrainingPrograms";
import { Container } from "../components/ui/Container";
import { getMissingRegistrationLegalDocuments } from "../features/payment/legalDocumentReadiness";

interface RegistrationFormValues {
  fullName: string;
  email: string;
  trainingProgramId: string;
  ageBand: RegistrationAgeBand | "";
  ageDeclaredBy: "STUDENT" | "PARENT_OR_GUARDIAN";
  guardianName: string;
  guardianEmail: string;
  guardianRelationship: GuardianRelationship;
}

type FormErrors = Partial<Record<keyof RegistrationFormValues, string>>;

interface GuardianChallenge {
  verificationToken: string;
  expiresAt: string;
}

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: { data?: { message?: string } };
      }
    ).response;

    if (response?.data?.message) return response.data.message;
  }

  if (error instanceof Error) return error.message;
  return "Unable to continue registration. Please try again.";
};

const formatPrice = (amount: number | string, currency: string) => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "Price unavailable";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency || "NGN"} ${value.toLocaleString("en-NG")}`;
  }
};

export default function RegistrationForm() {
  const [searchParams] = useSearchParams();
  const {
    data: programs = [],
    isLoading: programsLoading,
    isError: programsError,
    refetch: refetchPrograms,
  } = useTrainingPrograms();

  const [form, setForm] = useState<RegistrationFormValues>({
    fullName: "",
    email: "",
    trainingProgramId: searchParams.get("program") ?? "",
    ageBand: "",
    ageDeclaredBy: "STUDENT",
    guardianName: "",
    guardianEmail: "",
    guardianRelationship: "PARENT",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [paymentError, setPaymentError] = useState("");
  const [paymentRecoveryReference, setPaymentRecoveryReference] = useState("");
  const [paymentRecoveryMessage, setPaymentRecoveryMessage] = useState("");
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const [guardianError, setGuardianError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifyingGuardian, setIsVerifyingGuardian] = useState(false);
  const [guardianChallenge, setGuardianChallenge] = useState<GuardianChallenge | null>(null);
  const [registrationLegalDocuments, setRegistrationLegalDocuments] = useState<RegistrationLegalDocumentsResponse | null>(null);
  const [legalDocumentsLoading, setLegalDocumentsLoading] = useState(true);
  const [legalDocumentsError, setLegalDocumentsError] = useState("");
  const [guardianCode, setGuardianCode] = useState("");
  const [guardianAccepted, setGuardianAccepted] = useState(false);
  const [guardianPrivacyAccepted, setGuardianPrivacyAccepted] = useState(false);
  const [guardianTermsAccepted, setGuardianTermsAccepted] = useState(false);
  const [privacyNoticeAccepted, setPrivacyNoticeAccepted] = useState(false);
  const [studentTermsAccepted, setStudentTermsAccepted] = useState(false);
  const [pendingCheckoutData, setPendingCheckoutData] = useState<InitializePaymentData | null>(null);

  const availablePrograms = useMemo(
    () => programs.filter((program) => program.active),
    [programs],
  );
  const selectedProgram = useMemo(
    () => availablePrograms.find((program) => program.id === form.trainingProgramId),
    [availablePrograms, form.trainingProgramId],
  );
  const isMinor = form.ageBand === "UNDER_13" || form.ageBand === "AGE_13_TO_17";

  useEffect(() => {
    let active = true;
    getRegistrationLegalDocuments()
      .then((documents) => {
        if (active) setRegistrationLegalDocuments(documents);
      })
      .catch((error: unknown) => {
        if (active) setLegalDocumentsError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setLegalDocumentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const getLegalDocument = (documentType: "PRIVACY_NOTICE" | "STUDENT_TERMS" | "GUARDIAN_AUTHORIZATION") =>
    registrationLegalDocuments?.documents.find((document) => document.documentType === documentType);

  const missingForCurrentAge = getMissingRegistrationLegalDocuments(registrationLegalDocuments, isMinor);


  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "ageBand" && value === "AGE_18_PLUS"
        ? { guardianName: "", guardianEmail: "" }
        : {}),
    }));
    setPaymentError("");
    setPaymentRecoveryReference("");
    setPaymentRecoveryMessage("");
    setErrors((current) => {
      const next = { ...current };
      delete next[name as keyof FormErrors];

      // Switching to an adult age band removes guardian fields from the form.
      // Their previous validation errors must be removed as well.
      if (name === "ageBand" && value === "AGE_18_PLUS") {
        delete next.guardianName;
        delete next.guardianEmail;
      }

      return next;
    });
  };

  const buildCheckoutData = (): InitializePaymentData => ({
    name: form.fullName.trim(),
    email: form.email.trim(),
    trainingProgramId: form.trainingProgramId,
    ageBand: form.ageBand as RegistrationAgeBand,
    ageDeclaredBy: form.ageDeclaredBy,
    ...(!isMinor
      ? {
          privacyNoticeDocumentId: getLegalDocument("PRIVACY_NOTICE")?.id,
          studentTermsDocumentId: getLegalDocument("STUDENT_TERMS")?.id,
          privacyNoticeAcknowledged: true as const,
          studentTermsAccepted: true as const,
        }
      : {}),
    ...(isMinor
      ? {
          guardian: {
            fullName: form.guardianName.trim(),
            email: form.guardianEmail.trim(),
            relationship: form.guardianRelationship,
          },
        }
      : {}),
  });

  const handlePaymentResponse = async (payment: Awaited<ReturnType<typeof initializePayment>>, checkoutData: InitializePaymentData) => {
    if (payment.guardianVerificationRequired) {
      const documents = await getRegistrationLegalDocuments();
      const missingForMinor = getMissingRegistrationLegalDocuments(documents, true);
      if (missingForMinor.length > 0) {
        throw new Error(`Required legal documents are not published: ${missingForMinor.join(", ")}`);
      }
      setRegistrationLegalDocuments(documents);
      setPendingCheckoutData(checkoutData);
      setGuardianChallenge({
        verificationToken: payment.verificationToken,
        expiresAt: payment.expiresAt,
      });
      setGuardianCode("");
      setGuardianAccepted(false);
      setGuardianPrivacyAccepted(false);
      setGuardianTermsAccepted(false);
      setGuardianError("");
      return;
    }

    if (!payment.authorizationUrl) {
      throw new Error("Paystack checkout URL was not returned.");
    }

    window.location.assign(payment.authorizationUrl);
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    const fullName = form.fullName.trim();
    const email = form.email.trim();

    if (!form.trainingProgramId || !selectedProgram) {
      nextErrors.trainingProgramId = "Please select an available training programme.";
    }
    if (!fullName) {
      nextErrors.fullName = "Full name is required.";
    } else if (fullName.length < 2) {
      nextErrors.fullName = "Please enter your full name.";
    }
    if (!email) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!form.ageBand) {
      nextErrors.ageBand = "Please declare the student's age range.";
    }
    if (isMinor) {
      if (!form.guardianName.trim() || form.guardianName.trim().length < 2) {
        nextErrors.guardianName = "Guardian full name is required.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guardianEmail.trim())) {
        nextErrors.guardianEmail = "Enter a valid guardian email address.";
      }
    }
    return nextErrors;
  };

  const handleCheckPreviousPayment = async () => {
    if (!paymentRecoveryReference || isCheckingPayment) return;
    setIsCheckingPayment(true);
    setPaymentRecoveryMessage("");
    try {
      const result = await verifyPayment(paymentRecoveryReference);
      if (result.status === "SUCCESS" && result.registrationStatus === "PAID") {
        setPaymentRecoveryMessage("Paystack confirms payment and the registration is paid. Check the student email for the Telegram access instructions.");
      } else if (result.registrationNeedsReview || ["CANCELLED", "EXPIRED"].includes(result.registrationStatus ?? "")) {
        setPaymentRecoveryMessage("Paystack confirms a payment outcome, but this registration is closed and requires Academy review. Do not make another payment.");
      } else if (result.status === "PENDING") {
        setPaymentRecoveryMessage("Paystack still reports this transaction as pending. Do not start another payment. Contact KPX Academy if the status does not resolve.");
      } else if (["FAILED", "ABANDONED"].includes(result.status)) {
        setPaymentRecoveryMessage("Paystack reports that this attempt did not succeed. You can return to the registration form and submit again to start a new checkout.");
      } else {
        setPaymentRecoveryMessage(`The payment status is ${result.status}. Do not make another payment until KPX Academy has reviewed the transaction.`);
      }
    } catch (error: unknown) {
      setPaymentRecoveryMessage(getErrorMessage(error));
    } finally {
      setIsCheckingPayment(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setPaymentError("");
    setPaymentRecoveryReference("");
    setPaymentRecoveryMessage("");
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (legalDocumentsLoading) {
      setPaymentError("Legal documents are still loading. Please wait and try again.");
      return;
    }
    if (legalDocumentsError) {
      setPaymentError(`Unable to load the current legal documents: ${legalDocumentsError}`);
      return;
    }
    const missingForStudent = getMissingRegistrationLegalDocuments(registrationLegalDocuments, isMinor);
    if (!registrationLegalDocuments || missingForStudent.length > 0) {
      const missing = missingForStudent.join(", ") || "registration legal documents";
      setPaymentError(`Registration is temporarily unavailable because these required documents are not published: ${missing}.`);
      return;
    }
    if (!isMinor && (!privacyNoticeAccepted || !studentTermsAccepted)) {
      setPaymentError("Please read and acknowledge the Privacy Notice and accept the Student Terms.");
      return;
    }

    setIsSubmitting(true);
    try {
      const checkoutData = buildCheckoutData();
      const payment = await initializePayment(checkoutData);
      await handlePaymentResponse(payment, checkoutData);
    } catch (error: unknown) {
      const message = getErrorMessage(error);
      setPaymentError(message);
      const reference = message.match(/(KPX-TRN-[A-Z0-9-]+)/i)?.[1];
      if (reference) {
        setPaymentRecoveryReference(reference);
        setPaymentRecoveryMessage("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuardianVerification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isVerifyingGuardian || !guardianChallenge || !registrationLegalDocuments || !pendingCheckoutData) return;

    setGuardianError("");
    if (!/^\d{6}$/.test(guardianCode)) {
      setGuardianError("Enter the six-digit code sent to the guardian email address.");
      return;
    }
    if (!guardianAccepted || !guardianPrivacyAccepted || !guardianTermsAccepted) {
      setGuardianError("The parent or guardian must acknowledge the Privacy Notice and accept the Student Terms and Guardian Authorization.");
      return;
    }
    const missingForGuardian = getMissingRegistrationLegalDocuments(registrationLegalDocuments, true);
    if (!registrationLegalDocuments || missingForGuardian.length > 0) {
      setGuardianError(`The current registration legal documents are unavailable: ${missingForGuardian.join(", ")}. Reload the page and try again.`);
      return;
    }
    const privacyDocument = getLegalDocument("PRIVACY_NOTICE");
    const termsDocument = getLegalDocument("STUDENT_TERMS");
    const authorizationDocument = getLegalDocument("GUARDIAN_AUTHORIZATION");
    if (!privacyDocument || !termsDocument || !authorizationDocument) {
      setGuardianError("One or more required legal documents are missing. Reload the page and try again.");
      return;
    }

    setIsVerifyingGuardian(true);
    try {
      await verifyGuardianAuthorization({
        verificationToken: guardianChallenge.verificationToken,
        code: guardianCode,
        privacyNoticeDocumentId: privacyDocument.id,
        studentTermsDocumentId: termsDocument.id,
        guardianAuthorizationDocumentId: authorizationDocument.id,
        privacyNoticeAcknowledged: true,
        studentTermsAccepted: true,
        authorizationAccepted: true,
      });

      setGuardianChallenge(null);
      const payment = await initializePayment(pendingCheckoutData);
      await handlePaymentResponse(payment, pendingCheckoutData);
    } catch (error: unknown) {
      setGuardianError(getErrorMessage(error));
    } finally {
      setIsVerifyingGuardian(false);
    }
  };

  if (programsLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-background">
        <p className="text-text-muted">Loading programmes...</p>
      </div>
    );
  }

  if (programsError) {
    return (
      <section className="bg-background py-24">
        <Container>
          <div className="mx-auto max-w-xl text-center">
            <h1 className="font-heading text-3xl font-bold text-primary">Unable to load programmes</h1>
            <p className="mt-4 leading-7 text-text-muted">Please try again before proceeding with registration.</p>
            <button
              type="button"
              onClick={() => void refetchPrograms()}
              className="mt-6 rounded-control bg-primary px-6 py-3 font-semibold text-white hover:bg-secondary"
            >
              Try again
            </button>
          </div>
        </Container>
      </section>
    );
  }

  return (
    <section className="min-h-screen bg-background py-10 sm:py-16">
      <Container>
        <Link to="/programs" className="inline-flex items-center gap-2 text-sm font-medium text-text-muted transition hover:text-secondary">
          <ArrowLeft size={16} />
          Back to programmes
        </Link>

        <div className="mx-auto mt-8 grid max-w-5xl gap-10 lg:grid-cols-[1fr_0.85fr] lg:gap-16">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">KPX Academy</p>
            <h1 id="registration-form-title" className="mt-4 font-heading text-4xl font-bold leading-tight text-primary sm:text-5xl">
              Start your learning journey.
            </h1>
            <p className="mt-5 max-w-lg leading-7 text-text-muted">
              Choose your training programme, provide the student's details, and continue to secure checkout.
            </p>

            {guardianChallenge && registrationLegalDocuments ? (
              <form onSubmit={handleGuardianVerification} aria-busy={isVerifyingGuardian} className="mt-9 space-y-6 rounded-card border border-border bg-surface p-6">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.16em] text-secondary">Guardian verification</p>
                  <h2 className="mt-2 font-heading text-2xl font-bold text-primary">Authorization required before payment</h2>
                  <p className="mt-3 text-sm leading-6 text-text-muted">
                    A six-digit code has been queued for <strong>{form.guardianEmail}</strong>. Ask the parent or guardian to enter the code and review the notice below.
                  </p>
                  <p className="mt-2 text-xs text-text-muted">
                    The code expires at {new Date(guardianChallenge.expiresAt).toLocaleTimeString()} on this device's local clock.
                  </p>
                </div>

                <div className="max-h-64 space-y-4 overflow-y-auto rounded-control border border-border bg-background p-4">
                  {registrationLegalDocuments.documents.map((document) => (
                    <details key={document.id} className="border-b border-border pb-3 last:border-0">
                      <summary className="cursor-pointer font-semibold text-primary">{document.title} (version {document.version})</summary>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-text-muted">{document.content}</p>
                      <Link to={document.documentType === "PRIVACY_NOTICE" ? "/privacy" : document.documentType === "STUDENT_TERMS" ? "/terms" : "/guardian-authorization"} className="mt-3 inline-flex text-sm font-semibold text-secondary underline underline-offset-4">
                        Open current published document
                      </Link>
                    </details>
                  ))}
                </div>

                <div>
                  <label htmlFor="guardianCode" className="mb-2 block text-sm font-semibold text-primary">Six-digit verification code</label>
                  <input
                    id="guardianCode"
                    name="guardianCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={guardianCode}
                    onChange={(event) => setGuardianCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    disabled={isVerifyingGuardian}
                    className="w-full rounded-control border border-border bg-background px-4 py-3 text-lg tracking-[0.35em] text-text outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                  />
                </div>

                <label className="flex items-start gap-3 text-sm leading-6 text-text-muted">
                  <input type="checkbox" checked={guardianPrivacyAccepted} onChange={(event) => setGuardianPrivacyAccepted(event.target.checked)} disabled={isVerifyingGuardian} className="mt-1 h-4 w-4 shrink-0 accent-primary" />
                  <span>I have read and acknowledge the current Privacy Notice on behalf of the student.</span>
                </label>
                <label className="flex items-start gap-3 text-sm leading-6 text-text-muted">
                  <input type="checkbox" checked={guardianTermsAccepted} onChange={(event) => setGuardianTermsAccepted(event.target.checked)} disabled={isVerifyingGuardian} className="mt-1 h-4 w-4 shrink-0 accent-primary" />
                  <span>I have read and accept the current Student Terms on behalf of the student.</span>
                </label>
                <label className="flex items-start gap-3 text-sm leading-6 text-text-muted">
                  <input
                    type="checkbox"
                    checked={guardianAccepted}
                    onChange={(event) => setGuardianAccepted(event.target.checked)}
                    disabled={isVerifyingGuardian}
                    className="mt-1 h-4 w-4 shrink-0 accent-primary"
                  />
                  <span>
                    I confirm that I am the student's parent, legal guardian or otherwise authorized carer, that I have authority to act for the student, and that I accept the current Guardian Authorization.
                  </span>
                </label>

                <p className="text-xs leading-5 text-text-muted">
                  Email verification confirms access to the mailbox only. The person completing this step remains responsible for the accuracy of their guardian relationship and authority declaration.
                </p>

                {guardianError && <div role="alert" className="rounded-control border border-error/20 bg-error/5 p-4 text-sm text-error">{guardianError}</div>}

                <button
                  type="submit"
                  disabled={isVerifyingGuardian || !guardianCode || !guardianAccepted || !guardianPrivacyAccepted || !guardianTermsAccepted}
                  className="flex w-full items-center justify-center gap-2 rounded-control bg-primary px-6 py-4 font-semibold text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isVerifyingGuardian ? "Verifying guardian..." : "Verify and continue to payment"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGuardianChallenge(null);
                    setGuardianCode("");
                    setGuardianAccepted(false);
                    setGuardianPrivacyAccepted(false);
                    setGuardianTermsAccepted(false);
                    setGuardianError("");
                  }}
                  disabled={isVerifyingGuardian}
                  className="w-full py-2 text-sm font-medium text-text-muted underline underline-offset-4"
                >
                  Return to registration details
                </button>
              </form>
            ) : (
              <form aria-labelledby="registration-form-title" aria-busy={isSubmitting} onSubmit={handleSubmit} noValidate className="mt-9 space-y-6">
                {Object.values(errors).filter(Boolean).length > 0 && (
                  <div role="alert" className="rounded-control border border-error/20 bg-error/5 p-4 text-sm text-error">
                    Please correct the {Object.values(errors).filter(Boolean).length} highlighted {Object.values(errors).filter(Boolean).length === 1 ? "field" : "fields"} before continuing.
                  </div>
                )}

                <div>
                  <label htmlFor="trainingProgramId" className="mb-2 block text-sm font-semibold text-primary">Training programme</label>
                  <select
                    id="trainingProgramId"
                    name="trainingProgramId"
                    required
                    value={form.trainingProgramId}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.trainingProgramId)}
                    className="w-full rounded-control border border-border bg-surface px-4 py-3 text-text outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20 disabled:opacity-60"
                  >
                    <option value="">Select a programme</option>
                    {availablePrograms.map((program) => <option key={program.id} value={program.id}>{program.title}</option>)}
                  </select>
                  {errors.trainingProgramId && <p className="mt-2 text-sm text-error">{errors.trainingProgramId}</p>}
                  {availablePrograms.length === 0 && <p className="mt-2 text-sm text-text-muted">No active programmes are currently available for registration.</p>}
                </div>

                <div>
                  <label htmlFor="fullName" className="mb-2 block text-sm font-semibold text-primary">Student full name</label>
                  <div className="relative">
                    <User size={18} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                    <input
                      id="fullName"
                      name="fullName"
                      required
                      type="text"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={handleChange}
                      placeholder="Enter the student's full name"
                      disabled={isSubmitting}
                      aria-invalid={Boolean(errors.fullName)}
                      className="w-full rounded-control border border-border bg-surface py-3 pl-10 pr-4 text-text outline-none transition placeholder:text-text-muted focus:border-secondary focus:ring-2 focus:ring-secondary/20 disabled:opacity-60"
                    />
                  </div>
                  {errors.fullName && <p className="mt-2 text-sm text-error">{errors.fullName}</p>}
                </div>

                <div>
                  <label htmlFor="email" className="mb-2 block text-sm font-semibold text-primary">Student email address</label>
                  <div className="relative">
                    <Mail size={18} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                    <input
                      id="email"
                      name="email"
                      required
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="student@example.com"
                      disabled={isSubmitting}
                      aria-invalid={Boolean(errors.email)}
                      className="w-full rounded-control border border-border bg-surface py-3 pl-10 pr-4 text-text outline-none transition placeholder:text-text-muted focus:border-secondary focus:ring-2 focus:ring-secondary/20 disabled:opacity-60"
                    />
                  </div>
                  {errors.email && <p className="mt-2 text-sm text-error">{errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="ageBand" className="mb-2 block text-sm font-semibold text-primary">Student age range</label>
                  <select
                    id="ageBand"
                    name="ageBand"
                    required
                    value={form.ageBand}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.ageBand)}
                    className="w-full rounded-control border border-border bg-surface px-4 py-3 text-text outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20 disabled:opacity-60"
                  >
                    <option value="">Select age range</option>
                    <option value="UNDER_13">Under 13</option>
                    <option value="AGE_13_TO_17">13–17</option>
                    <option value="AGE_18_PLUS">18 or older</option>
                  </select>
                  {errors.ageBand && <p className="mt-2 text-sm text-error">{errors.ageBand}</p>}
                  <p className="mt-2 text-xs leading-5 text-text-muted">KPX Academy asks for an age range rather than an exact date of birth.</p>
                </div>

                {isMinor && (
                  <>
                    <div>
                      <label htmlFor="ageDeclaredBy" className="mb-2 block text-sm font-semibold text-primary">Who is completing this age declaration?</label>
                      <select
                        id="ageDeclaredBy"
                        name="ageDeclaredBy"
                        value={form.ageDeclaredBy}
                        onChange={handleChange}
                        disabled={isSubmitting}
                        className="w-full rounded-control border border-border bg-surface px-4 py-3 text-text outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                      >
                        <option value="STUDENT">The student</option>
                        <option value="PARENT_OR_GUARDIAN">Parent or guardian</option>
                      </select>
                    </div>

                    <div className="rounded-card border border-border bg-background p-5">
                      <h2 className="font-heading text-xl font-bold text-primary">Parent or guardian details</h2>
                      <p className="mt-2 text-sm leading-6 text-text-muted">A parent, legal guardian or authorized carer must verify their email and affirmatively authorize the registration before payment can proceed.</p>
                      <div className="mt-4 space-y-4">
                        <div>
                          <label htmlFor="guardianName" className="mb-2 block text-sm font-semibold text-primary">Guardian full name</label>
                          <input
                            id="guardianName"
                            name="guardianName"
                            type="text"
                            autoComplete="name"
                            value={form.guardianName}
                            onChange={handleChange}
                            disabled={isSubmitting}
                            className="w-full rounded-control border border-border bg-surface px-4 py-3 text-text outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                          />
                          {errors.guardianName && <p className="mt-2 text-sm text-error">{errors.guardianName}</p>}
                        </div>
                        <div>
                          <label htmlFor="guardianEmail" className="mb-2 block text-sm font-semibold text-primary">Guardian email address</label>
                          <input
                            id="guardianEmail"
                            name="guardianEmail"
                            type="email"
                            autoComplete="email"
                            value={form.guardianEmail}
                            onChange={handleChange}
                            disabled={isSubmitting}
                            placeholder="parent@example.com"
                            className="w-full rounded-control border border-border bg-surface px-4 py-3 text-text outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                          />
                          {errors.guardianEmail && <p className="mt-2 text-sm text-error">{errors.guardianEmail}</p>}
                        </div>
                        <div>
                          <label htmlFor="guardianRelationship" className="mb-2 block text-sm font-semibold text-primary">Relationship to student</label>
                          <select
                            id="guardianRelationship"
                            name="guardianRelationship"
                            value={form.guardianRelationship}
                            onChange={handleChange}
                            disabled={isSubmitting}
                            className="w-full rounded-control border border-border bg-surface px-4 py-3 text-text outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                          >
                            <option value="PARENT">Parent</option>
                            <option value="LEGAL_GUARDIAN">Legal guardian</option>
                            <option value="OTHER_AUTHORIZED_CARER">Other authorized carer</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {!isMinor && registrationLegalDocuments && (
                  <div className="space-y-4 rounded-card border border-border bg-background p-5">
                    <h2 className="font-heading text-xl font-bold text-primary">Required legal documents</h2>
                    {(["PRIVACY_NOTICE", "STUDENT_TERMS"] as const).map((type) => {
                      const document = getLegalDocument(type);
                      return document ? (
                        <details key={document.id} className="rounded-control border border-border bg-surface p-4">
                          <summary className="cursor-pointer font-semibold text-primary">{document.title} (version {document.version})</summary>
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-text-muted">{document.content}</p>
                          <Link to={type === "PRIVACY_NOTICE" ? "/privacy" : "/terms"} className="mt-3 inline-flex text-sm font-semibold text-secondary underline underline-offset-4">
                            Open current published document
                          </Link>
                        </details>
                      ) : (
                        <p key={type} className="text-sm text-error">The current {type.replaceAll("_", " ").toLowerCase()} is not published.</p>
                      );
                    })}
                    <label className="flex items-start gap-3 text-sm leading-6 text-text-muted">
                      <input type="checkbox" checked={privacyNoticeAccepted} onChange={(event) => setPrivacyNoticeAccepted(event.target.checked)} disabled={isSubmitting} className="mt-1 h-4 w-4 shrink-0 accent-primary" />
                      <span>I have read and acknowledge the current Privacy Notice.</span>
                    </label>
                    <label className="flex items-start gap-3 text-sm leading-6 text-text-muted">
                      <input type="checkbox" checked={studentTermsAccepted} onChange={(event) => setStudentTermsAccepted(event.target.checked)} disabled={isSubmitting} className="mt-1 h-4 w-4 shrink-0 accent-primary" />
                      <span>I have read and accept the current Student Terms.</span>
                    </label>
                  </div>
                )}

                {legalDocumentsLoading && <p className="text-sm text-text-muted">Loading current legal documents...</p>}
                {legalDocumentsError && <p role="alert" className="text-sm text-error">Unable to load legal documents: {legalDocumentsError}</p>}
                {registrationLegalDocuments && missingForCurrentAge.length > 0 ? (
                  <p role="status" className="rounded-control border border-border bg-surface p-4 text-sm text-text-muted">
                    Registration cannot proceed until the Academy publishes: {missingForCurrentAge.join(", ")}.
                  </p>
                ) : null}
                {paymentError && <div role="alert" className="rounded-control border border-error/20 bg-error/5 p-4 text-sm text-error">{paymentError}</div>}
                {paymentRecoveryReference && (
                  <div className="space-y-3 rounded-control border border-border bg-background p-4">
                    <div>
                      <p className="text-sm font-semibold text-primary">Previous payment recovery</p>
                      <p className="mt-1 break-all text-xs text-text-muted">Reference: {paymentRecoveryReference}</p>
                      <p className="mt-2 text-sm leading-6 text-text-muted">Check this exact Paystack reference before attempting another checkout. A new payment must not be started while the previous transaction is unresolved.</p>
                    </div>
                    {paymentRecoveryMessage && <p role="status" className="text-sm leading-6 text-primary">{paymentRecoveryMessage}</p>}
                    <button
                      type="button"
                      onClick={() => void handleCheckPreviousPayment()}
                      disabled={isCheckingPayment}
                      className="w-full rounded-control border border-primary px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isCheckingPayment ? "Checking with Paystack..." : "Check previous payment"}
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || availablePrograms.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-control bg-primary px-6 py-4 font-semibold text-white transition hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Preparing secure checkout...
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={18} />
                      Continue
                    </>
                  )}
                </button>

                <p className="text-center text-sm leading-6 text-text-muted">
                  Adult registrations continue to Paystack. Under-18 registrations require guardian authorization first.
                </p>
              </form>
            )}
          </div>

          <aside className="h-fit rounded-card border border-border bg-surface p-6 sm:p-8 lg:mt-10">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-secondary">Registration summary</p>
            <h2 className="mt-5 font-heading text-2xl font-bold text-primary">{selectedProgram?.title ?? "Select a programme"}</h2>
            {selectedProgram?.shortDescription && <p className="mt-3 leading-7 text-text-muted">{selectedProgram.shortDescription}</p>}
            <div className="my-6 border-t border-border" />
            <div className="flex items-start justify-between gap-4">
              <span className="text-sm text-text-muted">Programme fee</span>
              <span className="text-right font-heading text-xl font-bold text-primary">
                {selectedProgram ? formatPrice(selectedProgram.price, selectedProgram.currency) : "—"}
              </span>
            </div>
            {selectedProgram?.duration && (
              <div className="mt-5 flex justify-between gap-4 text-sm">
                <span className="text-text-muted">Duration</span>
                <span className="text-right font-medium text-primary">{selectedProgram.duration}</span>
              </div>
            )}
            {selectedProgram?.deliveryMode && (
              <div className="mt-4 flex justify-between gap-4 text-sm">
                <span className="text-text-muted">Delivery</span>
                <span className="text-right font-medium text-primary">
                  {selectedProgram.deliveryMode === "PHYSICAL"
                    ? "In-person"
                    : selectedProgram.deliveryMode === "ONLINE"
                      ? "Online"
                      : selectedProgram.deliveryMode === "HYBRID"
                        ? "Hybrid"
                        : selectedProgram.deliveryMode}
                </span>
              </div>
            )}
            <div className="mt-6 rounded-control bg-background p-4">
              <p className="text-sm font-semibold text-primary">Secure payment</p>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Payment is processed through Paystack. Registration confirmation and access instructions depend on successful backend payment verification.
              </p>
            </div>
          </aside>
        </div>
      </Container>
    </section>
  );
}
