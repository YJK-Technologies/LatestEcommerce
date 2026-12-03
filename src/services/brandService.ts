import { Brand } from "../types";
import { apiRequest, ApiError } from "./apiClient";

export interface BrandInsertPayload {
  brand_name: string;
  primary_category: string;
  origin_country: string;
  product_count: number;
  is_featured: boolean | number;
  brand_status: string;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface BrandInsertApiResponse {
  success: boolean;
  message?: string;
  data?: {
    id?: string | number;
    brand_id?: string | number;
    brand_name?: string;
    primary_category?: string;
    origin_country?: string;
    product_count?: number;
    is_featured?: boolean | number;
    brand_status?: string;
  } | null;
}

export async function insertBrandApi(
  payload: BrandInsertPayload
): Promise<{ success: boolean; message: string; brand?: Brand }> {
  const normalizedFeatured =
    typeof payload.is_featured === "boolean"
      ? payload.is_featured
        ? 1
        : 0
      : Number(payload.is_featured)
        ? 1
        : 0;

  const body: BrandInsertPayload = {
    brand_name: payload.brand_name.trim(),
    primary_category: payload.primary_category.trim(),
    origin_country: payload.origin_country.trim(),
    product_count: Number(payload.product_count),
    is_featured: normalizedFeatured,
    brand_status: payload.brand_status.trim(),
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
    created_by: payload.created_by.trim(),
  };

  try {
    const res = await apiRequest<BrandInsertApiResponse>("/brandsInsert", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (!res.success) {
      return {
        success: false,
        message: res.message || "Failed to insert brand",
      };
    }

    const row = res.data;
    const isFeaturedBool = row?.is_featured !== undefined ? Boolean(row.is_featured) : Boolean(normalizedFeatured);
    const statusValue: Brand["status"] = row?.brand_status === "Close" || body.brand_status === "Close" ? "Close" : "Active";
    const createdBrand: Brand = {
      id: String(row?.brand_id ?? row?.id ?? ""),
      name: row?.brand_name?.trim() || body.brand_name,
      category: row?.primary_category?.trim() || body.primary_category,
      origin: row?.origin_country?.trim() || body.origin_country,
      productCount: Number(row?.product_count ?? body.product_count),
      featured: isFeaturedBool,
      status: statusValue,
    };

    return {
      success: true,
      message: res.message || "brands inserted successfully",
      brand: createdBrand,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message,
    };
  }
}