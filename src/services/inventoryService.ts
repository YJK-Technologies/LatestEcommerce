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
  locationCode: string,
  stockLevel = '',
  searchText = ''
): Promise<InventoryStockItem[]> {
  try {
    const res = await apiRequest<InventoryStockResponse>('/inventoryItemStock', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(companyCode ?? '').trim(),
        location_code: String(locationCode ?? '').trim(),
        stock_level: String(stockLevel ?? '').trim(),
        search_text: String(searchText ?? '').trim(),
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

export async function fetchProductPriceFilterApi(params: {
  max_price?: number;
  company_code: string;
  location_code: string;
}): Promise<{ matchedCodes: string[]; maxMrp: number }> {
  try {
    const res = await apiRequest<
      | Array<Record<string, unknown>>
      | { success?: boolean; data?: Array<Record<string, unknown>> }
    >('/getProductPriceFilter', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        max_price: Number(params.max_price) || 0,
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    const matchedCodes: string[] = [];
    let highest = 0;

    for (const row of rows) {
      const code = String(row.Item_code ?? '').trim().toLowerCase();
      const mrp = Number(row.MRP_Price) || 0;
      if (code) matchedCodes.push(code);
      if (mrp > highest) highest = mrp;
    }

    const maxMrp = highest > 0 ? Math.ceil(highest / 50) * 50 : 1000;
    return { matchedCodes, maxMrp };
  } catch (err) {
    console.error('Error fetching product price filter:', err);
    return { matchedCodes: [], maxMrp: 1000 };
  }
}

export async function fetchInventoryToggleFilterApi(params: {
  only_in_stock: boolean;
  only_free_delivery: boolean;
  company_code: string;
  location_code: string;
}): Promise<string[]> {
  try {
    const res = await apiRequest<
      | Array<Record<string, unknown>>
      | { success?: boolean; data?: Array<Record<string, unknown>> }
    >('/getInventoryToggleFilter', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        only_in_stock: params.only_in_stock,
        only_free_delivery: params.only_free_delivery,
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    return rows
      .map((row) => String(row.Item_code ?? '').trim().toLowerCase())
      .filter((code) => code.length > 0);
  } catch (err) {
    console.error('Error fetching inventory toggle filter:', err);
    return [];
  }
}