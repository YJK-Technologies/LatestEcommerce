import { apiRequest } from "./apiClient";

export interface NotificationMasterItem {
  notification_master_id: string;
  notification_code: string;
  notification_title: string;
  notification_message: string;
  notification_type: string;
  target_route_link: string;
  status: string;
}

export async function fetchAllNotificationMastersApi(): Promise<NotificationMasterItem[]> {
  const res = await apiRequest<{ success: boolean; data: NotificationMasterItem[] }>(
    "/notification_masterGetAll",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({}),
    }
  );
  return (res?.data || []).map((row) => ({
    notification_master_id: String(row.notification_master_id || "").trim(),
    notification_code: String(row.notification_code || "").trim(),
    notification_title: String(row.notification_title || "").trim(),
    notification_message: String(row.notification_message || "").trim(),
    notification_type: String(row.notification_type || "").trim(),
    target_route_link: String(row.target_route_link || "").trim(),
    status: String(row.status || "Active").trim(),
  }));
}

export async function insertNotificationMasterApi(
  payload: NotificationMasterItem
): Promise<void> {
  await apiRequest("/notification_masterInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateNotificationMasterApi(
  payload: NotificationMasterItem
): Promise<void> {
  await apiRequest("/notification_masterUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteNotificationMasterApi(
  notification_master_id: string
): Promise<void> {
  await apiRequest("/notification_masterDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify({ notification_master_id }),
  });
}