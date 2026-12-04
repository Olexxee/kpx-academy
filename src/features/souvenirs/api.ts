import { registrationApi } from "../../lib/registrationApi";
import { prepareUploadFiles } from "../../lib/fileCompression";
import type { SouvenirEnquiryResult, SouvenirGuestEnquiry, SouvenirGuestOrder, SouvenirOrderResult, SouvenirProduct, SouvenirPricingSchedule } from "./types";

interface Envelope<T> { success: boolean; message?: string; data: T; }

export const getSouvenirProducts = async (): Promise<SouvenirProduct[]> =>
  (await registrationApi.get<Envelope<SouvenirProduct[]>>("/souvenirs")).data.data;

export const getSouvenirProduct = async (slug: string): Promise<SouvenirProduct> =>
  (await registrationApi.get<Envelope<SouvenirProduct>>(`/souvenirs/${encodeURIComponent(slug)}`)).data.data;

export const createSouvenirOrder = async (payload: {
  customerName: string; customerEmail: string; customerWhatsApp: string;
  productId: string; quantity: number; colorSelections: Array<{ name: string; colorHex: string }>; customerNotes?: string;
}): Promise<SouvenirOrderResult> =>
  (await registrationApi.post<Envelope<SouvenirOrderResult>>("/souvenirs/orders", payload)).data.data;

export const createSouvenirEnquiry = async (payload: {
  customerName: string; customerEmail: string; customerWhatsApp: string;
  productId?: string; requestedQuantity?: number; designDescription: string; media: File[];
}): Promise<SouvenirEnquiryResult> => {
  const form = new FormData();
  form.append("customerName", payload.customerName);
  form.append("customerEmail", payload.customerEmail);
  form.append("customerWhatsApp", payload.customerWhatsApp);
  if (payload.productId) form.append("productId", payload.productId);
  if (payload.requestedQuantity) form.append("requestedQuantity", String(payload.requestedQuantity));
  form.append("designDescription", payload.designDescription);
  const media = await prepareUploadFiles(payload.media);
  media.forEach((file) => form.append("media", file));
  return (await registrationApi.post<Envelope<SouvenirEnquiryResult>>("/souvenirs/enquiries", form)).data.data;
};

export const getGuestSouvenirOrder = async (token: string): Promise<SouvenirGuestOrder> =>
  (await registrationApi.get<Envelope<SouvenirGuestOrder>>(`/souvenirs/orders/access/${encodeURIComponent(token)}`)).data.data;

export const getGuestSouvenirEnquiry = async (token: string): Promise<SouvenirGuestEnquiry> =>
  (await registrationApi.get<Envelope<SouvenirGuestEnquiry>>(`/souvenirs/enquiries/access/${encodeURIComponent(token)}`)).data.data;

export const respondToSouvenirQuote = async (token: string, quoteId: string, decision: "ACCEPT" | "DECLINE") =>
  (await registrationApi.post<Envelope<unknown>>(
    `/souvenirs/enquiries/access/${encodeURIComponent(token)}/quote-response`,
    { quoteId, decision },
  )).data;

 
// Versioned, whole-schedule pricing administration.
export const getAdminSouvenirPricingSchedule = async (productId: string): Promise<SouvenirPricingSchedule> =>
  (await registrationApi.get<Envelope<SouvenirPricingSchedule>>(
    `/souvenirs/admin/products/${encodeURIComponent(productId)}/pricing-schedule`,
  )).data.data;

export const replaceAdminSouvenirPricingSchedule = async (productId: string, payload: {
  expectedVersion: number;
  bands: Array<{ minQuantity: number; unitPrice: string }>;
}): Promise<SouvenirPricingSchedule> =>
  (await registrationApi.put<Envelope<SouvenirPricingSchedule>>(
    `/souvenirs/admin/products/${encodeURIComponent(productId)}/pricing-schedule`,
    payload,
  )).data.data;

// Authenticated catalogue administration.
export const getAdminSouvenirProducts = async (): Promise<SouvenirProduct[]> =>
  (await registrationApi.get<Envelope<SouvenirProduct[]>>("/souvenirs/admin/products")).data.data;

export const createAdminSouvenirProduct = async (payload: Record<string, unknown>): Promise<SouvenirProduct> =>
  (await registrationApi.post<Envelope<SouvenirProduct>>("/souvenirs/admin/products", payload)).data.data;

