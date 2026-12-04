import { apiRequest, ApiError } from "./apiClient";

export interface ProductVariantRow {
  variant_id: number;
  product_id: string;
  variant_type: string;
  variant_value: string;
  caption: string;
  sort_order: number | string;
  company_code: string;
  location_code: string;
  created_by?: string;
  created_date?: string;
  modified_by?: string;
  modified_date?: string;
}

export interface ProductVariantInsertPayload {
  product_id: string;
  variant_type: string;
  variant_value: string;
  caption: string;
  sort_order: number | string;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface ProductVariantUpdatePayload {
  variant_id: number | string;
  variant_value: string;
  sort_order: number | string;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface ProductVariantDeletePayload {
  variant_id: number | string;
  company_code: string;
  location_code: string;
}

export interface ProductVariantSearchPayload {
  product_id?: string;
  company_code: string;
  location_code: string;
}

interface ProductVariantMutationResponse {
  success?: boolean;
  message?: string;
}

export async function insertProductVariantApi(
  payload: ProductVariantInsertPayload
): Promise<{ success: boolean; message: string }> {
  const cleanProductId = String(payload.product_id || "").trim();
  const cleanType = String(payload.variant_type || "").trim();
  const cleanValue = String(payload.variant_value || "").trim();
  const cleanCaption = String(payload.caption || "").trim();
  const cleanSortOrder = String(payload.sort_order ?? 1).trim() || "1";

  if (!cleanProductId) {
    return { success: false, message: "Product is required" };
  }
  if (!cleanType) {
    return { success: false, message: "Measurement type is required" };
  }
  if (!cleanValue) {
    return { success: false, message: "Measurement value is required" };
  }

  try {
    const res = await apiRequest<ProductVariantMutationResponse>(
      "/product_variantsInsert",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          product_id: cleanProductId,
          variant_type: cleanType,
          variant_value: cleanValue,
          caption: cleanCaption,
          sort_order: cleanSortOrder,
          company_code: String(payload.company_code || "").trim(),
          location_code: String(payload.location_code || "").trim(),
          created_by: String(payload.created_by || "").trim(),
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert product variant",
      };
    }

    return {
      success: true,
      message: res?.message || "product variants inserted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not insert product variant on server",
    };
  }
}

export async function updateProductVariantApi(
  payload: ProductVariantUpdatePayload
): Promise<{ success: boolean; message: string }> {
  const numericVariantId = Number(payload.variant_id);
  const cleanValue = String(payload.variant_value || "").trim();
  const cleanSortOrder = String(payload.sort_order ?? 1).trim() || "1";

  if (!Number.isFinite(numericVariantId) || numericVariantId <= 0) {
    return { success: false, message: "Valid variant ID is required" };
  }
  if (!cleanValue) {
    return { success: false, message: "Measurement value is required" };
  }

  try {
    const res = await apiRequest<ProductVariantMutationResponse>(
      "/product_variantsUpdate",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          variant_id: numericVariantId,
          variant_value: cleanValue,
          sort_order: cleanSortOrder,
          company_code: String(payload.company_code || "").trim(),
          location_code: String(payload.location_code || "").trim(),
          modified_by: String(payload.modified_by || "").trim(),
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update product variant",
      };
    }

    return {
      success: true,
      message: res?.message || "product variants updated successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not update product variant on server",
    };
  }
}

export async function deleteProductVariantApi(
  payload: ProductVariantDeletePayload
): Promise<{ success: boolean; message: string }> {
  const numericVariantId = Number(payload.variant_id);

  if (!Number.isFinite(numericVariantId) || numericVariantId <= 0) {
    return { success: false, message: "Valid variant ID is required" };
  }

  try {
    const res = await apiRequest<ProductVariantMutationResponse>(
      "/product_variantsDelete",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          variant_id: numericVariantId,
          company_code: String(payload.company_code || "").trim(),
          location_code: String(payload.location_code || "").trim(),
        }),
      }
    );

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete product variant",
      };
    }

    return {
      success: true,
      message: res?.message || "product variants deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not delete product variant on server",
    };
  }
}

export async function searchProductVariantsApi(
  payload: ProductVariantSearchPayload
): Promise<{ success: boolean; message: string; rows: ProductVariantRow[] }> {
  try {
    const res = await apiRequest<
      ProductVariantRow[] | { data?: ProductVariantRow[]; recordset?: ProductVariantRow[] }
    >("/searchProductVariants", {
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
      message: list.length > 0 ? "Product variants loaded" : "No measurements found",
      rows: list,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404 || /data not found/i.test(apiErr?.message || "")) {
      return {
        success: true,
        message: "No measurements found",
        rows: [],
      };
    }

    return {
      success: false,
      message: apiErr?.message || "Failed to search product variants",
      rows: [],
    };
  }
}