import { apiRequest } from './apiClient'; // update to match your apiRequest path

export type TrustPillarStatus = 'Active' | 'Inactive';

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