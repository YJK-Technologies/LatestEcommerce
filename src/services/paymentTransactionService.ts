import { apiRequest } from "./apiClient";

export interface PaymentTransactionRecord {
  payment_id: string;
  transaction_ref: string;
  order_id: string;
  order_number: string;
  currency: string;
  customer_name: string;
  payment_method: string;
  transaction_amount: number;
  transaction_date: string;
  transaction_date_iso: string;
  transaction_status: string;
  company_code?: string;
  location_code?: string;
  created_by?: string;
  created_date?: string;
}

export interface PaymentTransactionInsertPayload {
  payment_id: string;
  transaction_ref: string;
  order_id: string;
  order_number: string;
  currency: string;
  customer_name: string;
  payment_method: string;
  transaction_amount: number;
  transaction_date: string;
  transaction_status: string;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date: string;
}

export interface PaymentTransactionUpdatePayload {
  payment_id: string;
  transaction_ref: string;
  order_id: string;
  order_number: string;
  currency: string;
  customer_name: string;
  payment_method: string;
  transaction_amount: number;
  transaction_date: string;
  transaction_status: string;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date: string;
}

function mapPaymentRow(r: Record<string, unknown>): PaymentTransactionRecord {
  return {
    payment_id: String(r.payment_id || "").trim(),
    transaction_ref: String(r.transaction_ref || "").trim(),
    order_id: String(r.order_id || "").trim(),
    order_number: String(r.order_number || "").trim(),
    currency: String(r.currency || "INR").trim(),
    customer_name: String(r.customer_name || "").trim(),
    payment_method: String(r.payment_method || "UPI QR").trim(),
    transaction_amount: Number(r.transaction_amount) || 0,
    transaction_date: r.transaction_date
      ? String(r.transaction_date).replace("T", " ").slice(0, 16)
      : "",
    transaction_date_iso: r.transaction_date
      ? new Date(String(r.transaction_date)).toISOString()
      : new Date().toISOString(),
    transaction_status: String(r.transaction_status || "Pending").trim(),
    company_code: String(r.company_code || "").trim(),
    location_code: String(r.location_code || "").trim(),
    created_by: String(r.created_by || "").trim(),
    created_date: r.created_date ? String(r.created_date) : "",
  };
}

export async function insertPaymentTransactionApi(
  payload: PaymentTransactionInsertPayload
): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/payment_transactionsInsert",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}

export async function searchPaymentTransactionsApi(payload: {
  search_text?: string;
  transaction_status?: string;
  company_code: string;
  location_code: string;
}): Promise<PaymentTransactionRecord[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/payment_transactionsSearch", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map(mapPaymentRow);
}

export async function updatePaymentTransactionApi(
  payload: PaymentTransactionUpdatePayload
): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/payment_transactionsUpdate",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}

export async function deletePaymentTransactionApi(payload: {
  payment_id: string;
  order_id: string;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/payment_transactionsDelete",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}