// src/services/wishlistService.ts
import { apiRequest, ApiError } from "./apiClient";

export interface WishlistInsertPayload {
  product_id: string;
  user_id: string;
  Type?: string;
  added_price: number | string;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date?: string;
}

export interface WishlistDeletePayload {
  wishlist_id: number;
  user_id: string;
  Type?: string;
  company_code: string;
  location_code: string;
}

export interface WishlistSelectPayload {
  user_id: string;
  Type?: string;
  company_code: string;
  location_code: string;
}

export interface RawWishlistItemRow {
  wishlist_id?: number;
  Wishlist_id?: number;
  user_id?: string;
  product_id?: string;
  Item_code?: string;
  added_price?: number | string;
  Type?: string;
  company_code?: string;
  location_code?: string;
  created_date?: string;
  Item_name?: string;
  item_category?: string;
  Item_short_name?: string;
  Item_std_sales_price?: number | string;
  MRP_Price?: number | string;
  discount_Percentage?: number | string;
  item_images?: unknown;
  brand_name?: string;
  product_description?: string;
  tag_name?: string;
  is_best_seller?: boolean | number;
  is_new_arrival?: boolean | number;
  is_limited_offer?: boolean | number;
  free_delivery?: boolean | number;
  delivery_estimate?: string;
}

interface WishlistApiResponse {
  success?: boolean;
  message?: string;
  rows?: RawWishlistItemRow[];
  data?: RawWishlistItemRow[];
}

export async function fetchWishlistItemsApi(
  payload: WishlistSelectPayload
): Promise<{ success: boolean; rows: RawWishlistItemRow[]; message?: string }> {
  const cleanUserId = String(payload.user_id || "").trim();
  if (!cleanUserId) {
    return { success: true, rows: [] };
  }

  try {
    const res = await apiRequest<RawWishlistItemRow[] | WishlistApiResponse>(
      "/getProductWishlist",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({
          user_id: cleanUserId,
          Type: String(payload.Type || "WISHLIST").trim(),
          company_code: payload.company_code,
          location_code: payload.location_code,
        }),
      }
    );

    if (Array.isArray(res)) {
      return { success: true, rows: res };
    }
    if (Array.isArray(res?.rows)) {
      return { success: true, rows: res.rows };
    }
    if (Array.isArray(res?.data)) {
      return { success: true, rows: res.data };
    }

    return { success: true, rows: [] };
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) {
      return { success: true, rows: [] };
    }
    return {
      success: false,
      rows: [],
      message: apiErr?.message || "Failed to load wishlist items",
    };
  }
}

export async function insertWishlistItemApi(
  payload: WishlistInsertPayload
): Promise<{ success: boolean; message: string; wishlistId?: number }> {
  const cleanProductId = String(payload.product_id || "").trim();
  const cleanUserId = String(payload.user_id || "").trim();

  if (!cleanProductId) {
    return { success: false, message: "Product ID is required" };
  }
  if (!cleanUserId) {
    return { success: false, message: "User ID is required" };
  }

  try {
    const res = await apiRequest<WishlistApiResponse>("/productWishlistInsert", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        product_id: cleanProductId,
        user_id: cleanUserId,
        Type: String(payload.Type || "WISHLIST").trim(),
        added_price: String(payload.added_price ?? "0"),
        company_code: payload.company_code,
        location_code: payload.location_code,
        created_by: payload.created_by || cleanUserId,
        created_date: payload.created_date || new Date().toISOString(),
      }),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to add item to wishlist",
      };
    }

    return {
      success: true,
      message: res?.message || "wishlist item inserted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not save wishlist item to server",
    };
  }
}

export async function deleteWishlistItemApi(
  payload: WishlistDeletePayload
): Promise<{ success: boolean; message: string }> {
  const numericId = Number(payload.wishlist_id);
  const cleanUserId = String(payload.user_id || "").trim();

  if (!Number.isFinite(numericId) || numericId <= 0) {
    return { success: false, message: "Valid wishlist ID is required to delete" };
  }
  if (!cleanUserId) {
    return { success: false, message: "User ID is required to delete" };
  }

  try {
    const res = await apiRequest<WishlistApiResponse>("/productWishlistDelete", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        wishlist_id: numericId,
        user_id: cleanUserId,
        Type: String(payload.Type || "WISHLIST").trim(),
        company_code: payload.company_code,
        location_code: payload.location_code,
      }),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete wishlist item",
      };
    }

    return {
      success: true,
      message: res?.message || "wishlist item deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not delete wishlist item from server",
    };
  }
}

