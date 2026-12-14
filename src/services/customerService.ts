import { apiRequest } from './apiClient';

export interface EcommerceCustomerItem {
  customer_code: string;
  customer_name: string;
  customer_mobile_no: string;
  customer_email_id: string;
  user_code: string;
  role_id: string;
  role_name: string;
  membership_tier: 'Standard' | 'Gold' | 'Diamond VIP';
  customer_status: string;
  total_orders: number;
  latest_order_date: string;
  total_order_amount: number;
}

const mapCustomerRow = (row: Record<string, unknown>): EcommerceCustomerItem => {
  const rawTier = String(row.membership_tier ?? 'Standard').trim();
  const tier: 'Standard' | 'Gold' | 'Diamond VIP' =
    rawTier === 'Diamond VIP' || rawTier === 'Gold' ? rawTier : 'Standard';

  return {
    customer_code: String(row.customer_code ?? '').trim(),
    customer_name: String(row.customer_name ?? '').trim(),
    customer_mobile_no: String(row.customer_mobile_no ?? '').trim(),
    customer_email_id: String(row.customer_email_id ?? '').trim(),
    user_code: String(row.user_code ?? '').trim(),
    role_id: String(row.role_id ?? '').trim(),
    role_name: String(row.role_name ?? 'Customer').trim(),
    membership_tier: tier,
    customer_status: String(row.customer_status ?? 'Active').trim(),
    total_orders: Number(row.total_orders) || 0,
    latest_order_date: String(row.latest_order_date ?? '').trim(),
    total_order_amount: Number(row.total_order_amount) || 0,
  };
};

export async function fetchEcommerceCustomersApi(params: {
  company_code: string;
  location_code: string;
  created_by?: string;
  modified_by?: string;
}): Promise<EcommerceCustomerItem[]> {
  try {
    const res = await apiRequest<{ success?: boolean; data?: Record<string, unknown>[] }>(
      '/EcommerceCustomer',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify(params),
      }
    );
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map(mapCustomerRow);
  } catch (err) {
    console.error('Error fetching ecommerce customers:', err);
    return [];
  }
}

export async function searchEcommerceCustomersApi(params: {
  search_text: string;
  company_code: string;
  location_code: string;
  created_by?: string;
  modified_by?: string;
}): Promise<EcommerceCustomerItem[]> {
  try {
    const res = await apiRequest<{ success?: boolean; data?: Record<string, unknown>[] }>(
      '/searchEcommerceCustomer',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify(params),
      }
    );
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map(mapCustomerRow);
  } catch (err) {
    console.error('Error searching ecommerce customers:', err);
    return [];
  }
}

export async function updateECMembershipTierApi(params: {
  membership_tier: 'Standard' | 'Gold' | 'Diamond VIP';
  customer_code: string;
  company_code: string;
  location_code: string;
  created_by?: string;
  modified_by?: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>(
      '/updateECMembershipTier',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify(params),
      }
    );
    return {
      success: Boolean(res?.success),
      message: res?.message,
    };
  } catch (err) {
    console.error('Error updating membership tier:', err);
    return { success: false, message: 'Failed to update membership tier' };
  }
}