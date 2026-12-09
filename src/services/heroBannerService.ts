// heroBannerService.ts
import { Banner } from "../types";
import { apiRequest, ApiError } from "./apiClient";

const BACKEND_SERVER_URL = "http://localhost:5508";

export function resolveDirectBannerLocation(rawImage: unknown): string {
  const value = String(rawImage ?? "").trim();
  if (!value) return "";

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:image/") ||
    value.startsWith("blob:")
  ) {
    return value;
  }

  const normalizedPath = value.replace(/\\/g, "/");

  if (/^[a-zA-Z]:\//.test(normalizedPath)) {
    const fileName = normalizedPath.split("/").pop() || "";
    return `${BACKEND_SERVER_URL}/hero_banners/${encodeURIComponent(fileName)}`;
  }

  const cleanPath = normalizedPath.startsWith("/")
    ? normalizedPath
    : `/${normalizedPath}`;
  return `${BACKEND_SERVER_URL}${encodeURI(cleanPath)}`;
}

export interface HeroBannerSearchRow {
  banner_id?: string | number;
  badge_text?: string;
  banner_title?: string;
  banner_subtitle?: string;
  cta_text?: string;
  category_link?: string;
  image_url?:
    | {
        type?: string;
        data?: number[];
      }
    | string
    | null;
  banner_theme?: string;
  accent_color?: string;
  display_order?: number;
  is_active?: boolean | number;
}

export interface HeroBannerSearchParams {
  company_code: string;
  location_code: string;
}

export interface InsertHeroBannerPayload {
  banner_id?: string;
  badge_text: string;
  banner_title: string;
  banner_subtitle: string;
  cta_text: string;
  category_link: string;
  image_url: string;
  banner_theme?: string;
  accent_color?: string;
  display_order?: number;
  is_active?: number;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface DeleteHeroBannerPayload {
  banner_id: string;
  category_link?: string;
  image_url?: string;
  company_code: string;
  location_code: string;
}

export interface HeroBannerApiResponse {
  success?: boolean;
  message?: string;
  image_url?: string;
}

export function mapHeroBannerRow(row: HeroBannerSearchRow, index: number): Banner {
  return {
    id: String(row.banner_id ?? `BNR-${index + 1}`),
    badge: String(row.badge_text ?? "").trim(),
    title: String(row.banner_title ?? "").trim(),
    subtitle: String(row.banner_subtitle ?? "").trim(),
    ctaText: String(row.cta_text ?? "Shop Now").trim(),
    categoryLink: String(row.category_link ?? "").trim(),
    image: resolveDirectBannerLocation(row.image_url),
    theme: row.banner_theme === "light" ? "light" : "dark",
    accentColor: String(row.accent_color ?? "#4f46e5").trim() || "#4f46e5",
  };
}

export async function getHeroBannersApi(
  params: HeroBannerSearchParams
): Promise<Banner[]> {
  try {
    const res = await apiRequest<
      | HeroBannerSearchRow[]
      | string
      | { data?: HeroBannerSearchRow[]; recordset?: HeroBannerSearchRow[] }
    >("/getHeroBanners", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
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
      .filter((r) => r && (r.banner_id !== undefined || r.banner_title))
      .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
      .map((row, idx) => mapHeroBannerRow(row, idx));
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) return [];
    console.error("Error in getHeroBannersApi:", apiErr?.message || err);
    return [];
  }
}

export async function insertHeroBannerApi(
  payload: InsertHeroBannerPayload
): Promise<{ success: boolean; message: string; banner?: Banner }> {
  const generatedId = (payload.banner_id || `BNR-${Date.now()}`).trim();
  const body = {
    banner_id: generatedId,
    badge_text: payload.badge_text.trim(),
    banner_title: payload.banner_title.trim(),
    banner_subtitle: payload.banner_subtitle.trim(),
    cta_text: payload.cta_text.trim(),
    category_link: payload.category_link.trim(),
    image_url: String(payload.image_url ?? "").trim(),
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

    const createdBanner: Banner = {
      id: generatedId,
      badge: body.badge_text,
      title: body.banner_title,
      subtitle: body.banner_subtitle,
      ctaText: body.cta_text,
      categoryLink: body.category_link,
      image: resolveDirectBannerLocation(res?.image_url || body.image_url),
      theme: body.banner_theme === "light" ? "light" : "dark",
      accentColor: body.accent_color,
    };

    return {
      success: true,
      message: res?.message || "Hero banner inserted successfully",
      banner: createdBanner,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not publish banner to server",
    };
  }
}

export async function deleteHeroBannerApi(
  payload: DeleteHeroBannerPayload
): Promise<{ success: boolean; message: string }> {
  const body = {
    banner_id: String(payload.banner_id).trim(),
    category_link: (payload.category_link || "").trim(),
    image_url: (payload.image_url || "").trim(),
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