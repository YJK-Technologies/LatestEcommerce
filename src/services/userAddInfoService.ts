import { apiRequest } from "./apiClient";

export interface UserAddInfoUpdatePayload {
  user_code: string;
  full_name: string;
  membership_tier: string;
  total_orders: number;
  total_spent: number;
  saved_card_preview: string;
  preferred_theme: "Dark" | "Light";
  customer_code: string;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export async function updateUserAddInfoApi(
  payload: UserAddInfoUpdatePayload
): Promise<void> {
  await apiRequest("/user_add_infoUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}