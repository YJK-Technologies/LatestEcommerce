import { apiRequest, ApiError } from "./apiClient";

export interface ProductHighlightRow {
  highlight_id: number;
  product_id: string;
  highlight_summary: string;
  highlight_text: string;
  sort_order: number;
  company_code: string;
  location_code: string;
  created_by?: string;
  created_date?: string;
  modified_by?: string;
  modified_date?: string;
}

export interface ProductHighlightInsertPayload {
  product_id: string;
  highlight_summary: string;
  highlight_text: string;
  sort_order: number;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date?: string | Date;
}

export interface ProductHighlightUpdatePayload {
  highlight_id: number | string;
  highlight_summary: string;
  highlight_text: string;
  sort_order: number;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date?: string | Date;
}

export interface ProductHighlightDeletePayload {
  highlight_id: number | string;
  company_code: string;
  location_code: string;
}

export interface ProductHighlightSearchPayload {
  product_id?: string;
  highlight_text?: string;
  company_code: string;
  location_code: string;
}

interface ProductHighlightMutationResponse {
  success?: boolean;
  message?: string;
}

export async function insertProductHighlightApi(
  payload: ProductHighlightInsertPayload
): Promise<{ success: boolean; message: string }> {
  const cleanProductId = String(payload.product_id || "").trim();
  const cleanSummary = String(payload.highlight_summary || "").trim();
  const cleanText = String(payload.highlight_text || "").trim();
  const sortOrder = Number(payload.sort_order ?? 1) || 1;

  if (!cleanProductId) {
    return { success: false, message: "Product is required" };
  }
  if (!cleanText) {
    return { success: false, message: "Highlight text is required" };
  }

  try {
    const res = await apiRequest<ProductHighlightMutationResponse>(
      "/product_highlightsInsert",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          product_id: cleanProductId,
          highlight_summary: cleanSummary,
          highlight_text: cleanText,
          sort_order: sortOrder,
          company_code: payload.company_code,
          location_code: payload.location_code,
          created_by: payload.created_by,
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert product highlight",
      };
    }

    return {
      success: true,
      message: res?.message || "product highlights inserted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not insert product highlight on server",
    };
  }
}

export async function updateProductHighlightApi(
  payload: ProductHighlightUpdatePayload
): Promise<{ success: boolean; message: string }> {
  const numericHighlightId = Number(payload.highlight_id);
  const cleanSummary = String(payload.highlight_summary || "").trim();
  const cleanText = String(payload.highlight_text || "").trim();
  const sortOrder = Number(payload.sort_order ?? 1) || 1;

  if (!Number.isFinite(numericHighlightId) || numericHighlightId <= 0) {
    return { success: false, message: "Valid highlight ID is required" };
  }
  if (!cleanText) {
    return { success: false, message: "Highlight text is required" };
  }

  try {
    const res = await apiRequest<ProductHighlightMutationResponse>(
      "/product_highlightsUpdate",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          highlight_id: numericHighlightId,
          highlight_summary: cleanSummary,
          highlight_text: cleanText,
          sort_order: sortOrder,
          company_code: payload.company_code,
          location_code: payload.location_code,
          modified_by: payload.modified_by,
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update product highlight",
      };
    }

    return {
      success: true,
      message: res?.message || "product highlights updated successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not update product highlight on server",
    };
  }
}

export async function deleteProductHighlightApi(
  payload: ProductHighlightDeletePayload
): Promise<{ success: boolean; message: string }> {
  const numericHighlightId = Number(payload.highlight_id);

  if (!Number.isFinite(numericHighlightId) || numericHighlightId <= 0) {
    return { success: false, message: "Valid highlight ID is required" };
  }

  try {
    const res = await apiRequest<ProductHighlightMutationResponse>(
      "/product_highlightsDelete",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          highlight_id: numericHighlightId,
          company_code: payload.company_code,
          location_code: payload.location_code,
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete product highlight",
      };
    }

    return {
      success: true,
      message: res?.message || "product highlights deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not delete product highlight on server",
    };
  }
}

export async function searchProductHighlightsApi(
  payload: ProductHighlightSearchPayload
): Promise<{ success: boolean; message: string; rows: ProductHighlightRow[] }> {
  try {
    const res = await apiRequest<
      ProductHighlightRow[] | { data?: ProductHighlightRow[]; recordset?: ProductHighlightRow[] }
    >("/searchProductHighlights", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        product_id: payload.product_id?.trim() || '',
        highlight_text: String(payload.highlight_text || "").trim(),
        company_code: payload.company_code,
        location_code: payload.location_code,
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
      message: list.length > 0 ? "Product highlights loaded" : "No highlights found",
      rows: list,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404 || /data not found/i.test(apiErr?.message || "")) {
      return {
        success: true,
        message: "No highlights found",
        rows: [],
      };
    }

    return {
      success: false,
      message: apiErr?.message || "Failed to search product highlights",
      rows: [],
    };
  }
}