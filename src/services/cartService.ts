import { apiRequest } from "./apiClient";

export interface CartItemApiRow {
  cart_item_id: number;
  user_id: string;
  product_id: string;
  product_quantity: number;
  selected_color?: string;
  selected_size?: string;
  selected_storage?: string;
  is_saved_for_later: boolean | number;
  MRP_price?: number;
  discount_Percentage?: number;
  discounted_price?: number;
  company_code: string;
  location_code: string;
}

export async function fetchUserCartApi(params: {
  user_id: string;
  company_code: string;
  location_code: string;
}): Promise<CartItemApiRow[]> {
  const res = await apiRequest<{ success: boolean; data: CartItemApiRow[] }>(
    "/cartGetAll",
    {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(params),
    }
  );
  return res?.data || [];
}

export async function insertCartItemApi(payload: {
  user_id: string;
  product_id: string;
  product_quantity: number;
  selected_color?: string;
  selected_size?: string;
  selected_storage?: string;
  is_saved_for_later: number;
  company_code: string;
  location_code: string;
  created_by: string;
}): Promise<{ success: boolean; cart_item_id?: number }> {
  return apiRequest("/cartInsert", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function updateCartItemApi(payload: {
  cart_item_id: number;
  user_id: string;
  product_id: string;
  product_quantity: number;
  selected_color?: string;
  selected_size?: string;
  selected_storage?: string;
  is_saved_for_later: number;
  company_code: string;
  location_code: string;
  modified_by: string;
}): Promise<void> {
  await apiRequest("/cartUpdate", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function deleteCartItemApi(payload: {
  cart_item_id: number;
  company_code: string;
  location_code: string;
}): Promise<void> {
  await apiRequest("/cartDelete", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}