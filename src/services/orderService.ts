// orderService.ts
import { apiRequest } from "./apiClient";

export interface OrderHeaderPayload {
  order_id?: string;
  order_number: string;
  user_id: string;
  order_date: string;
  subtotal_amount: number;
  product_discount: number;
  coupon_code: string;
  coupon_discount: number;
  shipping_fee: number;
  tax_amount: number;
  total_amount: number;
  delivery_address_id: string;
  recipient_name: string;
  recipient_phone: string;
  delivery_speed: string;
  payment_method: string;
  payment_status: string;
  order_status: string;
  estimated_delivery: string;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface OrderDetailPayload {
  product_id: string;
  product_title: string;
  brand_name: string;
  product_uom: string;
  product_quantity: number;
  unit_original_price: number;
  unit_selling_price: number;
  line_total_amount: number;
  selected_color: string;
  selected_size: string;
  selected_storage: string;
}

export async function createOrderApi(payload: {
  header: OrderHeaderPayload;
  items: OrderDetailPayload[];
}): Promise<{ success: boolean; order_id?: string; message?: string }> {
  return apiRequest<{ success: boolean; order_id?: string; message?: string }>(
    "/ordersCreate",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchAllOrdersApi(payload: {
  company_code: string;
  location_code: string;
  user_id?: string;
}): Promise<{
  success: boolean;
  headers: Record<string, unknown>[];
  details: Record<string, unknown>[];
}> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/ordersGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  const seenOrders = new Set<string>();
  const headers: Record<string, unknown>[] = [];
  const details: Record<string, unknown>[] = [];

  for (const row of rows) {
    const orderId = String(row.order_id || "").trim();
    if (!orderId) continue;

    if (!seenOrders.has(orderId)) {
      seenOrders.add(orderId);
      headers.push(row);
    }

    if (row.product_id && String(row.product_id).trim() !== "") {
      details.push(row);
    }
  }

  return {
    success: Boolean(res?.success),
    headers,
    details,
  };
}

export async function updateOrderHeaderApi(
  payload: OrderHeaderPayload & { modified_by: string; modified_date: string }
): Promise<void> {
  await apiRequest("/orders_hdrUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export interface OrderSummaryCalculation {
  subtotal_amount: number;
  product_discount: number;
  coupon_discount: number;
  shipping_fee: number;
  tax_amount: number;
  total_amount: number;
  gst_rate: number;
  gst_rate_label?: string;
  company_state?: string;
  user_state?: string;
  tax_scope?: 'LOCAL' | 'INTERSTATE' | string;
  coupon_valid: boolean;
  coupon_message: string;
  applied_coupon_code: string | null;
  applied_coupon_title: string;
}

export async function calculateOrderSummaryApi(payload: {
  user_id: string;
  coupon_code: string;
  delivery_address_id?: string;
  direct_product_id?: string;
  direct_quantity?: number;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; data: OrderSummaryCalculation | null; message?: string }> {
  return apiRequest("/ordersCalculateSummary", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateOrderStatusApi(payload: {
  order_id: string;
  order_status: string;
  payment_status?: string;
  company_code: string;
  location_code: string;
  modified_by: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/ordersUpdateStatus", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export interface OrderTrackingStepRow {
  tracking_step_id: number;
  order_id: string;
  tracking_status: string;
  tracking_date_display: string;
  is_completed: boolean;
  tracking_description: string;
  tracking_sequence: number;
  company_code?: string;
  location_code?: string;
  created_by?: string;
  created_date?: string;
}

export async function fetchOrderTrackingStepsApi(payload: {
  order_id?: string;
  company_code: string;
  location_code: string;
}): Promise<OrderTrackingStepRow[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/order_tracking_stepsGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => ({
    tracking_step_id: Number(r.tracking_step_id) || 0,
    order_id: String(r.order_id || "").trim(),
    tracking_status: String(r.tracking_status || "").trim(),
    tracking_date_display: String(r.tracking_date_display || "").trim(),
    is_completed:
      r.is_completed === true ||
      r.is_completed === 1 ||
      String(r.is_completed || "").trim() === "1",
    tracking_description: String(r.tracking_description || "").trim(),
    tracking_sequence: Number(r.tracking_sequence) || 1,
    company_code: String(r.company_code || "").trim(),
    location_code: String(r.location_code || "").trim(),
    created_by: String(r.created_by || "").trim(),
    created_date: r.created_date ? String(r.created_date) : "",
  }));
}

export async function searchOrdersApi(payload: {
  search_text?: string;
  order_status?: string;
  company_code: string;
  location_code: string;
  user_id?: string;
}): Promise<{
  success: boolean;
  headers: Record<string, unknown>[];
  details: Record<string, unknown>[];
}> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/ordersSearch", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  const seenOrders = new Set<string>();
  const headers: Record<string, unknown>[] = [];
  const details: Record<string, unknown>[] = [];

  for (const row of rows) {
    const orderId = String(row.order_id || "").trim();
    if (!orderId) continue;

    if (!seenOrders.has(orderId)) {
      seenOrders.add(orderId);
      headers.push(row);
    }

    if (row.product_id && String(row.product_id).trim() !== "") {
      details.push(row);
    }
  }

  return {
    success: Boolean(res?.success),
    headers,
    details,
  };
}