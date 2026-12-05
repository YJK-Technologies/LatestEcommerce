import { apiRequest } from "./apiClient";

export interface StoreSettingsData {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  gstRate: number;
  freeShippingThreshold: number;
  enableCod: boolean;
  enableGuestCheckout: boolean;
  maintenanceMode: boolean;
}

export interface StoreSettingsInsertPayload {
  store_name: string;
  support_email: string;
  support_phone: string;
  gst_rate: number;
  free_shipping_threshold: number;
  enable_cod: number;
  enable_guest_checkout: number;
  maintenance_mode: number;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date: string;
}

interface StoreSettingsApiRow {
  store_name?: string;
  support_email?: string;
  support_phone?: string;
  gst_rate?: number;
  free_shipping_threshold?: number;
  enable_cod?: boolean | number;
  enable_guest_checkout?: boolean | number;
  maintenance_mode?: boolean | number;
}

interface ApiActionResponse {
  success?: boolean;
  message?: string;
}

export async function getStoreSettingsApi(
  companyCode: string,
  locationCode: string
): Promise<StoreSettingsData | null> {
  try {
    const res = await apiRequest<
      StoreSettingsApiRow[] | { data?: StoreSettingsApiRow[]; recordset?: StoreSettingsApiRow[] }
    >("/store_settingsGet", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: companyCode,
        location_code: locationCode,
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      storeName: String(row.store_name || "").trim(),
      supportEmail: String(row.support_email || "").trim(),
      supportPhone: String(row.support_phone || "").trim(),
      gstRate: Number(row.gst_rate) || 0,
      freeShippingThreshold: Number(row.free_shipping_threshold) || 0,
      enableCod: row.enable_cod === true || row.enable_cod === 1,
      enableGuestCheckout:
        row.enable_guest_checkout === true || row.enable_guest_checkout === 1,
      maintenanceMode:
        row.maintenance_mode === true || row.maintenance_mode === 1,
    };
  } catch (err) {
    // Handles 404 "Data not found" cleanly
    console.error("Error fetching store settings:", err);
    return null;
  }
}

export async function insertStoreSettingsApi(
  payload: StoreSettingsInsertPayload
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiRequest<ApiActionResponse>("/store_settingsInsert", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(payload),
    });
    return {
      success: res?.success !== false,
      message: res?.message || "Store settings saved successfully",
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || "Failed to save store settings",
    };
  }
}