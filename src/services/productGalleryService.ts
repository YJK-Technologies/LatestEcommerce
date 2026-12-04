import { apiRequest, ApiError } from "./apiClient";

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
        company_code: String(payload.company_code || "").trim(),
        location_code: String(payload.location_code || "").trim(),
        created_by: String(payload.created_by || "").trim(),
      }),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert product gallery image",
      };
    }

    return {
      success: true,
      message: res?.message || "product gallery inserted successfully",
      imageUrl: cleanImageUrl,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not save product gallery image to server",
    };
  }
}

//product gallery update
export interface ProductGalleryUpdatePayload {
  gallery_id?: number | string | null;
  product_id?: string;
  image_url: string;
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
        company_code: String(payload.company_code || "").trim(),
        location_code: String(payload.location_code || "").trim(),
        modified_by: String(payload.modified_by || "").trim(),
      }),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update product gallery image",
      };
    }

    return {
      success: true,
      message: res?.message || "product gallery updated successfully",
      imageUrl: cleanImageUrl,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not update product gallery image on server",
    };
  }
}

//product gallery delete
export interface ProductGalleryDeletePayload {
  gallery_id: number | string;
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
        company_code: String(payload.company_code || "").trim(),
        location_code: String(payload.location_code || "").trim(),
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

//product gallery search
export interface ProductGalleryRow {
  gallery_id: number;
  product_id: string;
  image_url: string;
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
    const res = await apiRequest<ProductGalleryRow[] | { data?: ProductGalleryRow[] }>(
      "/searchProductGallery",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          product_id: String(payload.product_id || "").trim(),
          company_code: String(payload.company_code || "").trim(),
          location_code: String(payload.location_code || "").trim(),
        }),
      }
    );

    const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];

    return {
      success: true,
      message: list.length > 0 ? "Product gallery loaded" : "No gallery images found",
      rows: list,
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