export const updateAdminSouvenirProduct = async (id: string, payload: Record<string, unknown>): Promise<SouvenirProduct> =>
  (await registrationApi.patch<Envelope<SouvenirProduct>>(`/souvenirs/admin/products/${encodeURIComponent(id)}`, payload)).data.data;

export const setAdminSouvenirProductActive = async (id: string, active: boolean): Promise<SouvenirProduct> =>
  (await registrationApi.patch<Envelope<SouvenirProduct>>(`/souvenirs/admin/products/${encodeURIComponent(id)}/status`, { active })).data.data;

export const createAdminSouvenirPriceTier = async (productId: string, payload: {
  label: string; minQuantity: number; maxQuantity?: number | null; unitPrice: number; currency: string; displayOrder?: number;
}) => (await registrationApi.post<Envelope<SouvenirProduct["priceTiers"][number]>>(
  `/souvenirs/admin/products/${encodeURIComponent(productId)}/price-tiers`, payload,
)).data.data;

export const setAdminSouvenirPriceTierActive = async (tierId: string, active: boolean) =>
  (await registrationApi.patch<Envelope<SouvenirProduct["priceTiers"][number]>>(
    `/souvenirs/admin/price-tiers/${encodeURIComponent(tierId)}/status`, { active },
  )).data.data;

export const uploadAdminSouvenirProductMedia = async (productId: string, files: File[]) => {
  const form = new FormData();
  const optimizedFiles = await prepareUploadFiles(files);
  optimizedFiles.forEach((file) => form.append("media", file));
  const path = "/souvenirs/admin/products/" + encodeURIComponent(productId) + "/media/upload";
  const response = await registrationApi.post<Envelope<SouvenirProduct["media"]>>(path, form);
  return response.data.data;
};

export const updateAdminSouvenirProductMedia = async (mediaId: string, payload: { isPrimary?: boolean; altText?: string | null; sortOrder?: number }) =>
  (await registrationApi.patch<Envelope<SouvenirProduct["media"][number]>>(
    `/souvenirs/admin/media/${encodeURIComponent(mediaId)}`, payload,
  )).data.data;

export const deleteAdminSouvenirProductMedia = async (mediaId: string) =>
  (await registrationApi.delete<Envelope<{ id: string; deleted?: boolean; promotedMediaId?: string | null }>>(
    `/souvenirs/admin/media/${encodeURIComponent(mediaId)}`,
  )).data.data;

export const deleteAdminSouvenirProduct = async (productId: string) =>
  (await registrationApi.delete<Envelope<{ id: string; deleted: boolean }>>(
    `/souvenirs/admin/products/${encodeURIComponent(productId)}`,
  )).data.data;

export const archiveAdminSouvenirProduct = async (productId: string) =>
  (await registrationApi.post<Envelope<SouvenirProduct>>(
    `/souvenirs/admin/products/${encodeURIComponent(productId)}/archive`, {},
  )).data.data;

export const restoreAdminSouvenirProduct = async (productId: string) =>
  (await registrationApi.post<Envelope<SouvenirProduct>>(
    `/souvenirs/admin/products/${encodeURIComponent(productId)}/restore`, {},
  )).data.data;

export const verifyAdminCommercePayment = async (reference: string) => {
  const path = "/payments/admin/verify/" + encodeURIComponent(reference);
  return (await registrationApi.post<Envelope<{ reference: string; status: string; souvenirOrderStatus?: string | null }>>(path, {})).data.data;
};

export const verifySouvenirPayment = async (reference: string) => {
  const path = "/payments/verify/" + encodeURIComponent(reference);
  return (await registrationApi.get<Envelope<{ status: string; souvenirOrderStatus?: string | null }>>(path)).data.data;
};

export const retryGuestSouvenirPayment = async (token: string) => {
  const path = "/souvenirs/orders/access/" + encodeURIComponent(token) + "/payment";
  return (await registrationApi.post<Envelope<{ authorizationUrl: string; reference: string; amount: number | string; currency: string }>>(path, {})).data.data;
};

export const updateAdminSouvenirPriceTier = async (tierId: string, payload: {
  label?: string; minQuantity?: number; maxQuantity?: number | null; unitPrice?: number; currency?: string; displayOrder?: number;
}) => (await registrationApi.patch<Envelope<SouvenirProduct["priceTiers"][number]>>(
  `/souvenirs/admin/price-tiers/${encodeURIComponent(tierId)}`, payload,
)).data.data;

