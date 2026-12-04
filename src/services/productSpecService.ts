import { config } from '../ApiConfig';

export interface ProductSpecRow {
  spec_id: number;
  product_id: string;
  spec_key: string;
  spec_value: string;
  sort_order: number | string;
  company_code: string;
  location_code: string;
  created_by?: string;
  created_date?: string;
  modified_by?: string;
  modified_date?: string;
}

const getBaseUrl = (): string => {
  const cfg = config as Record<string, string>;
  return (
    cfg.apiBaseUrl ||
    cfg.baseUrl ||
    cfg.API_BASE_URL ||
    cfg.apiUrl ||
    cfg.url ||
    ''
  ).replace(/\/$/, '');
};

const postJson = async <T>(endpoint: string, body: Record<string, unknown>): Promise<T> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${getBaseUrl()}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || 'Request failed');
  }
  return data;
};

export const fetchProductSpecifications = async (payload: {
  product_id?: string;
  spec_key?: string;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; rows: ProductSpecRow[] }> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${getBaseUrl()}/searchProductSpecifications`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      product_id: payload.product_id || '',
      spec_key: payload.spec_key || '',
      company_code: payload.company_code,
      location_code: payload.location_code,
    }),
  });

  if (response.status === 404) {
    return { success: true, rows: [] };
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof data === 'string' ? data : data.message || 'Failed to load specifications'
    );
  }

  return {
    success: true,
    rows: Array.isArray(data) ? data : [],
  };
};

export const insertProductSpecification = (payload: {
  product_id: string;
  spec_key: string;
  spec_value: string;
  sort_order: number;
  company_code: string;
  location_code: string;
  created_by: string;
}) => postJson<{ success: boolean; message: string }>('/product_specificationsInsert', payload);

export const updateProductSpecification = (payload: {
  spec_id: number;
  product_id: string;
  spec_key: string;
  spec_value: string;
  sort_order: number;
  company_code: string;
  location_code: string;
  modified_by: string;
}) => postJson<{ success: boolean; message: string }>('/product_specificationsUpdate', payload);

export const deleteProductSpecification = (payload: {
  spec_id: number;
  product_id: string;
  company_code: string;
  location_code: string;
}) => postJson<{ success: boolean; message: string }>('/product_specificationsDelete', payload);

export interface ItemCodeOption {
  item_code: string;
  item_name: string;
  label: string;
}

export const fetchItemCodes = async (
  company_code: string
): Promise<ItemCodeOption[]> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${getBaseUrl()}/getItemCode`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ company_code }),
  });

  if (response.status === 404) {
    return [];
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof data === 'string' ? data : data.message || 'Failed to load item codes'
    );
  }

  const records = Array.isArray(data) ? data : [];

  return records
    .map((row: Record<string, any>) => {
      const code = String(row.Item_code ?? row.item_code ?? '').trim();
      const name = String(row.Item_name ?? row.item_name ?? '').trim();
      return {
        item_code: code,
        item_name: name,
        label: name ? `${code} - ${name}` : code,
      };
    })
    .filter((item) => item.item_code !== '');
};