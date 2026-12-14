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

export interface BrandSearchRow {
  brand_id: string | number;
  brand_name: string;
  primary_category: string;
  origin_country: string;
  product_count: number;
  is_featured: boolean | number;
  brand_status: string;
  company_code?: string;
  location_code?: string;
  created_by?: string;
  created_date?: string;
  modified_by?: string;
  modified_date?: string;
}

type SearchBrandsApiResponse =
  | BrandSearchRow[]
  | {
      success?: boolean;
      message?: string;
      data?: BrandSearchRow[];
      recordset?: BrandSearchRow[];
    };

export function mapBrandRow(row: BrandSearchRow): Brand {
  const statusValue: Brand["status"] =
    String(row.brand_status).trim().toLowerCase() === "close" ? "Close" : "Active";

  return {
    id: String(row.brand_id),
    name: String(row.brand_name).trim(),
    category: String(row.primary_category).trim(),
    origin: String(row.origin_country).trim(),
    productCount: Number(row.product_count),
    featured: Boolean(row.is_featured),
    status: statusValue,
  };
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

export async function searchBrandsApi(params: {
  brand_name: string;
  company_code: string;
  location_code: string;
}): Promise<Brand[]> {
  try {
    const res = await apiRequest<SearchBrandsApiResponse>("/searchBrands", {
      method: "POST",
      body: JSON.stringify({
        brand_name: params.brand_name,
        company_code: params.company_code.trim(),
        location_code: params.location_code.trim(),
      }),
    });

    const rows: BrandSearchRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows.filter((r) => r && r.brand_id !== undefined).map(mapBrandRow);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in searchBrandsApi:", apiErr.message);
    return [];
  }
}

//Update Functionality
export type BrandStatus = "Active" | "Close";

export interface BrandUpdatePayload {
  brand_id: string | number;
  brand_status: BrandStatus;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface BrandUpdateApiResponse {
  success: boolean;
  message?: string;
}

export async function updateBrandApi(
  payload: BrandUpdatePayload
): Promise<{ success: boolean; message: string }> {
  const body: BrandUpdatePayload = {
    brand_id: String(payload.brand_id).trim(),
    brand_status: payload.brand_status,
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
    modified_by: payload.modified_by.trim(),
  };

  try {
    const res = await apiRequest<BrandUpdateApiResponse>("/brandsUpdate", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (!res.success) {
      return {
        success: false,
        message: res.message || "Failed to update brand",
      };
    }

    return {
      success: true,
      message: res.message || "brands updated successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message,
    };
  }
}

//Delete Brand
export interface BrandDeletePayload {
  brand_id: string | number;
  company_code: string;
  location_code: string;
}

export interface BrandDeleteApiResponse {
  success: boolean;
  message?: string;
}

export async function deleteBrandApi(
  payload: BrandDeletePayload
): Promise<{ success: boolean; message: string }> {
  const body: BrandDeletePayload = {
    brand_id: String(payload.brand_id).trim(),
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
  };

  try {
    const res = await apiRequest<BrandDeleteApiResponse>("/brandsDelete", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (!res.success) {
      return {
        success: false,
        message: res.message || "Failed to delete brand",
      };
    }

    return {
      success: true,
      message: res.message || "brands deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message,
    };
  }
}

//Product List Brand Section
export interface BrandNamePayload {
  company_code: string;
  location_code: string;
}

export interface BrandNameOption {
  id: string;
  name: string;
}

export async function fetchBrandNameListApi(
  payload: BrandNamePayload
): Promise<BrandNameOption[]> {
  const res = await apiRequest<
    | Array<{ brand_id?: string | number; brand_name?: string }>
    | {
        data?: Array<{ brand_id?: string | number; brand_name?: string }>;
        recordset?: Array<{ brand_id?: string | number; brand_name?: string }>;
      }
  >("/getBrandName", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify({
      company_code: String(payload.company_code || "").trim(),
      location_code: String(payload.location_code || "").trim(),
    }),
  });

  const rows = Array.isArray(res)
    ? res
    : Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res?.recordset)
        ? res.recordset
        : [];

  return rows
    .map((row) => ({
      id: String(row.brand_id ?? "").trim(),
      name: String(row.brand_name ?? "").trim(),
    }))
    .filter((item) => item.id.length > 0 && item.name.length > 0);
}

//Home Page Authorizzed Brand Section
export interface AuthorizedBrandRow {
  brand_id: number | string;
  brand_name: string;
  primary_category?: string;
  product_count?: number;
}

export interface AuthorizedBrandItem {
  id: string;
  name: string;
  category: string;
  productCount: number;
}

export async function fetchAuthorizedBrandsApi(params: {
  company_code: string;
  location_code: string;
}): Promise<AuthorizedBrandItem[]> {
  try {
    const res = await apiRequest<
      | AuthorizedBrandRow[]
      | {
          data?: AuthorizedBrandRow[];
          recordset?: AuthorizedBrandRow[];
        }
    >("/getAuthorizedBrands", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(params.company_code || "").trim(),
        location_code: String(params.location_code || "").trim(),
      }),
    });

    const rows: AuthorizedBrandRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((r) => r && r.brand_name)
      .map((r) => ({
        id: String(r.brand_id ?? r.brand_name).trim(),
        name: String(r.brand_name).trim(),
        category: String(r.primary_category || "Authorized Brand").trim(),
        productCount: Number(r.product_count) || 0,
      }));
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) {
      return [];
    }
    console.error("Error in fetchAuthorizedBrandsApi:", apiErr.message || err);
    return [];
  }
}

export async function fetchProductsByBrandApi(params: {
  brand_id: string | number;
  company_code: string;
  location_code: string;
}): Promise<string[]> {
  try {
    const res = await apiRequest<
      | Array<{ Item_code?: string }>
      | { success?: boolean; data?: Array<{ Item_code?: string }> }
    >('/getProductsByBrand', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        brand_id: Number(params.brand_id) || 0,
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    return rows
      .map((r) => String(r.Item_code ?? '').trim().toLowerCase())
      .filter((code) => code.length > 0);
  } catch (err) {
    console.error('Error fetching products by brand:', err);
    return [];
  }
}