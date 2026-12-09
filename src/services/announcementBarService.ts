import { apiRequest } from "./apiClient";

export interface AnnouncementBarItem {
  announcement_id: number;
  announcement_title: string;
  announcement_message: string;
  announcement_type: string;
  coupon_code: string;
  coupon_description: string;
  link_text: string;
  link_route: string;
  display_order: number;
  start_date: string;
  end_date: string;
  status: string;
  company_code?: string;
  location_code?: string;
}

export async function fetchAnnouncementBarsApi(payload: {
  company_code: string;
  location_code: string;
}): Promise<AnnouncementBarItem[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/announcementBarGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => ({
    announcement_id: Number(r.announcement_id) || 0,
    announcement_title: String(r.announcement_title || "").trim(),
    announcement_message: String(r.announcement_message || "").trim(),
    announcement_type: String(r.announcement_type || "").trim(),
    coupon_code: String(r.coupon_code || "").trim(),
    coupon_description: String(r.coupon_description || "").trim(),
    link_text: String(r.link_text || "").trim(),
    link_route: String(r.link_route || "").trim(),
    display_order: Number(r.display_order) || 1,
    start_date: r.start_date ? String(r.start_date).slice(0, 10) : "",
    end_date: r.end_date ? String(r.end_date).slice(0, 10) : "",
    status: String(r.status || "Active").trim(),
    company_code: String(r.company_code || "").trim(),
    location_code: String(r.location_code || "").trim(),
  }));
}

export async function insertAnnouncementBarApi(
  payload: Omit<AnnouncementBarItem, "announcement_id"> & {
    company_code: string;
    location_code: string;
    created_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/announcementBarInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateAnnouncementBarApi(
  payload: AnnouncementBarItem & {
    company_code: string;
    location_code: string;
    modified_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/announcementBarUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteAnnouncementBarApi(payload: {
  announcement_id: number;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/announcementBarDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}