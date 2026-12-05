import { apiRequest } from "./apiClient";
import { DeliveryCarrier } from "../types";

export interface DeliveryCarrierApiRow {
  carrier_id?: string;
  carrier_name?: string;
  service_type?: string;
  avg_delivery_days?: number | string;
  active_shipments?: number;
  on_time_rate?: string;
  carrier_status?: string;
  company_code?: string;
  location_code?: string;
}

export async function fetchAllDeliveryCarriersApi(
  companyCode: string,
  locationCode: string
): Promise<DeliveryCarrier[]> {
  const res = await apiRequest<{ success: boolean; data: DeliveryCarrierApiRow[] }>(
    "/delivery_carriersGetAll",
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
    id: String(row.carrier_id || "").trim(),
    name: String(row.carrier_name || "").trim(),
    serviceType: String(row.service_type || "").trim(),
    avgDeliveryDays: String(row.avg_delivery_days ?? "0").trim(),
    activeShipments: Number(row.active_shipments) || 0,
    onTimeRate: String(row.on_time_rate || "").trim(),
    status:
      String(row.carrier_status || "").trim().toLowerCase() === "paused"
        ? "Paused"
        : "Active",
  }));
}

export async function insertDeliveryCarrierApi(payload: {
  carrier_id: string;
  carrier_name: string;
  service_type: string;
  avg_delivery_days: number;
  active_shipments: number;
  on_time_rate: string;
  carrier_status: string;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date: string;
}): Promise<void> {
  await apiRequest("/delivery_carriersInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function updateDeliveryCarrierApi(payload: {
  carrier_id: string;
  carrier_name: string;
  service_type: string;
  avg_delivery_days: number;
  active_shipments: number;
  on_time_rate: string;
  carrier_status: string;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date: string;
}): Promise<void> {
  await apiRequest("/delivery_carriersUpdate", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function deleteDeliveryCarrierApi(payload: {
  carrier_id: string;
  company_code: string;
  location_code: string;
}): Promise<void> {
  await apiRequest("/delivery_carriersDelete", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}