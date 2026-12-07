import { registrationApi } from "../../lib/registrationApi";

export type LegalDocumentType =
  | "PRIVACY_NOTICE"
  | "STUDENT_TERMS"
  | "WEBSITE_TERMS"
  | "REFUND_POLICY"
  | "COPYRIGHT_POLICY"
  | "COOKIE_NOTICE"
  | "MEDIA_RELEASE"
  | "MARKETING_NOTICE"
  | "GUARDIAN_AUTHORIZATION";

export type LegalDocumentStatus = "DRAFT" | "IN_REVIEW" | "APPROVED" | "PUBLISHED" | "RETIRED";

export interface LegalDocumentRecord {
  id: string;
  documentType: LegalDocumentType;
  version: string;
  title: string;
  content: string;
  contentHash: string;
  status: LegalDocumentStatus;
  effectiveAt: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  retiredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface LegalDocumentDraftInput {
  documentType: LegalDocumentType;
  version: string;
  title: string;
  content: string;
  effectiveAt?: string;
}

export interface LegalDocumentDraftUpdate {
  title?: string;
  content?: string;
  effectiveAt?: string;
}

export interface LegalDocumentApprovalEvidence {
  legalCounselReviewConfirmed: true;
  privacyReviewConfirmed: true;
  academyFactsVerified: true;
  approvalReference: string;
}

export interface LegalDocumentAuditEvent {
  id: string;
  actorAdminId: string | null;
  actorNameSnapshot: string | null;
  actorRoleSnapshot: string | null;
  action: string;
  outcome: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export const getAdminLegalDocuments = async (): Promise<LegalDocumentRecord[]> => {
  const response = await registrationApi.get<ApiEnvelope<LegalDocumentRecord[]>>("/legal-documents/admin");
  return response.data.data;
};

export const createLegalDocumentDraft = async (data: LegalDocumentDraftInput): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.post<ApiEnvelope<LegalDocumentRecord>>("/legal-documents/admin", data);
  return response.data.data;
};

export const updateLegalDocumentDraft = async (id: string, data: LegalDocumentDraftUpdate): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.patch<ApiEnvelope<LegalDocumentRecord>>(`/legal-documents/admin/${encodeURIComponent(id)}`, data);
  return response.data.data;
};

export const submitLegalDocumentForReview = async (id: string): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.post<ApiEnvelope<LegalDocumentRecord>>(
    `/legal-documents/admin/${encodeURIComponent(id)}/submit-for-review`,
  );
  return response.data.data;
};

export const approveLegalDocument = async (
  id: string,
  evidence: LegalDocumentApprovalEvidence,
): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.post<ApiEnvelope<LegalDocumentRecord>>(
    `/legal-documents/admin/${encodeURIComponent(id)}/approve`,
    evidence,
  );
  return response.data.data;
};

export const requestLegalDocumentChanges = async (id: string, reason: string): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.post<ApiEnvelope<LegalDocumentRecord>>(
    `/legal-documents/admin/${encodeURIComponent(id)}/request-changes`,
    { reason },
  );
  return response.data.data;
};

export const getLegalDocumentHistory = async (id: string): Promise<LegalDocumentAuditEvent[]> => {
  const response = await registrationApi.get<ApiEnvelope<LegalDocumentAuditEvent[]>>(
    `/legal-documents/admin/${encodeURIComponent(id)}/history`,
  );
  return response.data.data;
};

export const publishLegalDocument = async (id: string): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.post<ApiEnvelope<LegalDocumentRecord>>(`/legal-documents/admin/${encodeURIComponent(id)}/publish`);
  return response.data.data;
};

export const retireLegalDocument = async (id: string): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.post<ApiEnvelope<LegalDocumentRecord>>(`/legal-documents/admin/${encodeURIComponent(id)}/retire`);
  return response.data.data;
};

export const getPublicLegalDocument = async (documentType: LegalDocumentType): Promise<LegalDocumentRecord> => {
  const response = await registrationApi.get<ApiEnvelope<LegalDocumentRecord>>(
    `/legal-documents/public/${encodeURIComponent(documentType)}`,
  );
  return response.data.data;
};
