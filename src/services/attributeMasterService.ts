import { apiRequest, ApiError } from "./apiClient";

export interface CountryAttributeRow {
  attributedetails_name: string;
  descriptions: string;
}

export interface CountryOption {
  value: string;
  label: string;
}

type GetCountryApiResponse =
  | CountryAttributeRow[]
  | {
      success?: boolean;
      data?: CountryAttributeRow[];
      recordset?: CountryAttributeRow[];
      message?: string;
    };

export async function fetchCountriesMaster(
  companyCode: string
): Promise<CountryOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getCountry", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchCountriesMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchStateMaster(
  companyCode: string
): Promise<CountryOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getState", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.attributedetails_name || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchStateMaster:", apiErr?.message || err);
    return [];
  }
}

export interface AttributeOption {
  value: string;
  label: string;
}

export async function fetchStatusMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getStatus", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchStatusMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchUomMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getuom", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.attributedetails_name || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchUomMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchOurBrandMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getourbrand", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.attributedetails_name || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchOurBrandMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchItemGroupMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getItemGroupCode", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchItemGroupMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchMeasurementTypeMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getMeasurementType", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchMeasurementTypeMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchAnnouncementTypeMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getAnnouncementType", {
      method: "POST",
      body: JSON.stringify({
        company_code: String(companyCode ?? "").trim(),
      }),
    });
 
    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];
 
    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchAnnouncementTypeMaster:", apiErr?.message || err);
    return [];
  }
}

export interface OrderStatusOption {
  value: string;
  label: string;
  description: string;
}

export async function fetchOrderStatusMaster(
  companyCode: string
): Promise<OrderStatusOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getOrderStatus", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });
 
    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];
 
    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: row.attributedetails_name.trim(),
        description: (row.descriptions || "").trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchOrderStatusMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchLinkRouteMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getLinkRoute", {
      method: "POST",
      body: JSON.stringify({
        company_code: String(companyCode ?? "").trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchLinkRouteMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchNavigationTypeMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getNavigationType", {
      method: "POST",
      body: JSON.stringify({
        company_code: String(companyCode ?? "").trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchLinkRouteMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchIconNameMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getIconName", {
      method: "POST",
      body: JSON.stringify({
        company_code: String(companyCode ?? "").trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: (row.descriptions || row.attributedetails_name).trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchLinkRouteMaster:", apiErr?.message || err);
    return [];
  }
}

export interface ReturnReasonOption {
  value: string;
  label: string;
  description: string;
}

export async function fetchReturnReasonsMaster(
  companyCode: string
): Promise<ReturnReasonOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getReturnReasons", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: row.attributedetails_name.trim(),
        description: (row.descriptions || "").trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchReturnReasonsMaster:", apiErr?.message || err);
    return [];
  }
}

export interface ReturnStatusOption {
  value: string;
  label: string;
  description: string;
}

export async function fetchReturnStatusMaster(
  companyCode: string
): Promise<ReturnStatusOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getReturnStatus", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: row.attributedetails_name.trim(),
        description: (row.descriptions || "").trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchReturnStatusMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchNotificationTypeMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getNotificationTypes", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => ({
        value: row.attributedetails_name.trim(),
        label: row.attributedetails_name.trim(),
      }))
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchNotificationTypeMaster:", apiErr?.message || err);
    return [];
  }
}

const NOTIFICATION_CODE_ENDPOINTS: Record<string, string> = {
  order: "/getNotifyOrderCodes",
  shipping: "/getNotifyShippingCodes",
  payment: "/getNotifyPaymentCodes",
  return: "/getNotifyReturnCodes",
  offer: "/getNotifyOfferCodes",
  "price drop": "/getNotifyPriceDropCodes",
  stock: "/getNotifyStockCodes",
};

