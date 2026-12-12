import { apiRequest } from "./apiClient";

export interface NotificationTransactionItem {
  notification_transaction_id: string;
  notification_master_id: string;
  user_id: string;
  notification_title: string;
  notification_message: string;
  notification_type: string;
  target_route_link: string;
  reference_type: string;
  reference_id: string;
  is_read: boolean;
  read_date: string;
  created_date: string;
}

function mapNotificationRow(r: Record<string, unknown>): NotificationTransactionItem {
  return {
    notification_transaction_id: String(r.notification_transaction_id || "").trim(),
    notification_master_id: String(r.notification_master_id || "").trim(),
    user_id: String(r.user_id || "").trim(),
    notification_title: String(r.notification_title || "").trim(),
    notification_message: String(r.notification_message || "").trim(),
    notification_type: String(r.notification_type || "Order").trim(),
    target_route_link: String(r.target_route_link || "orders").trim(),
    reference_type: String(r.reference_type || "").trim(),
    reference_id: String(r.reference_id || "").trim(),
    is_read: Boolean(r.is_read === true || r.is_read === 1 || r.is_read === "1"),
    read_date: r.read_date ? String(r.read_date) : "",
    created_date: r.created_date
      ? String(r.created_date).replace("T", " ").slice(0, 16)
      : "",
  };
}

export async function fetchUserNotificationsApi(payload: {
  user_id: string;
  company_code: string;
  location_code: string;
}): Promise<NotificationTransactionItem[]> {
  if (!payload.user_id.trim()) return [];
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/notification_transactionGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map(mapNotificationRow);
}

export async function markNotificationReadApi(payload: {
  notification_transaction_id: string;
  user_id: string;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/notification_transactionMarkRead",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}

export async function markAllNotificationsReadApi(payload: {
  user_id: string;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest<{ success: boolean; message?: string }>(
    "/notification_transactionMarkAllRead",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(payload),
    }
  );
}