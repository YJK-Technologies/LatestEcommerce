// ProductGalleryService.ts
import { apiRequest, ApiError } from "./apiClient";
import { resolveImageLocation } from "./imageLocationService";

export function normalizeGalleryImage(rawImage: unknown): string {
  return resolveImageLocation(rawImage, "product_gallery");
}

export interface GalleryBufferObject {
  type: "Buffer" | string;
  data: number[];
}

export type GalleryImageValue = string | GalleryBufferObject | Uint8Array | null | undefined;


export interface ProductGalleryInsertPayload {
  product_id: string;
  image_url: string;
  sort_order: number;
  company_code: string;
  location_code: string;
  created_by: string;
}

interface ProductGalleryApiResponse {
  success?: boolean;
  message?: string;
  image_url?: string;
}

export async function insertProductGalleryApi(
  payload: ProductGalleryInsertPayload
): Promise<{ success: boolean; message: string; imageUrl?: string }> {
  const cleanProductId = String(payload.product_id || "").trim();
  const cleanImageUrl = String(payload.image_url || "").trim();
  const sortOrder = Number(payload.sort_order ?? 1) || 1;

  if (!cleanProductId) {
    return { success: false, message: "Product is required" };
  }
  if (!cleanImageUrl) {
    return { success: false, message: "Gallery image is required" };
  }

  try {
    const res = await apiRequest<ProductGalleryApiResponse>("/product_galleryInsert", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        product_id: cleanProductId,
        image_url: cleanImageUrl,
        sort_order: sortOrder,
        company_code: payload.company_code,
        location_code: payload.location_code,
        created_by: payload.created_by,
      }),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert product gallery image",
      };
    }

    const resolved = normalizeGalleryImage(res?.image_url || cleanImageUrl);
    return {
      success: true,
      message: res?.message || "product gallery inserted successfully",
      imageUrl: resolved,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not save product gallery image to server",
    };
  }
}

export interface ProductGalleryUpdatePayload {
  gallery_id?: number | string | null;
  product_id?: string;
  image_url: string;
  old_image_url?: string;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export async function updateProductGalleryApi(
  payload: ProductGalleryUpdatePayload
): Promise<{ success: boolean; message: string; imageUrl?: string }> {
  const cleanImageUrl = String(payload.image_url || "").trim();
  const numericGalleryId =
    payload.gallery_id !== undefined && payload.gallery_id !== null
      ? Number(payload.gallery_id)
      : NaN;

  if (!cleanImageUrl) {
    return { success: false, message: "Gallery image is required" };
  }

  try {
    const res = await apiRequest<ProductGalleryApiResponse>("/product_galleryUpdate", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        gallery_id: Number.isFinite(numericGalleryId) ? numericGalleryId : 0,
        product_id: String(payload.product_id || "").trim(),
        image_url: cleanImageUrl,
        old_image_url: String(payload.old_image_url || "").trim(),
        company_code: payload.company_code,
        location_code: payload.location_code,
        modified_by: payload.modified_by,
      }),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update product gallery image",
      };
    }

    const resolved = normalizeGalleryImage(res?.image_url || cleanImageUrl);
    return {
      success: true,
      message: res?.message || "product gallery updated successfully",
      imageUrl: resolved,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not update product gallery image on server",
    };
  }
}

export interface ProductGalleryDeletePayload {
  gallery_id: number | string;
  image_url?: string;
  company_code: string;
  location_code: string;
}

export async function deleteProductGalleryApi(
  payload: ProductGalleryDeletePayload
): Promise<{ success: boolean; message: string }> {
  const numericGalleryId = Number(payload.gallery_id);

  if (!Number.isFinite(numericGalleryId) || numericGalleryId <= 0) {
    return { success: false, message: "Valid gallery ID is required" };
  }

  try {
    const res = await apiRequest<ProductGalleryApiResponse>("/product_galleryDelete", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        gallery_id: numericGalleryId,
        image_url: String(payload.image_url || "").trim(),
        company_code: payload.company_code,
        location_code: payload.location_code,
      }),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete product gallery image",
      };
    }

    return {
      success: true,
      message: res?.message || "product gallery deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not delete product gallery image on server",
    };
  }
}

export interface ProductGalleryRow {
  gallery_id: number;
  product_id: string;
  image_url: GalleryImageValue;
  sort_order: number;
  company_code: string;
  location_code: string;
  created_by?: string;
  created_date?: string;
  modified_by?: string;
  modified_date?: string;
}

export interface ProductGallerySearchPayload {
  product_id?: string;
  company_code: string;
  location_code: string;
}

export async function searchProductGalleryApi(
  payload: ProductGallerySearchPayload
): Promise<{ success: boolean; message: string; rows: ProductGalleryRow[] }> {
  try {
    const res = await apiRequest<
      ProductGalleryRow[] | { data?: ProductGalleryRow[]; recordset?: ProductGalleryRow[] }
    >("/searchProductGallery", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        product_id: String(payload.product_id || "").trim(),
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

    const normalizedRows = list.map((row) => ({
      ...row,
      image_url: normalizeGalleryImage(row.image_url),
    }));

    return {
      success: true,
      message: normalizedRows.length > 0 ? "Product gallery loaded" : "No gallery images found",
      rows: normalizedRows,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404 || /data not found/i.test(apiErr?.message || "")) {
      return {
        success: true,
        message: "No gallery images found",
        rows: [],
      };
    }

    return {
      success: false,
      message: apiErr?.message || "Failed to load product gallery",
      rows: [],
    };
  }
}