export async function fetchNotificationCodesByType(
  companyCode: string,
  notificationType: string
): Promise<AttributeOption[]> {
  const endpoint =
    NOTIFICATION_CODE_ENDPOINTS[notificationType.trim().toLowerCase()];

  if (!companyCode.trim() || !endpoint) return [];

  try {
    const res = await apiRequest<GetCountryApiResponse>(endpoint, {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: CountryAttributeRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .map((row) => {
        const cleanCode = row.attributedetails_name.trim().toUpperCase();
        return {
          value: cleanCode,
          label: cleanCode,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchNotificationCodesByType:", apiErr?.message || err);
    return [];
  }
}

export async function fetchPaymentStatusMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  if (!companyCode.trim()) return [];
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getPaymentStatuses", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: (CountryAttributeRow & { order_no?: number | string })[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .sort((a, b) => Number(a.order_no ?? 0) - Number(b.order_no ?? 0))
      .map((row) => {
        const cleanVal = row.attributedetails_name.trim();
        return {
          value: cleanVal,
          label: cleanVal,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchPaymentStatusMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchReturnTypeMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  if (!companyCode.trim()) return [];
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getReturnTypes", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: (CountryAttributeRow & { order_no?: number | string })[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .sort((a, b) => Number(a.order_no ?? 0) - Number(b.order_no ?? 0))
      .map((row) => {
        const cleanVal = row.attributedetails_name.trim();
        return {
          value: cleanVal,
          label: cleanVal,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchReturnTypeMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchStockLevelMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  if (!companyCode.trim()) return [];
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getStockLevels", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: (CountryAttributeRow & { order_no?: number | string })[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .sort((a, b) => Number(a.order_no ?? 0) - Number(b.order_no ?? 0))
      .map((row) => {
        const cleanVal = row.attributedetails_name.trim();
        return {
          value: cleanVal,
          label: cleanVal,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchStockLevelMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchFaqCategoryMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  if (!companyCode.trim()) return [];
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getFaqCategories", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: (CountryAttributeRow & { order_no?: number | string })[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .sort((a, b) => Number(a.order_no ?? 0) - Number(b.order_no ?? 0))
      .map((row) => {
        const cleanVal = row.attributedetails_name.trim();
        return {
          value: cleanVal,
          label: cleanVal,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchFaqCategoryMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchDiscountTypeMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  if (!companyCode.trim()) return [];
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getDiscountTypes", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: (CountryAttributeRow & { order_no?: number | string })[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .sort((a, b) => Number(a.order_no ?? 0) - Number(b.order_no ?? 0))
      .map((row) => {
        const cleanVal = row.attributedetails_name.trim();
        return {
          value: cleanVal,
          label: cleanVal,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchDiscountTypeMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchLoyaltyTierMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  if (!companyCode.trim()) return [];
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getLoyaltyTiers", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: (CountryAttributeRow & { order_no?: number | string })[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .sort((a, b) => Number(a.order_no ?? 0) - Number(b.order_no ?? 0))
      .map((row) => {
        const cleanVal = row.attributedetails_name.trim();
        return {
          value: cleanVal,
          label: cleanVal,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchLoyaltyTierMaster:", apiErr?.message || err);
    return [];
  }
}

export async function fetchCampaignTypeMaster(
  companyCode: string
): Promise<AttributeOption[]> {
  if (!companyCode.trim()) return [];
  try {
    const res = await apiRequest<GetCountryApiResponse>("/getCampaignTypes", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
      }),
    });

    const rows: (CountryAttributeRow & { order_no?: number | string })[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row) => row && typeof row.attributedetails_name === "string")
      .sort((a, b) => Number(a.order_no ?? 0) - Number(b.order_no ?? 0))
      .map((row) => {
        const cleanVal = row.attributedetails_name.trim();
        return {
          value: cleanVal,
          label: cleanVal,
        };
      })
      .filter((opt) => opt.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    console.error("Error in fetchCampaignTypeMaster:", apiErr?.message || err);
    return [];
  }
}