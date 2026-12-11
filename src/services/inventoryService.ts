import { apiRequest } from './apiClient';

export interface InventoryStockApiRow {
  Item_code?: string | null;
  Item_name?: string | null;
  brand_name?: string | null;
  MRP_Price?: number | string | null;
  Item_Category_Name?: string | null;
  warehouse?: string | null;
  current_stock?: number | string | null;
}

export interface InventoryStockItem {
  itemCode: string;
  itemName: string;
  brandName: string;
  mrpPrice: number;
  categoryName: string;
  warehouse: string;
  currentStock: number;
}

type InventoryStockResponse =
  | InventoryStockApiRow[]
  | {
      success?: boolean;
      message?: string;
      data?: InventoryStockApiRow[];
      recordset?: InventoryStockApiRow[];
    };

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function mapInventoryStockRow(row: InventoryStockApiRow): InventoryStockItem {
  const rawWarehouse = row.warehouse == null ? '' : String(row.warehouse).trim();
  const normalizedWarehouse =
    rawWarehouse.toLowerCase() === 'null' ? '' : rawWarehouse;

  return {
    itemCode: String(row.Item_code ?? '').trim(),
    itemName: String(row.Item_name ?? '').trim(),
    brandName: String(row.brand_name ?? '').trim(),
    mrpPrice: Math.max(0, toSafeNumber(row.MRP_Price, 0)),
    categoryName: String(row.Item_Category_Name ?? '').trim(),
    warehouse: normalizedWarehouse,
    currentStock: Math.max(0, Math.floor(toSafeNumber(row.current_stock, 0))),
  };
}

export async function fetchInventoryItemStockApi(
  companyCode: string,
  locationCode: string
): Promise<InventoryStockItem[]> {
  try {
    const res = await apiRequest<InventoryStockResponse>('/inventoryItemStock', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(companyCode ?? '').trim(),
        location_code: String(locationCode ?? '').trim(),
      }),
    });

    const rows: InventoryStockApiRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((row): row is InventoryStockApiRow => Boolean(row && typeof row === 'object'))
      .map(mapInventoryStockRow)
      .filter((item) => item.itemCode.length > 0);
  } catch (err) {
    const apiErr = err as { status?: number; message?: string };
    if (
      apiErr?.status === 404 ||
      String(apiErr?.message ?? '')
        .toLowerCase()
        .includes('not found')
    ) {
      return [];
    }
    console.error('Error in fetchInventoryItemStockApi:', apiErr?.message ?? err);
    return [];
  }
}

export interface InventoryToggleItem {
  current_stock: number;
  in_stock: boolean;
  free_delivery: boolean;
}

export async function fetchInventoryToggleFilterApi(params: {
  company_code: string;
  location_code: string;
}): Promise<Record<string, InventoryToggleItem>> {
  try {
    const res = await apiRequest<
      | Array<Record<string, unknown>>
      | { success?: boolean; data?: Array<Record<string, unknown>> }
    >('/getInventoryToggleFilter', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    const map: Record<string, InventoryToggleItem> = {};
    for (const row of rows) {
      const code = String(row.Item_code ?? '').trim().toLowerCase();
      if (!code) continue;
      map[code] = {
        current_stock: Number(row.current_stock) || 0,
        in_stock: row.in_stock === true || Number(row.in_stock) === 1,
        free_delivery: row.free_delivery === true || Number(row.free_delivery) === 1,
      };
    }

    return map;
  } catch (err) {
    console.error('Error fetching inventory toggle filter:', err);
    return {};
  }
}

export async function fetchProductPriceFilterApi(params: {
  company_code: string;
  location_code: string;
}): Promise<{ mrpMap: Record<string, number>; maxMrp: number }> {
  try {
    const res = await apiRequest<
      | Array<Record<string, unknown>>
      | { success?: boolean; data?: Array<Record<string, unknown>> }
    >('/getProductPriceFilter', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    const mrpMap: Record<string, number> = {};
    let highest = 0;

    for (const row of rows) {
      const code = String(row.Item_code ?? '').trim().toLowerCase();
      const mrp = Number(row.MRP_Price) || 0;
      if (!code) continue;
      mrpMap[code] = mrp;
      if (mrp > highest) highest = mrp;
    }

    // Round up slightly for a clean slider ceiling (minimum 100)
    const maxMrp = highest > 0 ? Math.ceil(highest / 50) * 50 : 1000;
    return { mrpMap, maxMrp };
  } catch (err) {
    console.error('Error fetching product price filter:', err);
    return { mrpMap: {}, maxMrp: 1000 };
  }
}