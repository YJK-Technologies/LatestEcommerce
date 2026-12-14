import { apiRequest } from './apiClient';

export interface FaqItem {
  faq_id: string;
  faq_category: string;
  question_text: string;
  answer_text: string;
  display_order: number;
  is_active: boolean;
  company_code?: string;
  location_code?: string;
}

export interface FaqInsertPayload {
  faq_category: string;
  question_text: string;
  answer_text: string;
  display_order: number;
  is_active: number;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface FaqUpdatePayload {
  faq_id: string;
  faq_category: string;
  question_text: string;
  answer_text: string;
  display_order: number;
  is_active: number;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface FaqDeletePayload {
  faq_id: string;
  company_code: string;
  location_code: string;
}

const extractRows = (res: unknown): Record<string, unknown>[] => {
  if (Array.isArray(res)) return res as Record<string, unknown>[];
  const obj = res as { data?: unknown; recordset?: unknown } | null;
  if (Array.isArray(obj?.data)) return obj.data as Record<string, unknown>[];
  if (Array.isArray(obj?.recordset)) return obj.recordset as Record<string, unknown>[];
  return [];
};

export async function fetchAllFaqsApi(
  companyCode: string,
  locationCode: string
): Promise<FaqItem[]> {
  const res = await apiRequest<unknown>('/getAllFaqs', {
    method: 'POST',
    body: JSON.stringify({
      company_code: companyCode.trim(),
      location_code: locationCode.trim(),
    }),
  });

  return extractRows(res).map((row) => ({
    faq_id: String(row.faq_id || '').trim(),
    faq_category: String(row.faq_category || '').trim(),
    question_text: String(row.question_text || '').trim(),
    answer_text: String(row.answer_text || '').trim(),
    display_order: Number(row.display_order) || 1,
    is_active:
      row.is_active === true ||
      row.is_active === 1 ||
      String(row.is_active ?? '').trim().toLowerCase() === 'true' ||
      String(row.is_active ?? '').trim() === '1',
    company_code: String(row.company_code || '').trim(),
    location_code: String(row.location_code || '').trim(),
  }));
}

export interface FaqSearchPayload {
  search_text?: string;
  faq_category?: string;
  company_code: string;
  location_code: string;
}

export async function searchFaqsApi(payload: FaqSearchPayload): Promise<FaqItem[]> {
  const res = await apiRequest<unknown>('/searchFaqs', {
    method: 'POST',
    body: JSON.stringify({
      search_text: (payload.search_text || '').trim(),
      faq_category: (payload.faq_category || '').trim(),
      company_code: payload.company_code.trim(),
      location_code: payload.location_code.trim(),
    }),
  });

  return extractRows(res).map((row) => ({
    faq_id: String(row.faq_id || '').trim(),
    faq_category: String(row.faq_category || '').trim(),
    question_text: String(row.question_text || '').trim(),
    answer_text: String(row.answer_text || '').trim(),
    display_order: Number(row.display_order) || 1,
    is_active:
      row.is_active === true ||
      row.is_active === 1 ||
      String(row.is_active ?? '').trim().toLowerCase() === 'true' ||
      String(row.is_active ?? '').trim() === '1',
    company_code: String(row.company_code || '').trim(),
    location_code: String(row.location_code || '').trim(),
  }));
}

export async function insertFaqApi(
  payload: FaqInsertPayload
): Promise<{ success: boolean; message: string; faq_id?: string }> {
  const res = await apiRequest<{ success?: boolean; message?: string; faq_id?: string }>(
    '/insertFaq',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );

  return {
    success: res?.success !== false,
    message: res?.message || 'FAQ created successfully',
    faq_id: res?.faq_id,
  };
}

export async function updateFaqApi(
  payload: FaqUpdatePayload
): Promise<{ success: boolean; message: string }> {
  const res = await apiRequest<{ success?: boolean; message?: string }>('/updateFaq', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return {
    success: res?.success !== false,
    message: res?.message || 'FAQ updated successfully',
  };
}

export async function deleteFaqApi(
  payload: FaqDeletePayload
): Promise<{ success: boolean; message: string }> {
  const res = await apiRequest<{ success?: boolean; message?: string }>('/deleteFaq', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return {
    success: res?.success !== false,
    message: res?.message || 'FAQ deleted successfully',
  };
}

export async function searchStorefrontFaqsApi(
  payload: FaqSearchPayload
): Promise<FaqItem[]> {
  const res = await apiRequest<unknown>('/searchStorefrontFaqs', {
    method: 'POST',
    body: JSON.stringify({
      search_text: (payload.search_text || '').trim(),
      faq_category: (payload.faq_category || '').trim(),
      company_code: payload.company_code.trim(),
      location_code: payload.location_code.trim(),
    }),
  });

  return extractRows(res).map((row) => ({
    faq_id: String(row.faq_id || '').trim(),
    faq_category: String(row.faq_category || '').trim(),
    question_text: String(row.question_text || '').trim(),
    answer_text: String(row.answer_text || '').trim(),
    display_order: Number(row.display_order) || 1,
    is_active:
      row.is_active === true ||
      row.is_active === 1 ||
      String(row.is_active ?? '').trim().toLowerCase() === 'true' ||
      String(row.is_active ?? '').trim() === '1',
    company_code: String(row.company_code || '').trim(),
    location_code: String(row.location_code || '').trim(),
  }));
}