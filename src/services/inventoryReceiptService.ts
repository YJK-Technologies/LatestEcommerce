// src/services/inventoryReceiptService.ts
import { apiRequest } from './apiClient';

export interface InventoryTransactionTypeOption {
  value: string;
  label: string;
}

export interface InventoryReceiptHeaderPayload {
  company_code: string;
  location_code: string;
  ReceiptID?: string;
  DateReceived: string;
  Receipt_Type: string;
  created_by: string;
  modified_by?: string;
}

export interface InventoryReceiptDetailPayload {
  company_code: string;
  location_code: string;
  ReceiptID: string;
  DateReceived: string;
  Warehouse: string;
  Supplier?: string;
  PurchaseOrderID?: string;
  ItemSNo: number;
  ItemCode: string;
  ItemName: string;
  Serial_No?: string;
  QuantityReceived: number;
  Condition?: string;
  ReceivedBy?: string;
  ApprovalStatus?: string;
  Notes?: string;
  Item_BaseUOM?: string;
  created_by: string;
  modified_by?: string;
}

export interface SavedInventoryReceipt {
  receiptId: string;
  dateReceived: string;
  receiptType: string;
  totalItems: number;
  totalQty: number;
  warehouse: string;
  items: {
    itemSNo: number;
    itemCode: string;
    itemName: string;
    warehouse: string;
    quantityReceived: number;
    baseUom: string;
    supplier: string;
    purchaseOrderID: string;
    serialNo: string;
    condition: string;
    receivedBy: string;
    approvalStatus: string;
    notes: string;
  }[];
}

export async function fetchInventoryTransactionTypesApi(
  companyCode: string
): Promise<InventoryTransactionTypeOption[]> {
  const cleanCompany = String(companyCode || '').trim();
  if (!cleanCompany) return [];

  try {
    const res = await apiRequest<
      Record<string, unknown>[] | { data?: Record<string, unknown>[]; recordset?: Record<string, unknown>[] }
    >('/getInventoryTransaction', {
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
        const val = String(
          r.attributedetails_name ??
            r.attributedetails_code ??
            r.attribute_name ??
            r.name ??
            r.value ??
            ''
        ).trim();
        const label = String(
          r.attributedetails_name ?? r.description ?? val
        ).trim();
        return { value: val, label };
      })
      .filter((opt) => opt.value !== '');
  } catch (err) {
    console.error('Error fetching inventory transaction types:', err);
    return [];
  }
}

export async function addInventoryReceiptHeaderApi(
  payload: InventoryReceiptHeaderPayload
): Promise<{ success: boolean; receiptId?: string; message?: string }> {
  try {
    const res = await apiRequest<
      Array<{ ReceiptID?: string }> | { data?: Array<{ ReceiptID?: string }>; message?: string }
    >('/addInventoryReceiptsheader', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify(payload),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    const receiptId = String(rows[0]?.ReceiptID || '').trim();
    if (!receiptId) {
      return { success: false, message: 'ReceiptID not returned from server' };
    }

    return { success: true, receiptId };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Failed to save inventory receipt header',
    };
  }
}

export async function addInventoryReceiptDetailApi(
  payload: InventoryReceiptDetailPayload
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>(
      '/addInventoryReceiptsDetails',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify(payload),
      }
    );

    return {
      success: res?.success !== false,
      message: res?.message || 'Detail inserted successfully',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Failed to save inventory receipt detail',
    };
  }
}

export async function deleteInventoryReceiptApi(params: {
  ReceiptID: string;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    // 1. Delete details first (same sequence as reference)
    await apiRequest('/deleteInventoryReceiptsDetails', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify(params),
    });

    // 2. Delete header
    await apiRequest('/inventoryReceiptsDelete', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify(params),
    });

    return { success: true, message: 'Inventory receipt deleted successfully' };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Failed to delete inventory receipt',
    };
  }
}

export interface InventoryReceiptSearchPayload {
  company_code: string;
  location_code: string;
  ReceiptID?: string;
  DateReceived?: string;
  Receipt_Type?: string;
}

