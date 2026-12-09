// ProductGalleryService.ts
import { apiRequest, ApiError } from "./apiClient";

const GALLERY_BACKEND_URL = "http://localhost:5508";

export interface GalleryBufferObject {
  type: "Buffer" | string;
  data: number[];
}

export type GalleryImageValue = string | GalleryBufferObject | Uint8Array | null | undefined;

export function resolveGalleryImageUrl(rawImage: unknown): string {
  if (!rawImage) return "";

  if (typeof rawImage === "string") {
    const trimmed = rawImage.trim();
    if (!trimmed) return "";

    if (
      trimmed.startsWith("data:image") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("blob:")
    ) {
      return trimmed;
    }

    const normalizedPath = trimmed.replace(/\\/g, "/");

    // Local drive path like "D:\yjk_uploads\product_gallery\GAL-xxx.jpg"
    if (/^[a-zA-Z]:\//.test(normalizedPath)) {
      const fileName = normalizedPath.split("/").pop() || "";
      return `${GALLERY_BACKEND_URL}/product_gallery/${encodeURIComponent(fileName)}`;
    }

    if (normalizedPath.startsWith("/")) {
      return `${GALLERY_BACKEND_URL}${encodeURI(normalizedPath)}`;
    }

    if (normalizedPath.includes("/")) {
      return `${GALLERY_BACKEND_URL}/${encodeURI(normalizedPath)}`;
    }

    return `data:image/jpeg;base64,${trimmed}`;
  }

  let bytes: number[] | null = null;

  if (
    typeof rawImage === "object" &&
    rawImage !== null &&
    Array.isArray((rawImage as { data?: unknown }).data)
  ) {
    bytes = (rawImage as { data: number[] }).data;
  } else if (rawImage instanceof Uint8Array || ArrayBuffer.isView(rawImage as ArrayBufferView)) {
    bytes = Array.from(rawImage as Uint8Array);
  }

  if (!bytes || bytes.length === 0) return "";

  let mime = "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    mime = "image/png";
  } else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    mime = "image/jpeg";
  } else if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    mime = "image/gif";
  } else if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    mime = "image/webp";
  }

  let binary = "";
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.slice(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }

  const decodedText = binary.trim();
  if (
    decodedText.startsWith("data:image") ||
    decodedText.startsWith("http://") ||
    decodedText.startsWith("https://")
  ) {
    return decodedText;
  }

  return resolveGalleryImageUrl(decodedText);
}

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

    const resolved = resolveGalleryImageUrl(res?.image_url || cleanImageUrl);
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

    const resolved = resolveGalleryImageUrl(res?.image_url || cleanImageUrl);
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
      image_url: resolveGalleryImageUrl(row.image_url),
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