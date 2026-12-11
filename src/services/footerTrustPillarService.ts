import { apiRequest } from "./apiClient";

export interface FooterTrustPillarItem {
  trust_pillar_id: number;
  icon_name: string;
  pillar_title: string;
  pillar_description: string;
  display_order: number;
  status: string;
  company_code?: string;
  location_code?: string;
}

export async function fetchFooterTrustPillarsApi(payload: {
  company_code: string;
  location_code: string;
}): Promise<FooterTrustPillarItem[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/footerTrustPillarGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => ({
    trust_pillar_id: Number(r.trust_pillar_id) || 0,
    icon_name: String(r.icon_name || "").trim(),
    pillar_title: String(r.pillar_title || "").trim(),
    pillar_description: String(r.pillar_description || "").trim(),
    display_order: Number(r.display_order) || 1,
    status: String(r.status || "Active").trim(),
    company_code: String(r.company_code || "").trim(),
    location_code: String(r.location_code || "").trim(),
  }));
}

export async function insertFooterTrustPillarApi(
  payload: Omit<FooterTrustPillarItem, "trust_pillar_id"> & {
    company_code: string;
    location_code: string;
    created_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerTrustPillarInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateFooterTrustPillarApi(
  payload: FooterTrustPillarItem & {
    company_code: string;
    location_code: string;
    modified_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerTrustPillarUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteFooterTrustPillarApi(payload: {
  trust_pillar_id: number;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerTrustPillarDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}