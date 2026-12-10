import { apiRequest } from "./apiClient";
import { Coupon } from "../types";

export interface CouponApiRow {
  coupon_code?: string;
  coupon_title?: string;
  discount_percent?: number;
  flat_discount?: number;
  max_discount?: number;
  min_spend?: number;
  expiry_date?: string;
  coupon_description?: string;
  terms_and_conditions?: string;
  category_id?: string;
  is_active?: boolean | number;
  show_suggestion?: boolean | number;
  company_code?: string;
  location_code?: string;
}

export async function fetchAllCouponsApi(
  companyCode: string,
  locationCode: string
): Promise<Coupon[]> {
  const res = await apiRequest<{ success: boolean; data: CouponApiRow[] }>(
    "/couponsGetAll",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: companyCode,
        location_code: locationCode,
      }),
    }
  );

  const rows = res?.data || [];
  return rows.map((row) => ({
    code: String(row.coupon_code || "").trim().toUpperCase(),
    title: String(row.coupon_title || "").trim(),
    discountPercent: Number(row.discount_percent) > 0 ? Number(row.discount_percent) : undefined,
    flatDiscount: Number(row.flat_discount) > 0 ? Number(row.flat_discount) : undefined,
    maxDiscount: Number(row.max_discount) > 0 ? Number(row.max_discount) : undefined,
    minSpend: Number(row.min_spend) || 0,
    expiryDate: row.expiry_date ? String(row.expiry_date).split("T")[0] : "",
    description: String(row.coupon_description || "").trim(),
    terms: String(row.terms_and_conditions || "").trim(),
    category: String(row.category_id || "").trim() || undefined,
    active: row.is_active === true || row.is_active === 1,
    showSuggestion: row.show_suggestion === true || row.show_suggestion === 1,
  }));
}

export async function insertCouponApi(payload: {
  coupon_code: string;
  coupon_title: string;
  discount_percent: number;
  flat_discount: number;
  max_discount: number;
  min_spend: number;
  expiry_date: string;
  coupon_description: string;
  terms_and_conditions: string;
  category_id: string;
  is_active: number;
  show_suggestion: number;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date: string;
}): Promise<void> {
  await apiRequest("/couponsInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateCouponApi(payload: {
  coupon_code: string;
  coupon_title: string;
  discount_percent: number;
  flat_discount: number;
  max_discount: number;
  min_spend: number;
  expiry_date: string;
  coupon_description: string;
  terms_and_conditions: string;
  category_id: string;
  is_active: number;
  show_suggestion: number;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date: string;
}): Promise<void> {
  await apiRequest("/couponsUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteCouponApi(payload: {
  coupon_code: string;
  category_id: string;
  company_code: string;
  location_code: string;
}): Promise<void> {
  await apiRequest("/couponsDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function fetchSuggestedCouponsApi(payload: {
  user_id: string;
  company_code: string;
  location_code: string;
}): Promise<Coupon[]> {
  try {
    const res = await apiRequest<{ success?: boolean; data?: Record<string, unknown>[] }>(
      "/couponsSuggestedGetAll",
      {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify(payload),
      }
    );

    const rows = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    return rows.map((r) => ({
      code: String(r.coupon_code || "").trim(),
      title: String(r.coupon_title || "").trim(),
      discountPercent: Number(r.discount_percent) || 0,
      flatDiscount: Number(r.flat_discount) || 0,
      maxDiscount: Number(r.max_discount) || 0,
      minSpend: Number(r.min_spend) || 0,
      expiryDate: String(r.expiry_date || ""),
      description: String(r.coupon_description || ""),
      terms: String(r.terms_and_conditions || ""),
      category: String(r.category_id || ""),
      active: Boolean(r.is_active),
    }));
  } catch (err) {
    console.error("Error in fetchSuggestedCouponsApi:", err);
    return [];
  }
}

//Valid Coupon Dropdown
export interface ValidCouponOption {
  coupon_code: string;
  coupon_title: string;
}

export async function fetchValidCouponDropdownApi(
  companyCode: string,
  locationCode: string
): Promise<ValidCouponOption[]> {
  try {
    const res = await apiRequest<
      | ValidCouponOption[]
      | { success?: boolean; data?: ValidCouponOption[]; recordset?: ValidCouponOption[] }
    >("/validCouponDropdown", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(companyCode ?? "").trim(),
        location_code: String(locationCode ?? "").trim(),
      }),
    });

    const rows: ValidCouponOption[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.coupon_code === "string")
      .map((row) => ({
        coupon_code: String(row.coupon_code || "").trim(),
        coupon_title: String(row.coupon_title || "").trim(),
      }))
      .filter((opt) => opt.coupon_code.length > 0);
  } catch (err) {
    const apiErr = err as { status?: number; message?: string };
    if (apiErr?.status === 404 || String(apiErr?.message || "").toLowerCase().includes("not found")) {
      return [];
    }
    console.error("Error in fetchValidCouponDropdownApi:", apiErr?.message || err);
    return [];
  }
}