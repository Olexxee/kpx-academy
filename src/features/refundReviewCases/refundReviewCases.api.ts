import { registrationApi } from "../../lib/registrationApi";

export type RefundReviewCaseStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";

export interface RefundReviewAdminAssignee {
  id: string;
  name: string;
  role: "ADMIN" | "SUPER_ADMIN";
}

export interface RefundReviewCasePayment {
  id: string;
  reference: string;
  providerReference: string | null;
  amount: string | number;
  currency: string;
  status: string;
  paidAt: string | null;
  registrationId: string | null;
  souvenirOrderId: string | null;
  workshopBookingId: string | null;
}

export interface RefundReviewCaseRefund {
  id: string;
  providerRefundId: string | null;
  reference: string | null;
  amount: string | number;
  currency: string;
  status: string;
  refundedAt: string | null;
  expectedAt: string | null;
}

export interface RefundReviewCaseWebhook {
  id: string;
  eventType: string;
  transactionReference: string | null;
  refundReference: string | null;
  refundStatus: string | null;
  amount: string | number | null;
  currency: string | null;
  receivedAt: string;
  processedAt: string | null;
  processingError: string | null;
}

export interface RefundReviewCaseEvent {
  id: string;
  eventType: string;
  previousStatus: RefundReviewCaseStatus | null;
  newStatus: RefundReviewCaseStatus | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actorAdminId: string | null;
  actorNameSnapshot: string | null;
  actorRoleSnapshot: string | null;
  actorAdmin?: { id: string; name: string; role: string } | null;
}

export interface RefundReviewCaseRecord {
  id: string;
  paymentId: string | null;
  refundId: string | null;
  sourceWebhookEventId: string | null;
  reasonCode: string;
  summary: string;
  details: Record<string, unknown> | null;
  status: RefundReviewCaseStatus;
  assignedAdminId: string | null;
  resolution: string | null;
  resolvedByAdminId: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  payment?: RefundReviewCasePayment | null;
  refund?: RefundReviewCaseRefund | null;
  sourceWebhookEvent?: RefundReviewCaseWebhook | null;
  assignedAdmin?: { id: string; name: string; email: string; role: string; active: boolean } | null;
  resolvedByAdmin?: { id: string; name: string; email: string; role: string } | null;
  events?: RefundReviewCaseEvent[];
}

export interface RefundReviewCaseListResponse {
  cases: RefundReviewCaseRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
  pagination?: RefundReviewCaseListResponse["pagination"];
}

export interface ListRefundReviewCasesParams {
  status?: RefundReviewCaseStatus;
  reasonCode?: string;
  paymentId?: string;
  assignedAdminId?: string;
  page?: number;
  limit?: number;
}

export interface UpdateRefundReviewCaseInput {
  status?: RefundReviewCaseStatus;
  assignedAdminId?: string | null;
  resolution?: string;
  reason: string;
}

export const listAdminRefundReviewCases = async (
  params: ListRefundReviewCasesParams,
): Promise<RefundReviewCaseListResponse> => {
  const response = await registrationApi.get<Envelope<RefundReviewCaseRecord[]>>(
    "/refund-review-cases/admin",
    { params },
  );
  return {
    cases: response.data.data,
    pagination: response.data.pagination ?? {
      page: 1,
      limit: params.limit ?? 25,
      total: response.data.data.length,
      totalPages: 1,
    },
  };
};

export const getAdminRefundReviewCase = async (id: string): Promise<RefundReviewCaseRecord> => {
  const response = await registrationApi.get<Envelope<RefundReviewCaseRecord>>(
    `/refund-review-cases/admin/${encodeURIComponent(id)}`,
  );
  return response.data.data;
};

export const updateAdminRefundReviewCase = async (
  id: string,
  data: UpdateRefundReviewCaseInput,
): Promise<RefundReviewCaseRecord> => {
  const response = await registrationApi.patch<Envelope<RefundReviewCaseRecord>>(
    `/refund-review-cases/admin/${encodeURIComponent(id)}`,
    data,
  );
  return response.data.data;
};


export const listActiveRefundReviewAssignees = async (): Promise<RefundReviewAdminAssignee[]> => {
  const response = await registrationApi.get<Envelope<RefundReviewAdminAssignee[]>>(
    "/refund-review-cases/admin/assignees",
  );
  return response.data.data;
};
