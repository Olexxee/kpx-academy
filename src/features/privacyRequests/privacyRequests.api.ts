import { registrationApi } from "../../lib/registrationApi";

export type PrivacyRequestType =
  | "ACCESS"
  | "CORRECTION"
  | "ERASURE"
  | "RESTRICTION"
  | "OBJECTION"
  | "PORTABILITY"
  | "CONSENT_WITHDRAWAL"
  | "COMPLAINT";

export type PrivacyRequesterType = "STUDENT" | "GUARDIAN" | "FORMER_STUDENT" | "OTHER";

export type PrivacyRequestStatus =
  | "RECEIVED"
  | "IDENTITY_CHECK"
  | "IN_REVIEW"
  | "AWAITING_INFORMATION"
  | "APPROVED"
  | "PARTIALLY_APPROVED"
  | "REJECTED"
  | "COMPLETED";

export interface SubmitPrivacyRequestInput {
  requestType: PrivacyRequestType;
  requesterType: PrivacyRequesterType;
  requesterName: string;
  requesterEmail: string;
  details?: string;
}

export interface SubmitPrivacyRequestResult {
  requestReference: string;
  status: "RECEIVED";
  receivedAt: string;
}

export interface PrivacyRequestRecord {
  id: string;
  requestReference: string;
  requestType: PrivacyRequestType;
  requesterType: PrivacyRequesterType;
  registrationId: string | null;
  requesterName: string;
  requesterEmail: string;
  details: string | null;
  status: PrivacyRequestStatus;
  receivedAt: string;
  dueAt: string | null;
  resolvedAt: string | null;
  assignedAdminId: string | null;
  resolutionSummary: string | null;
  decisionReason: string | null;
  identityVerifiedAt: string | null;
  identityVerificationMethod: string | null;
  identityVerificationNote: string | null;
  assignedAdmin?: { id: string; name: string; email: string; role: string } | null;
  registration?: { id: string; name: string; email: string; status: string; trainingProgram?: { id: string; title: string } | null } | null;
}

export interface PrivacyRequestListResponse {
  requests: PrivacyRequestRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface UpdatePrivacyRequestInput {
  status?: PrivacyRequestStatus;
  assignedAdminId?: string | null;
  registrationId?: string | null;
  dueAt?: string | null;
  verifyIdentity?: boolean;
  identityVerificationMethod?: "EMAIL_REPLY" | "KNOWN_ACCOUNT_CHANNEL" | "MANUAL_DOCUMENT_REVIEW" | "GUARDIAN_AUTHORITY_CHECK" | "OTHER";
  identityVerificationNote?: string;
  resolutionSummary?: string;
  decisionReason?: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
  pagination?: PrivacyRequestListResponse["pagination"];
}

export const submitPrivacyRequest = async (data: SubmitPrivacyRequestInput): Promise<SubmitPrivacyRequestResult> => {
  const response = await registrationApi.post<ApiEnvelope<SubmitPrivacyRequestResult>>("/privacy-requests", data);
  return response.data.data;
};

export const listAdminPrivacyRequests = async (params: {
  status?: PrivacyRequestStatus;
  requestType?: PrivacyRequestType;
  page?: number;
  limit?: number;
}): Promise<PrivacyRequestListResponse> => {
  const response = await registrationApi.get<ApiEnvelope<PrivacyRequestRecord[]>>("/privacy-requests/admin", { params });
  return {
    requests: response.data.data,
    pagination: response.data.pagination ?? { page: 1, limit: 25, total: response.data.data.length, totalPages: 1 },
  };
};

export const updateAdminPrivacyRequest = async (
  id: string,
  data: UpdatePrivacyRequestInput,
): Promise<PrivacyRequestRecord> => {
  const response = await registrationApi.patch<ApiEnvelope<PrivacyRequestRecord>>(
    `/privacy-requests/admin/${encodeURIComponent(id)}`,
    data,
  );
  return response.data.data;
};
