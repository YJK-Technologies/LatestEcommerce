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