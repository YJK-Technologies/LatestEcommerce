import { apiRequest, ApiError } from "./apiClient";

export interface ProductColorRow {
  color_id: number;
  product_id: string;
  color_name: string;
  color_hex: string;
  sort_order: number | string;
  company_code: string;
  location_code: string;
  created_by?: string;
  created_date?: string;
  modified_by?: string;
  modified_date?: string;
}

export interface ProductColorInsertPayload {
  product_id: string;
  color_name: string;
  color_hex: string;
  sort_order: number | string;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date?: string | Date;
}

export interface ProductColorUpdatePayload {
  color_id: number | string;
  product_id: string;
  color_name: string;
  color_hex: string;
  sort_order: number | string;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date?: string | Date;
}

export interface ProductColorDeletePayload {
  color_id: number | string;
  company_code: string;
  location_code: string;
}

export interface ProductColorSearchPayload {
  product_id?: string;
  company_code: string;
  location_code: string;
}

interface ProductColorMutationResponse {
  success?: boolean;
  message?: string;
}

export async function insertProductColorApi(
  payload: ProductColorInsertPayload
): Promise<{ success: boolean; message: string }> {
  const cleanProductId = String(payload.product_id || "").trim();
  const cleanName = String(payload.color_name || "").trim();
  const cleanHex = String(payload.color_hex || "").trim() || "#1e293b";
  const cleanSortOrder = String(payload.sort_order ?? 1).trim() || "1";

  if (!cleanProductId) {
    return { success: false, message: "Product is required" };
  }
  if (!cleanName) {
    return { success: false, message: "Color name is required" };
  }

  try {
    const res = await apiRequest<ProductColorMutationResponse>(
      "/product_colorsInsert",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          product_id: cleanProductId,
          color_name: cleanName,
          color_hex: cleanHex,
          sort_order: cleanSortOrder,
          company_code: String(payload.company_code || "").trim(),
          location_code: String(payload.location_code || "").trim(),
          created_by: String(payload.created_by || "").trim(),
          created_date: payload.created_date ?? new Date().toISOString(),
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert product color",
      };
    }

    return {
      success: true,
      message: res?.message || "product colors inserted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not insert product color on server",
    };
  }
}

export async function updateProductColorApi(
  payload: ProductColorUpdatePayload
): Promise<{ success: boolean; message: string }> {
  const numericColorId = Number(payload.color_id);
  const cleanProductId = String(payload.product_id || "").trim();
  const cleanName = String(payload.color_name || "").trim();
  const cleanHex = String(payload.color_hex || "").trim() || "#1e293b";
  const cleanSortOrder = String(payload.sort_order ?? 1).trim() || "1";

  if (!Number.isFinite(numericColorId) || numericColorId <= 0) {
    return { success: false, message: "Valid color ID is required" };
  }
  if (!cleanName) {
    return { success: false, message: "Color name is required" };
  }

  try {
    const res = await apiRequest<ProductColorMutationResponse>(
      "/product_colorsUpdate",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          color_id: numericColorId,
          product_id: cleanProductId,
          color_name: cleanName,
          color_hex: cleanHex,
          sort_order: cleanSortOrder,
          company_code: String(payload.company_code || "").trim(),
          location_code: String(payload.location_code || "").trim(),
          modified_by: String(payload.modified_by || "").trim(),
          modified_date: payload.modified_date ?? new Date().toISOString(),
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update product color",
      };
    }

    return {
      success: true,
      message: res?.message || "product colors updated successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not update product color on server",
    };
  }
}

export async function deleteProductColorApi(
  payload: ProductColorDeletePayload
): Promise<{ success: boolean; message: string }> {
  const numericColorId = Number(payload.color_id);

  if (!Number.isFinite(numericColorId) || numericColorId <= 0) {
    return { success: false, message: "Valid color ID is required" };
  }

  try {
    const res = await apiRequest<ProductColorMutationResponse>(
      "/product_colorsDelete",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          color_id: numericColorId,
          company_code: String(payload.company_code || "").trim(),
          location_code: String(payload.location_code || "").trim(),
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete product color",
      };
    }

    return {
      success: true,
      message: res?.message || "product colors deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not delete product color on server",
    };
  }
}

export async function searchProductColorsApi(
  payload: ProductColorSearchPayload
): Promise<{ success: boolean; message: string; rows: ProductColorRow[] }> {
  try {
    const res = await apiRequest<
      ProductColorRow[] | { data?: ProductColorRow[]; recordset?: ProductColorRow[] }
    >("/searchProductColors", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        product_id: String(payload.product_id || "").trim(),
        company_code: String(payload.company_code || "").trim(),
        location_code: String(payload.location_code || "").trim(),
      }),
    });

    const list = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return {
      success: true,
      message: list.length > 0 ? "Product colors loaded" : "No color variants found",
      rows: list,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404 || /data not found/i.test(apiErr?.message || "")) {
      return {
        success: true,
        message: "No color variants found",
        rows: [],
      };
    }

    return {
      success: false,
      message: apiErr?.message || "Failed to search product colors",
      rows: [],
    };
  }
}