import { apiRequest } from './apiClient';

export interface DashboardScopePayload {
  company_code: string;
  location_code: string;
}

export interface DashboardKpiCardsData {
  Gross_Revenue: number;
  Total_Orders: number;
  Avg_Order_Value: number;
  Registered_Customers: number;
  Active_Catalog_SKUs: number;
  Pending_InTransit_Orders: number;
  Delivered_Orders: number;
  Cancelled_Orders: number;
  Net_Captured_Sales: number;
  Revenue_Growth: number | null;
}

export interface DashboardMonthlyRevenueItem {
  Revenue_Year: number;
  Revenue_Month: number;
  Month_Name: string;
  Monthly_Revenue: number;
}

export interface DashboardPaymentDistributionItem {
  Payment_Method: string;
  Transaction_Count: number;
  Payment_Amount: number;
}

export interface DashboardTopProductItem {
  product_id: string;
  product_title: string;
  brand_name: string;
  units_sold: number;
  sales_amount: number;
  MRP_Price: number;
  item_images: string;
}

export interface DashboardRecentOrderItem {
  order_id: string;
  order_number: string;
  order_date: string;
  user_id: string;
  recipient_name: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
}

const extractRows = <T,>(res: unknown): T[] => {
  if (Array.isArray(res)) return res as T[];
  const obj = res as { data?: unknown; recordset?: unknown } | null;
  if (Array.isArray(obj?.data)) return obj.data as T[];
  if (Array.isArray(obj?.recordset)) return obj.recordset as T[];
  return [];
};

export async function fetchDashboardKpiCardsApi(
  payload: DashboardScopePayload
): Promise<DashboardKpiCardsData | null> {
  const res = await apiRequest<unknown>('/getDashboardKpiCards', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const rows = extractRows<Record<string, unknown>>(res);
  const row = rows[0];
  if (!row) return null;

  return {
    Gross_Revenue: Number(row.Gross_Revenue) || 0,
    Total_Orders: Number(row.Total_Orders) || 0,
    Avg_Order_Value: Number(row.Avg_Order_Value) || 0,
    Registered_Customers: Number(row.Registered_Customers) || 0,
    Active_Catalog_SKUs: Number(row.Active_Catalog_SKUs) || 0,
    Pending_InTransit_Orders: Number(row.Pending_InTransit_Orders) || 0,
    Delivered_Orders: Number(row.Delivered_Orders) || 0,
    Cancelled_Orders: Number(row.Cancelled_Orders) || 0,
    Net_Captured_Sales: Number(row.Net_Captured_Sales) || 0,
    Revenue_Growth:
      row.Revenue_Growth === null || row.Revenue_Growth === undefined
        ? null
        : Number(row.Revenue_Growth),
  };
}

export async function fetchDashboardMonthlyRevenueApi(
  payload: DashboardScopePayload
): Promise<DashboardMonthlyRevenueItem[]> {
  const res = await apiRequest<unknown>('/getDashboardMonthlyRevenue', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return extractRows<Record<string, unknown>>(res).map((row) => ({
    Revenue_Year: Number(row.Revenue_Year) || 0,
    Revenue_Month: Number(row.Revenue_Month) || 0,
    Month_Name: String(row.Month_Name || '').trim(),
    Monthly_Revenue: Number(row.Monthly_Revenue) || 0,
  }));
}

export async function fetchDashboardPaymentDistributionApi(
  payload: DashboardScopePayload
): Promise<DashboardPaymentDistributionItem[]> {
  const res = await apiRequest<unknown>('/getDashboardPaymentDistribution', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return extractRows<Record<string, unknown>>(res).map((row) => ({
    Payment_Method: String(row.Payment_Method || 'Other').trim(),
    Transaction_Count: Number(row.Transaction_Count) || 0,
    Payment_Amount: Number(row.Payment_Amount) || 0,
  }));
}

export async function fetchDashboardTopSellingProductsApi(
  payload: DashboardScopePayload
): Promise<DashboardTopProductItem[]> {
  const res = await apiRequest<unknown>('/getDashboardTopSellingProducts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return extractRows<Record<string, unknown>>(res).map((row) => ({
    product_id: String(row.product_id || '').trim(),
    product_title: String(row.product_title || row.product_id || '').trim(),
    brand_name: String(row.brand_name || '').trim(),
    units_sold: Number(row.units_sold) || 0,
    sales_amount: Number(row.sales_amount) || 0,
    MRP_Price: Number(row.MRP_Price) || 0,
    item_images: String(row.item_images || '').trim(),
  }));
}

export async function fetchDashboardRecentOrdersApi(
  payload: DashboardScopePayload
): Promise<DashboardRecentOrderItem[]> {
  const res = await apiRequest<unknown>('/getDashboardRecentOrders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return extractRows<Record<string, unknown>>(res).map((row) => ({
    order_id: String(row.order_id || '').trim(),
    order_number: String(row.order_number || row.order_id || '').trim(),
    order_date: row.order_date ? String(row.order_date).replace('T', ' ').slice(0, 16) : '',
    user_id: String(row.user_id || '').trim(),
    recipient_name: String(row.recipient_name || '').trim(),
    total_amount: Number(row.total_amount) || 0,
    payment_method: String(row.payment_method || '').trim(),
    payment_status: String(row.payment_status || '').trim(),
    order_status: String(row.order_status || '').trim(),
  }));
}