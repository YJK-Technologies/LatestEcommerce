import { apiRequest } from './apiClient'; // update to match your apiRequest path

export type TrustPillarStatus = 'Active' | 'Close';

export interface FooterTrustPillarItem {
  trust_pillar_id: number;
  icon_name: string;
  pillar_title: string;
  pillar_description: string;
  display_order: number;
  status: TrustPillarStatus;
  company_code?: string;
  location_code?: string;
}

export interface InsertFooterTrustPillarPayload {
  icon_name: string;
  pillar_title: string;
  pillar_description: string;
  display_order: number;
  status: TrustPillarStatus;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface UpdateFooterTrustPillarPayload {
  trust_pillar_id: number;
  icon_name: string;
  pillar_title: string;
  pillar_description: string;
  display_order: number;
  status: TrustPillarStatus;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface DeleteFooterTrustPillarPayload {
  trust_pillar_id: number;
  company_code: string;
  location_code: string;
}

interface MutationResponse {
  success?: boolean;
  message?: string;
}

export async function insertFooterTrustPillarApi(
  payload: InsertFooterTrustPillarPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/footerTrustPillarInsert', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      icon_name: String(payload.icon_name ?? '').trim(),
      pillar_title: String(payload.pillar_title ?? '').trim(),
      pillar_description: String(payload.pillar_description ?? '').trim(),
      display_order: Number(payload.display_order) || 1,
      status: payload.status || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      created_by: String(payload.created_by ?? '').trim(),
    }),
  });
}

export async function updateFooterTrustPillarApi(
  payload: UpdateFooterTrustPillarPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/footerTrustPillarUpdate', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      trust_pillar_id: Number(payload.trust_pillar_id) || 0,
      icon_name: String(payload.icon_name ?? '').trim(),
      pillar_title: String(payload.pillar_title ?? '').trim(),
      pillar_description: String(payload.pillar_description ?? '').trim(),
      display_order: Number(payload.display_order) || 1,
      status: payload.status || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      modified_by: String(payload.modified_by ?? '').trim(),
    }),
  });
}

export async function deleteFooterTrustPillarApi(
  payload: DeleteFooterTrustPillarPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/footerTrustPillarDelete', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      trust_pillar_id: Number(payload.trust_pillar_id) || 0,
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
    }),
  });
}

export interface SearchFooterTrustPillarPayload {
  pillar_description?: string;
  status?: string;
  company_code: string;
  location_code: string;
}

interface FooterTrustPillarRow {
  trust_pillar_id?: number | string;
  icon_name?: string;
  pillar_title?: string;
  pillar_description?: string;
  display_order?: number | string;
  status?: string;
  company_code?: string;
  location_code?: string;
}

type SearchFooterTrustPillarResponse =
  | FooterTrustPillarRow[]
  | {
      success?: boolean;
      message?: string;
      data?: FooterTrustPillarRow[];
      recordset?: FooterTrustPillarRow[];
    };

export function mapFooterTrustPillarRow(
  row: FooterTrustPillarRow
): FooterTrustPillarItem {
  const rawStatus = String(row.status ?? 'Active').trim();
  const statusValue: TrustPillarStatus = rawStatus.toLowerCase() === 'close' || rawStatus.toLowerCase() === 'close' ? 'Close' : 'Active';

  return {
    trust_pillar_id: Number(row.trust_pillar_id) || 0,
    icon_name: String(row.icon_name ?? '').trim(),
    pillar_title: String(row.pillar_title ?? '').trim(),
    pillar_description: String(row.pillar_description ?? '').trim(),
    display_order: Number(row.display_order) || 1,
    status: statusValue,
    company_code: String(row.company_code ?? '').trim(),
    location_code: String(row.location_code ?? '').trim(),
  };
}

export async function searchFooterTrustPillarsApi(
  payload: SearchFooterTrustPillarPayload
): Promise<FooterTrustPillarItem[]> {
  try {
    const res = await apiRequest<SearchFooterTrustPillarResponse>(
      '/getFooterTrustPillar',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify({
          pillar_description: String(payload.pillar_description ?? '').trim(),
          status: String(payload.status ?? '').trim(),
          company_code: String(payload.company_code ?? '').trim(),
          location_code: String(payload.location_code ?? '').trim(),
        }),
      }
    );

    const rows: FooterTrustPillarRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows.filter(Boolean).map(mapFooterTrustPillarRow);
  } catch (err) {
    const apiErr = err as { status?: number; message?: string };
    if (
      apiErr?.status === 404 ||
      String(apiErr?.message || '')
        .toLowerCase()
        .includes('not found')
    ) {
      return [];
    }
    console.error('Error in searchFooterTrustPillarsApi:', apiErr?.message || err);
    return [];
  }
}