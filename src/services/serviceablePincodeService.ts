import { apiRequest } from "./apiClient";

export interface ServiceablePincodeItem {
  pincode_id: number;
  pincode: string;
  city_name: string;
  state_name: string;
  express_air_available: boolean;
  white_glove_available: boolean;
  cod_available: boolean;
  company_code: string;
  location_code: string;
}

interface ServiceablePincodeApiRow {
  pincode_id?: number;
  pincode?: string;
  city_name?: string;
  state_name?: string;
  express_air_available?: boolean | number;
  white_glove_available?: boolean | number;
  cod_available?: boolean | number;
  company_code?: string;
  location_code?: string;
}

export async function fetchAllServiceablePincodesApi(
  companyCode: string,
  locationCode: string
): Promise<ServiceablePincodeItem[]> {
  const res = await apiRequest<{ success: boolean; data: ServiceablePincodeApiRow[] }>(
    "/serviceable_pincodesGetAll",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: companyCode,
        location_code: locationCode,
      }),
    }
  );

  return (res?.data || []).map((row) => ({
    pincode_id: Number(row.pincode_id) || 0,
    pincode: String(row.pincode || "").trim(),
    city_name: String(row.city_name || "").trim(),
    state_name: String(row.state_name || "").trim(),
    express_air_available:
      row.express_air_available === true || row.express_air_available === 1,
    white_glove_available:
      row.white_glove_available === true || row.white_glove_available === 1,
    cod_available: row.cod_available === true || row.cod_available === 1,
    company_code: String(row.company_code || companyCode).trim(),
    location_code: String(row.location_code || locationCode).trim(),
  }));
}

export async function insertServiceablePincodeApi(payload: {
  pincode_id: number;
  pincode: string;
  city_name: string;
  state_name: string;
  express_air_available: number;
  white_glove_available: number;
  cod_available: number;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date: string;
}): Promise<void> {
  await apiRequest("/serviceable_pincodesInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateServiceablePincodeApi(payload: {
  pincode_id: number;
  pincode: string;
  city_name: string;
  state_name: string;
  express_air_available: number;
  white_glove_available: number;
  cod_available: number;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date: string;
}): Promise<void> {
  await apiRequest("/serviceable_pincodesUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteServiceablePincodeApi(payload: {
  pincode_id: number;
  company_code: string;
  location_code: string;
}): Promise<void> {
  await apiRequest("/serviceable_pincodesDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}