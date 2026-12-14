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

export async function fetchUserAddInfoApi(payload: {
  user_code: string;
  company_code: string;
  location_code: string;
}): Promise<{
  success: boolean;
  data: Record<string, unknown> | null;
}> {
  const res = await apiRequest<{
    success?: boolean;
    data?: Record<string, unknown>[];
  }>("/userAddInfoGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });

  const rows = Array.isArray(res?.data) ? res.data : [];
  return {
    success: Boolean(res?.success),
    data: rows[0] || null,
  };
}

export interface UpdateUserThemePayload {
  user_code: string;
  preferred_theme: 'Light' | 'Dark';
  company_code: string;
  location_code: string;
  modified_by?: string;
}

export async function updateUserThemeApi(
  payload: UpdateUserThemePayload
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>('/updateUserTheme', {
      method: 'POST',
      body: JSON.stringify({
        user_code: payload.user_code.trim(),
        preferred_theme: payload.preferred_theme,
        company_code: payload.company_code.trim(),
        location_code: payload.location_code.trim(),
        modified_by: (payload.modified_by || payload.user_code).trim(),
      }),
    });

    return {
      success: res?.success !== false,
      message: res?.message || 'Theme preference updated successfully',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update theme preference';
    console.error('Error in updateUserThemeApi:', message);
    return { success: false, message };
  }
}