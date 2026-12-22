// storeSettingsService.ts
import { apiRequest } from "./apiClient";
import { updateInsertConfig } from '../config/insertConfig';
import { resolveImageLocation } from "./imageLocationService";

export interface StoreSettingsData {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  gstRate: number;
  freeShippingThreshold: number;
  enableCod: boolean;
  enableGuestCheckout: boolean;
  maintenanceMode: boolean;
  paymentQrUrl?: string;
  companyCode?: string;
  locationCode?: string;
  companyName?: string;
  locationName?: string;
  userCompanyCode?: string;
  userLocationCode?: string;
  defaultWarehouse?: string;
  companyLogo?: string;
  companyDescription?: string;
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
  payment_qr_url?: string;
  old_payment_qr_url?: string;
  company_code: string;
  location_code: string;
  company_name?: string;
  location_name?: string;
  User_Company_code: string;
  User_Location_code: string;
  DefaultWarehouse?: string;
  created_by: string;
  created_date: string;
}

export interface UserCompanyMappingRow {
  user_code: string;
  user_name: string;
  company_no: string;
  company_name: string;
  location_no: string;
  location_name: string;
  short_name?: string;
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
  payment_qr_url?: string | null;
  company_code?: string;
  location_code?: string;
  company_name?: string;
  location_name?: string;
  User_Company_code?: string;
  User_Location_code?: string;
  DefaultWarehouse?: string;
  default_warehouse?: string;
  company_logo?: { type?: string; data?: number[] } | string | null;
  company_description?: string;
}

interface ApiActionResponse {
  success?: boolean;
  message?: string;
}

export async function getUserCompanyMappingsApi(
  userCode: string
): Promise<UserCompanyMappingRow[]> {
  try {
    const res = await apiRequest<
      UserCompanyMappingRow[] | { data?: UserCompanyMappingRow[]; recordset?: UserCompanyMappingRow[] }
    >("/getusercompany", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({ user_code: userCode }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows.map((r) => ({
      user_code: String(r.user_code || "").trim(),
      user_name: String(r.user_name || "").trim(),
      company_no: String(r.company_no || "").trim(),
      company_name: String(r.company_name || "").trim(),
      location_no: String(r.location_no || "").trim(),
      location_name: String(r.location_name || "").trim(),
      short_name: String(r.short_name || "").trim(),
    }));
  } catch (err) {
    console.error("Error fetching user company mappings:", err);
    return [];
  }
}

export async function getStoreSettingsApi(
  companyCode = '',
  locationCode = ''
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
    const activeCompany =
      String(row.User_Company_code || '').trim() || String(row.company_code || '').trim();
    const activeLocation =
      String(row.User_Location_code || '').trim() || String(row.location_code || '').trim();

    // Hydrate global INSERT_CONFIG from SQL Server
    updateInsertConfig(activeCompany, activeLocation);

    return {
      storeName: String(row.store_name || '').trim(),
      supportEmail: String(row.support_email || '').trim(),
      supportPhone: String(row.support_phone || '').trim(),
      gstRate: Number(row.gst_rate) || 0,
      freeShippingThreshold: Number(row.free_shipping_threshold) || 0,
      enableCod: row.enable_cod === true || row.enable_cod === 1,
      enableGuestCheckout:
        row.enable_guest_checkout === true || row.enable_guest_checkout === 1,
      maintenanceMode:
        row.maintenance_mode === true || row.maintenance_mode === 1,
      paymentQrUrl: row.payment_qr_url
        ? resolveImageLocation(row.payment_qr_url, 'store_settings')
        : '',
      companyCode: String(row.company_code || '').trim(),
      locationCode: String(row.location_code || '').trim(),
      companyName: String(row.company_name || '').trim(),
      locationName: String(row.location_name || '').trim(),
      userCompanyCode: String(row.User_Company_code || '').trim(),
      userLocationCode: String(row.User_Location_code || '').trim(),
      defaultWarehouse: String(row.DefaultWarehouse ?? row.default_warehouse ?? '').trim(),
      companyLogo: bufferToImageSrc(row.company_logo),
      companyDescription: String(row.company_description || '').trim(),
    };
  } catch (err) {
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

    const ok = res?.success !== false;
    if (ok) {
      updateInsertConfig(
        payload.User_Company_code || payload.company_code,
        payload.User_Location_code || payload.location_code
      );
    }

    return {
      success: ok,
      message: res?.message || "Store settings saved successfully",
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || "Failed to save store settings",
    };
  }
}

function bufferToImageSrc(
  img: { type?: string; data?: number[] } | string | null | undefined
): string {
  if (!img) return "";
  if (typeof img === "string") {
    const trimmed = img.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("data:") || trimmed.startsWith("http")) return trimmed;
    return `data:image/png;base64,${trimmed}`;
  }
  if (Array.isArray(img.data) && img.data.length > 0) {
    let binary = "";
    const bytes = new Uint8Array(img.data);
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `data:image/png;base64,${window.btoa(binary)}`;
  }
  return "";
}

export interface WarehouseOption {
  warehouse_code: string;
  warehouse_name: string;
}

export async function getWarehouseDropdownApi(
  companyCode: string
): Promise<WarehouseOption[]> {
  const cleanCompany = String(companyCode || '').trim();
  if (!cleanCompany) return [];

  try {
    const res = await apiRequest<
      Record<string, unknown>[] | { data?: Record<string, unknown>[]; recordset?: Record<string, unknown>[] }
    >('/getwarehousedrop', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({ company_code: cleanCompany }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .map((r) => {
        const code = String(
          r.warehouse_code ?? r.Warehouse_code ?? r.warehouse_id ?? r.code ?? ''
        ).trim();
        const name = String(
          r.warehouse_name ?? r.Warehouse_name ?? r.name ?? code
        ).trim();
        return { warehouse_code: code, warehouse_name: name };
      })
      .filter((w) => w.warehouse_code !== '');
  } catch (err) {
    console.error('Error fetching warehouse dropdown:', err);
    return [];
  }
}