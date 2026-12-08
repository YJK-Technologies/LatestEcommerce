// src/services/addressService.ts
import { config } from '../ApiConfig';
import { Address } from '../types';

export interface CreateCustomerAddressPayload {
  company_code: string;
  location_code: string;
  user_code: string;
  customer_name: string;
  customer_addr_1: string;
  customer_addr_2?: string;
  customer_area?: string;
  customer_state?: string;
  customer_country?: string;
  office_type?: string;
  created_by: string;
}

export interface GetUserCustomerDetailsPayload {
  company_code: string;
  user_code: string;
  location_code?: string;
}

export interface DeleteCustomerAddressPayload {
  keyfield: string;
  customer_code: string;
  company_code: string;
  modified_by: string;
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

export const createCustomerAddressLink = async (
  payload: CreateCustomerAddressPayload
) => {
  const token = localStorage.getItem('token');
  const baseUrl = getBaseUrl();

  const response = await fetch(`${baseUrl}/userCustomerCreateLink`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to save address');
  }

  return data;
};

export const fetchUserCustomerDetails = async (
  payload: GetUserCustomerDetailsPayload,
  fallbackPhone = ''
): Promise<Address[]> => {
  const token = localStorage.getItem('token');
  const baseUrl = getBaseUrl();

  const response = await fetch(`${baseUrl}/getUserCustomerDetails`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to load saved addresses');
  }

  const records = Array.isArray(result.data) ? result.data : [];

  return records.map((row: Record<string, any>, index: number): Address => {
    const rawArea = String(row.customer_area || row.area || '').trim();
    const [parsedCity, parsedPincode] = rawArea.includes(' - ')
      ? rawArea.split(' - ').map((s) => s.trim())
      : [rawArea, ''];

    const customerCode = String(row.customer_code || '').trim();
    const keyfield = String(row.keyfield || row.Keyfield || '').trim();

    return {
      id: String(keyfield || customerCode || row.id || `cust-${index + 1}`),
      name: String(row.customer_name || row.name || 'Customer'),
      phone: String(
        row.customer_mobile ||
          row.mobile_no ||
          row.phone ||
          fallbackPhone ||
          ''
      ),
      addressLine: String(row.customer_addr_1 || row.address1 || ''),
      locality: String(row.customer_addr_2 || row.address2 || ''),
      city: String(row.customer_city || parsedCity || ''),
      state: String(row.customer_state || row.state || ''),
      pincode: String(row.customer_pincode || row.pincode || parsedPincode || ''),
      type:
        String(row.office_type || '').trim().toLowerCase().includes('work') ||
        String(row.office_type || '').trim().toLowerCase().includes('office')
          ? 'Work'
          : 'Home',
      // isDefault: index === 0,
      isDefault:
        String(row.default_customer || '').trim().toLowerCase() === 'yes',
      ...(keyfield ? { keyfield } : {}),
      ...(customerCode ? { customer_code: customerCode } : {}),
    } as Address;
  });
};

export const deleteCustomerAddress = async (
  payload: DeleteCustomerAddressPayload
): Promise<{ success: boolean; message: string }> => {
  const token = localStorage.getItem('token');
  const baseUrl = getBaseUrl();

  const response = await fetch(`${baseUrl}/customerdeleteData`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      company_code: payload.company_code,
      modified_by: payload.modified_by,
      keyfieldsToDelete: [
        {
          keyfield: payload.keyfield,
          customer_code: payload.customer_code,
        },
      ],
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      typeof data === 'string' ? data : data?.message || 'Failed to delete address'
    );
  }

  return {
    success: true,
    message:
      typeof data === 'string'
        ? data
        : data?.message || 'Customer data deleted successfully',
  };
};

export interface SetDefaultAddressPayload {
  customer_code: string;
  company_code: string;
  keyfield: string;
  modified_by: string;
}

export const setDefaultCustomerAddressApi = async (
  payload: SetDefaultAddressPayload
): Promise<{ success: boolean; message: string }> => {
  const token = localStorage.getItem('token');
  const baseUrl = getBaseUrl();

  const response = await fetch(`${baseUrl}/setDefaultCustomerAddress`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok || data?.success === false) {
    throw new Error(data?.message || 'Failed to set default address');
  }

  return {
    success: true,
    message: data?.message || 'Default address updated successfully',
  };
};