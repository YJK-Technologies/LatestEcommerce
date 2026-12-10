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

// ----------------

export interface FooterMenuItem {
  menu_item_id: number;
  section_id: number;
  section_title?: string;
  item_text: string;
  navigation_type: string;
  link_route: string;
  route_param_key: string;
  route_param_value: string;
  external_url: string;
  display_order: number;
  highlight_flag: boolean;
  status: string;
  company_code?: string;
  location_code?: string;
}

export async function fetchFooterMenuItemsApi(payload: {
  company_code: string;
  location_code: string;
  section_id?: number;
}): Promise<FooterMenuItem[]> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/footerMenuItemGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => {
    const rawFlag = String(r.highlight_flag ?? "").trim().toLowerCase();
    return {
      menu_item_id: Number(r.menu_item_id) || 0,
      section_id: Number(r.section_id) || 0,
      section_title: String(r.section_title || "").trim(),
      item_text: String(r.item_text || "").trim(),
      navigation_type: String(r.navigation_type || "Internal").trim(),
      link_route: String(r.link_route || "").trim(),
      route_param_key: String(r.route_param_key || "").trim(),
      route_param_value: String(r.route_param_value || "").trim(),
      external_url: String(r.external_url || "").trim(),
      display_order: Number(r.display_order) || 1,
      highlight_flag:
        r.highlight_flag === true ||
        r.highlight_flag === 1 ||
        rawFlag === "1" ||
        rawFlag === "true" ||
        rawFlag === "yes",
      status: String(r.status || "Active").trim(),
      company_code: String(r.company_code || "").trim(),
      location_code: String(r.location_code || "").trim(),
    };
  });
}

export async function insertFooterMenuItemApi(
  payload: Omit<FooterMenuItem, "menu_item_id" | "section_title"> & {
    company_code: string;
    location_code: string;
    created_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerMenuItemInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateFooterMenuItemApi(
  payload: Omit<FooterMenuItem, "section_title"> & {
    company_code: string;
    location_code: string;
    modified_by: string;
  }
): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerMenuItemUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteFooterMenuItemApi(payload: {
  menu_item_id: number;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  return apiRequest("/footerMenuItemDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

// ----------------

