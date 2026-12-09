import { apiRequest } from "./apiClient";

export interface FooterMenuSectionItem {
  section_id: number;
  section_title: string;
  display_order: number;
  status: string;
  company_code?: string;
  location_code?: string;
}

export async function fetchFooterMenuSectionsApi(payload: {
  company_code: string;
  location_code: string;
}): Promise<FooterMenuSectionItem[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/footerMenuSectionGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => ({
    section_id: Number(r.section_id) || 0,
    section_title: String(r.section_title || "").trim(),
    display_order: Number(r.display_order) || 1,
    status: String(r.status || "Active").trim(),
    company_code: String(r.company_code || "").trim(),
    location_code: String(r.location_code || "").trim(),
  }));
}

export async function insertFooterMenuSectionApi(
  payload: Omit<FooterMenuSectionItem, "section_id"> & {
    company_code: string;
    location_code: string;
    created_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerMenuSectionInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateFooterMenuSectionApi(
  payload: FooterMenuSectionItem & {
    company_code: string;
    location_code: string;
    modified_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerMenuSectionUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteFooterMenuSectionApi(payload: {
  section_id: number;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerMenuSectionDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}