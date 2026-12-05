import { apiRequest } from "./apiClient";

export interface OfferCampaignPayload {
  campaign_id?: string;
  campaign_title: string;
  campaign_type: "Flash Sale" | "Festival Gala" | "Bank Offer" | "BOGO";
  discount_label: string;
  valid_until: string; // YYYY-MM-DD
  is_active: boolean | number;
  company_code: string;
  location_code: string;
  created_by?: string;
  created_date?: string;
  modified_by?: string;
  modified_date?: string;
}

export interface OfferCampaignDeletePayload {
  campaign_id: string;
  company_code: string;
  location_code: string;
}

export interface OfferCampaignItem {
  id: string;
  title: string;
  type: "Flash Sale" | "Festival Gala" | "Bank Offer" | "BOGO";
  discountLabel: string;
  validUntil: string;
  active: boolean;
}

interface OfferCampaignApiRow {
  campaign_id?: string;
  campaign_title?: string;
  campaign_type?: "Flash Sale" | "Festival Gala" | "Bank Offer" | "BOGO";
  discount_label?: string;
  valid_until?: string;
  is_active?: boolean | number;
}

interface ApiActionResponse {
  success?: boolean;
  message?: string;
}

export async function getOfferCampaignsApi(
  companyCode: string,
  locationCode: string
): Promise<OfferCampaignItem[]> {
  try {
    const res = await apiRequest<
      OfferCampaignApiRow[] | { data?: OfferCampaignApiRow[]; recordset?: OfferCampaignApiRow[] }
    >("/offer_campaignsGet", {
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

    return rows.map((row) => ({
      id: String(row.campaign_id || "").trim(),
      title: String(row.campaign_title || "").trim(),
      type: row.campaign_type || "Flash Sale",
      discountLabel: String(row.discount_label || "").trim(),
      validUntil: row.valid_until ? String(row.valid_until).split("T")[0] : "",
      active: row.is_active === true || row.is_active === 1,
    }));
  } catch (err) {
    // Handles 404 "Data not found" cleanly by returning an empty list
    console.error("Error fetching offer campaigns:", err);
    return [];
  }
}

export async function insertOfferCampaignApi(
  payload: OfferCampaignPayload
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiRequest<ApiActionResponse>("/offer_campaignsInsert", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(payload),
    });
    return {
      success: res?.success !== false,
      message: res?.message || "Offer campaign inserted successfully",
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || "Failed to insert offer campaign",
    };
  }
}

export async function updateOfferCampaignApi(
  payload: OfferCampaignPayload
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiRequest<ApiActionResponse>("/offer_campaignsUpdate", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(payload),
    });
    return {
      success: res?.success !== false,
      message: res?.message || "Offer campaign updated successfully",
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || "Failed to update offer campaign",
    };
  }
}

export async function deleteOfferCampaignApi(
  payload: OfferCampaignDeletePayload
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiRequest<ApiActionResponse>("/offer_campaignsDelete", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(payload),
    });
    return {
      success: res?.success !== false,
      message: res?.message || "Offer campaign deleted successfully",
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || "Failed to delete offer campaign",
    };
  }
}