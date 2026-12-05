import { apiRequest, ApiError } from "./apiClient";
import { bufferToImageSrc } from "./categoryService";

export interface InsertHeroBannerPayload {
  banner_id: string;
  badge_text: string;
  banner_title: string;
  banner_subtitle: string;
  cta_text: string;
  category_link: string;
  image_url: string;
  banner_theme: string;
  accent_color: string;
  display_order: number;
  is_active: number;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface DeleteHeroBannerPayload {
  banner_id: string;
  category_link: string;
  company_code: string;
  location_code: string;
}

export interface SearchHeroBannerParams {
  banner_title?: string;
  category_link?: string;
  company_code: string;
  location_code: string;
}

export interface HeroBannerSearchRow {
  banner_id?: string;
  badge_text?: string;
  banner_title?: string;
  banner_subtitle?: string;
  cta_text?: string;
  category_link?: string;
  image_url?: { type?: string; data?: number[] } | string | null;
  banner_theme?: string;
  accent_color?: string;
  display_order?: number;
  is_active?: boolean | number;
}

export interface HeroBannerItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaText: string;
  categoryLink: string;
  image: string;
  theme: "dark" | "light";
  accentColor: string;
  displayOrder: number;
  isActive: boolean;
}

export interface HeroBannerApiResponse {
  success?: boolean;
  message?: string;
}

export async function searchHeroBanners(
  params: SearchHeroBannerParams
): Promise<HeroBannerItem[]> {
  try {
    const res = await apiRequest<
      | HeroBannerSearchRow[]
      | string
      | { data?: HeroBannerSearchRow[]; recordset?: HeroBannerSearchRow[] }
    >("/searchHeroBanners", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        banner_title: (params.banner_title || "").trim(),
        category_link: (params.category_link || "").trim(),
        company_code: params.company_code.trim(),
        location_code: params.location_code.trim(),
      }),
    });

    if (typeof res === "string") return [];

    const rows: HeroBannerSearchRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
      .map((row, index): HeroBannerItem => ({
        id: String(row.banner_id || `BNR-${index + 1}`).trim(),
        badge: String(row.badge_text || "").trim(),
        title: String(row.banner_title || "").trim(),
        subtitle: String(row.banner_subtitle || "").trim(),
        ctaText: String(row.cta_text || "Shop Now").trim(),
        categoryLink: String(row.category_link || "").trim(),
        image: bufferToImageSrc(row.image_url),
        theme: row.banner_theme === "light" ? "light" : "dark",
        accentColor: String(row.accent_color || "#4f46e5").trim(),
        displayOrder: Number(row.display_order) || index + 1,
        isActive: row.is_active === true || row.is_active === 1 || row.is_active === undefined,
      }));
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) return [];
    console.error("Error in searchHeroBanners:", apiErr?.message || err);
    return [];
  }
}

export async function insertHeroBanner(
  payload: InsertHeroBannerPayload
): Promise<{ success: boolean; message: string }> {
  const body = {
    banner_id: payload.banner_id.trim(),
    badge_text: payload.badge_text.trim(),
    banner_title: payload.banner_title.trim(),
    banner_subtitle: payload.banner_subtitle.trim(),
    cta_text: payload.cta_text.trim(),
    category_link: payload.category_link.trim(),
    image_url: payload.image_url,
    banner_theme: payload.banner_theme || "dark",
    accent_color: payload.accent_color || "#4f46e5",
    display_order: Number(payload.display_order ?? 1),
    is_active: payload.is_active ?? 1,
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
    created_by: payload.created_by.trim(),
  };

  try {
    const res = await apiRequest<HeroBannerApiResponse>("/hero_bannersInsert", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert hero banner",
      };
    }

    return {
      success: true,
      message: res?.message || "Hero banner inserted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not publish banner to server",
    };
  }
}

export async function deleteHeroBanner(
  payload: DeleteHeroBannerPayload
): Promise<{ success: boolean; message: string }> {
  const body = {
    banner_id: String(payload.banner_id).trim(),
    category_link: (payload.category_link || "").trim(),
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
  };

  try {
    const res = await apiRequest<HeroBannerApiResponse>("/hero_bannersDelete", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete hero banner",
      };
    }

    return {
      success: true,
      message: res?.message || "Hero banner deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Failed to delete hero banner",
    };
  }
}