export const createAdminSouvenirColorOption = async (productId: string, payload: {
  name: string; colorHex: string; displayOrder?: number;
}) => (await registrationApi.post<Envelope<SouvenirProduct["colorOptions"][number]>>(
  `/souvenirs/admin/products/${encodeURIComponent(productId)}/colors`, payload,
)).data.data;

export const updateAdminSouvenirColorOption = async (colorId: string, payload: {
  name?: string; colorHex?: string; displayOrder?: number;
}) => (await registrationApi.patch<Envelope<SouvenirProduct["colorOptions"][number]>>(
  `/souvenirs/admin/colors/${encodeURIComponent(colorId)}`, payload,
)).data.data;

export const setAdminSouvenirColorOptionActive = async (colorId: string, active: boolean) =>
  (await registrationApi.patch<Envelope<SouvenirProduct["colorOptions"][number]>>(
    `/souvenirs/admin/colors/${encodeURIComponent(colorId)}/status`, { active },
  )).data.data;

export const deleteAdminSouvenirPriceTier = async (tierId: string) =>
  (await registrationApi.delete<Envelope<{ id: string; deleted: boolean }>>(
    `/souvenirs/admin/price-tiers/${encodeURIComponent(tierId)}`,
  )).data.data;


export interface AdminSouvenirOrder {
  id: string;
  publicReference: string;
  customerName: string;
  customerEmail: string;
  customerWhatsApp: string;
  productNameSnapshot: string;
  quantity: number;
  unitPriceSnapshot: number | string;
  totalPriceSnapshot: number | string;
  currency: string;
  status: string;
  customerNotes?: string | null;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  colorSelections: Array<{ nameSnapshot: string; colorHexSnapshot: string }>;
  product?: { id: string; name: string; slug: string } | null;
  payments?: Array<{ id: string; reference: string; amount: number | string; currency: string; status: string; paidAt?: string | null; createdAt: string }>;
}

export interface AdminSouvenirOrderPage {
  items: AdminSouvenirOrder[];
  pagination: { page: number; limit: number; total: number };
}

export const getAdminSouvenirOrders = async (status: string, page: number, limit = 10): Promise<AdminSouvenirOrderPage> =>
  (await registrationApi.get<Envelope<AdminSouvenirOrderPage>>("/souvenirs/admin/orders", {
    params: { page, limit, ...(status ? { status } : {}) },
  })).data.data;

export const updateAdminSouvenirOrder = async (id: string, payload: { status?: string; adminNotes?: string | null }): Promise<AdminSouvenirOrder> =>
  (await registrationApi.patch<Envelope<AdminSouvenirOrder>>(
    `/souvenirs/admin/orders/${encodeURIComponent(id)}`, payload,
  )).data.data;


export interface SouvenirGuestAccessChallenge {
  challengeToken: string;
  expiresInSeconds: number;
  message: string;
}
export interface SouvenirGuestAccessSession {
  accessToken: string;
  expiresAt: string;
  accessUrlPath: string;
}
export const requestGuestSouvenirEnquiryAccessCode = async (reference: string): Promise<SouvenirGuestAccessChallenge> =>
  (await registrationApi.post<Envelope<SouvenirGuestAccessChallenge>>(
    "/souvenirs/enquiries/track/request", { reference: reference.trim().toUpperCase() },
  )).data.data;
export const verifyGuestSouvenirEnquiryAccessCode = async (payload: { reference: string; challengeToken: string; code: string }): Promise<SouvenirGuestAccessSession> =>
  (await registrationApi.post<Envelope<SouvenirGuestAccessSession>>(
    "/souvenirs/enquiries/track/verify", { ...payload, reference: payload.reference.trim().toUpperCase() },
  )).data.data;
export const getGuestSouvenirEnquiryByCredentials = async (reference: string, token: string): Promise<SouvenirGuestEnquiry> =>
  (await registrationApi.get<Envelope<SouvenirGuestEnquiry>>(
    `/souvenirs/enquiries/access/${encodeURIComponent(reference)}/${encodeURIComponent(token)}`,
  )).data.data;
export const respondToSouvenirQuoteByCredentials = async (reference: string, token: string, quoteId: string, decision: "ACCEPT" | "DECLINE") =>
  (await registrationApi.post<Envelope<unknown>>(
    `/souvenirs/enquiries/access/${encodeURIComponent(reference)}/${encodeURIComponent(token)}/quote-response`,
    { quoteId, decision },
  )).data;
