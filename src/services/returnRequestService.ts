import { apiRequest } from "./apiClient";

export interface ReturnRequestRecord {
  return_id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  product_id: string;
  product_title: string;
  return_reason: string;
  refund_amount: number;
  requested_date: string;
  requested_date_iso: string;
  return_status: string;
  company_code?: string;
  location_code?: string;
  created_by?: string;
  created_date?: string;
}

export interface ReturnRequestInsertPayload {
  return_id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  product_id: string;
  product_title: string;
  return_reason: string;
  refund_amount: number;
  requested_date: string;
  return_status: string;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date: string;
}

export async function insertReturnRequestApi(
  payload: ReturnRequestInsertPayload
): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/return_requestsInsert",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchReturnRequestsApi(payload: {
  order_id?: string;
  created_by?: string;
  return_status?: string;
  company_code: string;
  location_code: string;
}): Promise<ReturnRequestRecord[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/return_requestsGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => ({
    return_id: String(r.return_id || "").trim(),
    order_id: String(r.order_id || "").trim(),
    order_number: String(r.order_number || "").trim(),
    customer_name: String(r.customer_name || "").trim(),
    product_id: String(r.product_id || "").trim(),
    product_title: String(r.product_title || "").trim(),
    return_reason: String(r.return_reason || "").trim(),
    refund_amount: Number(r.refund_amount) || 0,
    requested_date: r.requested_date
      ? String(r.requested_date).replace("T", " ").slice(0, 16)
      : "",
    requested_date_iso: r.requested_date
      ? new Date(String(r.requested_date)).toISOString()
      : new Date().toISOString(),
    return_status: String(r.return_status || "Requested").trim(),
    company_code: String(r.company_code || "").trim(),
    location_code: String(r.location_code || "").trim(),
    created_by: String(r.created_by || "").trim(),
    created_date: r.created_date ? String(r.created_date) : "",
  }));
}

export interface ReturnRequestUpdatePayload {
  return_id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  product_id: string;
  product_title: string;
  return_reason: string;
  refund_amount: number;
  requested_date: string;
  return_status: string;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date: string;
}

export async function searchReturnRequestsApi(payload: {
  search_text?: string;
  return_status?: string;
  request_type?: string;
  company_code: string;
  location_code: string;
}): Promise<ReturnRequestRecord[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/return_requestsSearch", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => ({
    return_id: String(r.return_id || "").trim(),
    order_id: String(r.order_id || "").trim(),
    order_number: String(r.order_number || "").trim(),
    customer_name: String(r.customer_name || "").trim(),
    product_id: String(r.product_id || "").trim(),
    product_title: String(r.product_title || "").trim(),
    return_reason: String(r.return_reason || "").trim(),
    refund_amount: Number(r.refund_amount) || 0,
    requested_date: r.requested_date
      ? String(r.requested_date).replace("T", " ").slice(0, 16)
      : "",
    requested_date_iso: r.requested_date
      ? new Date(String(r.requested_date)).toISOString()
      : new Date().toISOString(),
    return_status: String(r.return_status || "Requested").trim(),
    company_code: String(r.company_code || "").trim(),
    location_code: String(r.location_code || "").trim(),
    created_by: String(r.created_by || "").trim(),
    created_date: r.created_date ? String(r.created_date) : "",
  }));
}

export async function updateReturnRequestApi(
  payload: ReturnRequestUpdatePayload
): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/return_requestsUpdate",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteReturnRequestApi(payload: {
  return_id: string;
  order_id: string;
  product_id: string;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/return_requestsDelete",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}

export type ClaimRequestType = "Return" | "Replace";

export function getReturnRequestType(reason: string): ClaimRequestType {
  return /^\s*\[replace\]/i.test(String(reason || "")) ? "Replace" : "Return";
}

export function stripReturnTypePrefix(reason: string): string {
  return String(reason || "")
    .replace(/^\s*\[(return|replace)\]\s*/i, "")
    .trim();
}