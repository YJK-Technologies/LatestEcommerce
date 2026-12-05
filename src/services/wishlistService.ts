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

interface WishlistApiResponse {
  success?: boolean;
  message?: string;
}

export async function insertWishlistItemApi(
  payload: WishlistInsertPayload
): Promise<{ success: boolean; message: string }> {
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