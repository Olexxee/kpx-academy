import { registrationApi } from "../../lib/registrationApi";

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type RegistrationAgeBand = "UNDER_13" | "AGE_13_TO_17" | "AGE_18_PLUS";
export type AgeDeclaredBy = "STUDENT" | "PARENT_OR_GUARDIAN";
export type GuardianRelationship = "PARENT" | "LEGAL_GUARDIAN" | "OTHER_AUTHORIZED_CARER";

export interface InitializePaymentData {
  name: string;
  email: string;
  trainingProgramId: string;
  ageBand: RegistrationAgeBand;
  ageDeclaredBy: AgeDeclaredBy;
  privacyNoticeDocumentId?: string;
  studentTermsDocumentId?: string;
  privacyNoticeAcknowledged?: true;
  studentTermsAccepted?: true;
  guardian?: {
    fullName: string;
    email: string;
    relationship: GuardianRelationship;
  };
}

export interface GuardianVerificationRequiredResponse {
  registrationId: string;
  guardianVerificationRequired: true;
  verificationToken: string;
  expiresAt: string;
  message: string;
}

export interface PaymentInitializedResponse {
  registrationId: string;
  guardianVerificationRequired: false;
  paymentId: string;
  reference: string;
  authorizationUrl: string;
  accessCode: string;
  amount: string | number;
  currency: string;
}

export type InitializePaymentResponse =
  | GuardianVerificationRequiredResponse
  | PaymentInitializedResponse;

export interface RegistrationLegalDocument {
  id: string;
  documentType: "PRIVACY_NOTICE" | "STUDENT_TERMS" | "GUARDIAN_AUTHORIZATION";
  version: string;
  title: string;
  content: string;
  contentHash: string;
  effectiveAt: string | null;
  publishedAt: string | null;
}

export interface RegistrationLegalDocumentsResponse {
  documents: RegistrationLegalDocument[];
  missingTypes: string[];
  conditionalMissingTypes?: string[];
}

export interface GuardianAuthorizationDocument {
  id: string;
  documentType: "GUARDIAN_AUTHORIZATION";
  version: string;
  title: string;
  content: string;
  contentHash: string;
  effectiveAt: string | null;
  publishedAt: string | null;
}

export interface VerifyGuardianAuthorizationData {
  verificationToken: string;
  code: string;
  privacyNoticeDocumentId: string;
  studentTermsDocumentId: string;
  guardianAuthorizationDocumentId: string;
  privacyNoticeAcknowledged: true;
  studentTermsAccepted: true;
  authorizationAccepted: true;
}

export interface VerifyPaymentResponse {
  reference: string;
  status: "PENDING" | "SUCCESS" | "PARTIALLY_REFUNDED" | "REFUNDED" | "FAILED" | "ABANDONED" | "REVERSED";
  registrationStatus?: "PENDING" | "PAID" | "CANCELLED" | "EXPIRED" | null;
  registrationNeedsReview?: boolean;
  souvenirOrderStatus?: string | null;
  souvenirPaymentNeedsReview?: boolean;
  workshopBookingStatus?: string | null;
  workshopPaymentNeedsReview?: boolean;
  alreadyProcessed: boolean;
}

export const initializePayment = async (
  data: InitializePaymentData,
): Promise<InitializePaymentResponse> => {
  const response = await registrationApi.post<
    ApiEnvelope<InitializePaymentResponse>
  >("/payments/initialize", data);

  return response.data.data;
};

export const getRegistrationLegalDocuments = async (): Promise<RegistrationLegalDocumentsResponse> => {
  const response = await registrationApi.get<
    ApiEnvelope<RegistrationLegalDocumentsResponse>
  >("/legal-documents/registration");

  return response.data.data;
};

export const getGuardianAuthorizationDocument = async (): Promise<GuardianAuthorizationDocument> => {
  const response = await registrationApi.get<
    ApiEnvelope<GuardianAuthorizationDocument>
  >("/registrations/guardian-authorization-document");

  return response.data.data;
};

export const verifyGuardianAuthorization = async (
  data: VerifyGuardianAuthorizationData,
): Promise<{ verified: boolean; registrationId: string }> => {
  const response = await registrationApi.post<
    ApiEnvelope<{ verified: boolean; registrationId: string }>
  >("/registrations/guardian-verification/verify", data);

  return response.data.data;
};

export const verifyPayment = async (
  reference: string,
): Promise<VerifyPaymentResponse> => {
  const response = await registrationApi.get<
    ApiEnvelope<VerifyPaymentResponse>
  >(`/payments/verify/${encodeURIComponent(reference)}`);

  return response.data.data;
};