export async function searchInventoryReceiptsApi(
  payload: InventoryReceiptSearchPayload
): Promise<SavedInventoryReceipt[]> {
  try {
    const res = await apiRequest<
      Record<string, unknown>[] | { data?: Record<string, unknown>[]; recordset?: Record<string, unknown>[] }
    >('/InventoryReceiptSearchData', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(payload.company_code || '').trim(),
        location_code: String(payload.location_code || '').trim(),
        ReceiptID: String(payload.ReceiptID || '').trim(),
        DateReceived: String(payload.DateReceived || '').trim(),
        Receipt_Type: String(payload.Receipt_Type || '').trim(),
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows.map((r) => {
      const rawDate = String(r.DateReceived ?? r.date_received ?? '').trim();
      const formattedDate = rawDate ? rawDate.split('T')[0] : '';
      return {
        receiptId: String(r.ReceiptID ?? r.receipt_id ?? '').trim(),
        dateReceived: formattedDate,
        receiptType: String(r.Receipt_Type ?? r.receipt_type ?? '').trim(),
        totalItems: Number(r.total_items ?? r.ItemCount ?? 0),
        totalQty: Number(r.total_qty ?? r.TotalQuantity ?? 0),
        warehouse: String(r.Warehouse ?? r.warehouse ?? '—').trim(),
        items: [],
      };
    });
  } catch (err: any) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('404') || msg.includes('not found')) {
      return [];
    }
    console.error('Error searching inventory receipts:', err);
    return [];
  }
}

export interface InventoryReceiptViewData {
  receiptId: string;
  dateReceived: string;
  receiptType: string;
  totalQuantity: number;
  items: {
    sNo: number;
    itemCode: string;
    itemName: string;
    warehouse: string;
    qty: number;
    condition: string;
  }[];
}

// @mode = 'L' (Initial List Load)
export async function fetchInventoryReceiptListApi(
  companyCode: string,
  locationCode: string
): Promise<SavedInventoryReceipt[]> {
  try {
    const res = await apiRequest<
      Record<string, unknown>[] | { success?: boolean; data?: Record<string, unknown>[] }
    >('/getInventoryReceiptList', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(companyCode || '').trim(),
        location_code: String(locationCode || '').trim(),
      }),
    });

    const rows = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];

    return rows.map((r) => {
      const rawDate = String(r.DateReceived ?? '').trim();
      return {
        receiptId: String(r.ReceiptID ?? '').trim(),
        dateReceived: rawDate ? rawDate.split('T')[0] : '',
        receiptType: String(r.TransactionType ?? r.Receipt_Type ?? '').trim(),
        warehouse: String(r.Warehouse ?? '-').trim(),
        totalItems: Number(r.ItemsCount ?? 0),
        totalQty: Number(r.TotalQuantity ?? 0),
        items: [],
      };
    });
  } catch (err) {
    console.error('Error fetching inventory receipt list:', err);
    return [];
  }
}

// @mode = 'V' (View Button Click)
export async function fetchInventoryReceiptViewApi(params: {
  company_code: string;
  location_code: string;
  ReceiptID: string;
}): Promise<InventoryReceiptViewData | null> {
  try {
    const res = await apiRequest<{
      success?: boolean;
      header?: Record<string, unknown>;
      items?: Record<string, unknown>[];
    }>('/getInventoryReceiptView', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
        ReceiptID: String(params.ReceiptID || '').trim(),
      }),
    });

    if (!res?.header) return null;

    const rawDate = String(res.header.DateReceived ?? '').trim();
    return {
      receiptId: String(res.header.ReceiptID ?? '').trim(),
      dateReceived: rawDate ? rawDate.split('T')[0] : '',
      receiptType: String(res.header.TransactionType ?? '').trim(),
      totalQuantity: Number(res.header.TotalQuantity ?? 0),
      items: (res.items || []).map((it, idx) => ({
        sNo: Number(it.SNo ?? idx + 1),
        itemCode: String(it.ItemCode ?? '').trim(),
        itemName: String(it.ItemName ?? '').trim(),
        warehouse: String(it.Warehouse ?? '-').trim(),
        qty: Number(it.Qty ?? 0),
        condition: String(it.Condition ?? '').trim(),
      })),
    };
  } catch (err) {
    console.error('Error fetching inventory receipt view:', err);
    return null;
  }
}