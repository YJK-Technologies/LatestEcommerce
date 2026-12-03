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