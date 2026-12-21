import { apiRequest } from './apiClient'; // update to match your apiRequest path

export type AnnouncementStatus = 'Active' | 'Close';

export interface AnnouncementBarItem {
  announcement_id: number;
  announcement_title: string;
  announcement_message: string;
  announcement_type: string;
  coupon_code: string;
  coupon_description: string;
  link_text: string;
  link_route: string;
  display_order: number;
  start_date: string;
  end_date: string;
  status: AnnouncementStatus;
  company_code?: string;
  location_code?: string;
}

export interface InsertAnnouncementBarPayload {
  announcement_title: string;
  announcement_message: string;
  announcement_type: string;
  coupon_code: string;
  coupon_description: string;
  link_text: string;
  link_route: string;
  display_order: number;
  start_date: string;
  end_date: string;
  status: AnnouncementStatus;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface UpdateAnnouncementBarPayload {
  announcement_id: number;
  announcement_title: string;
  announcement_message: string;
  announcement_type: string;
  coupon_code: string;
  coupon_description: string;
  link_text: string;
  link_route: string;
  display_order: number;
  start_date: string;
  end_date: string;
  status: AnnouncementStatus;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface DeleteAnnouncementBarPayload {
  announcement_id: number;
  company_code: string;
  location_code: string;
}

interface MutationResponse {
  success?: boolean;
  message?: string;
}

export async function insertAnnouncementBarApi(
  payload: InsertAnnouncementBarPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/announcementBarInsert', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      ...payload,
      announcement_title: String(payload.announcement_title ?? '').trim(),
      announcement_message: String(payload.announcement_message ?? '').trim(),
      announcement_type: String(payload.announcement_type ?? '').trim(),
      coupon_code: String(payload.coupon_code ?? '').trim().toUpperCase(),
      coupon_description: String(payload.coupon_description ?? '').trim(),
      link_text: String(payload.link_text ?? '').trim(),
      link_route: String(payload.link_route ?? '').trim(),
      display_order: Number(payload.display_order) || 1,
      start_date: payload.start_date || null,
      end_date: payload.end_date || null,
      status: payload.status || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      created_by: String(payload.created_by ?? '').trim(),
    }),
  });
}

export async function updateAnnouncementBarApi(
  payload: UpdateAnnouncementBarPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/announcementBarUpdate', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      ...payload,
      announcement_id: Number(payload.announcement_id) || 0,
      announcement_title: String(payload.announcement_title ?? '').trim(),
      announcement_message: String(payload.announcement_message ?? '').trim(),
      announcement_type: String(payload.announcement_type ?? '').trim(),
      coupon_code: String(payload.coupon_code ?? '').trim().toUpperCase(),
      coupon_description: String(payload.coupon_description ?? '').trim(),
      link_text: String(payload.link_text ?? '').trim(),
      link_route: String(payload.link_route ?? '').trim(),
      display_order: Number(payload.display_order) || 1,
      start_date: payload.start_date || null,
      end_date: payload.end_date || null,
      status: payload.status || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      modified_by: String(payload.modified_by ?? '').trim(),
    }),
  });
}

export async function deleteAnnouncementBarApi(
  payload: DeleteAnnouncementBarPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/announcementBarDelete', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      announcement_id: Number(payload.announcement_id) || 0,
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
    }),
  });
}

export interface SearchAnnouncementBarPayload {
  announcement_message?: string;
  status?: string;
  company_code: string;
  location_code: string;
}

interface AnnouncementBarRow {
  announcement_id?: number | string;
  announcement_title?: string;
  announcement_message?: string;
  announcement_type?: string;
  coupon_code?: string;
  coupon_description?: string;
  link_text?: string;
  link_route?: string;
  display_order?: number | string;
  start_date?: string | null;
  end_date?: string | null;
  status?: string;
  company_code?: string;
  location_code?: string;
}

type SearchAnnouncementResponse =
  | AnnouncementBarRow[]
  | {
    success?: boolean;
    message?: string;
    data?: AnnouncementBarRow[];
    recordset?: AnnouncementBarRow[];
  };

function formatDateOnly(rawDate: unknown): string {
  if (!rawDate) return '';
  const str = String(rawDate).trim();
  if (!str) return '';
  return str.includes('T') ? str.split('T')[0] : str.slice(0, 10);
}

export function mapAnnouncementBarRow(row: AnnouncementBarRow): AnnouncementBarItem {
  const rawStatus = String(row.status ?? 'Active').trim();
  const statusValue: AnnouncementStatus = rawStatus.toLowerCase() === 'close' ? 'Close' : 'Active';

  return {
    announcement_id: Number(row.announcement_id) || 0,
    announcement_title: String(row.announcement_title ?? '').trim(),
    announcement_message: String(row.announcement_message ?? '').trim(),
    announcement_type: String(row.announcement_type ?? '').trim(),
    coupon_code: String(row.coupon_code ?? '').trim(),
    coupon_description: String(row.coupon_description ?? '').trim(),
    link_text: String(row.link_text ?? '').trim(),
    link_route: String(row.link_route ?? '').trim(),
    display_order: Number(row.display_order) || 1,
    start_date: formatDateOnly(row.start_date),
    end_date: formatDateOnly(row.end_date),
    status: statusValue,
    company_code: String(row.company_code ?? '').trim(),
    location_code: String(row.location_code ?? '').trim(),
  };
}

export async function searchAnnouncementBarsApi(
  payload: SearchAnnouncementBarPayload
): Promise<AnnouncementBarItem[]> {
  try {
    const res = await apiRequest<SearchAnnouncementResponse>('/searchAnnouncement', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        announcement_message: String(payload.announcement_message ?? '').trim(),
        status: String(payload.status ?? '').trim(),
        company_code: String(payload.company_code ?? '').trim(),
        location_code: String(payload.location_code ?? '').trim(),
      }),
    });

    const rows: AnnouncementBarRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows.filter(Boolean).map(mapAnnouncementBarRow);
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
    console.error('Error in searchAnnouncementBarsApi:', apiErr?.message || err);
    return [];
  }
}

export async function fetchActiveAnnouncementBarsApi(params: {
  company_code: string;
  location_code: string;
}): Promise<AnnouncementBarItem[]> {
  try {
    const res = await apiRequest<
      AnnouncementBarItem[] | { success?: boolean; data?: AnnouncementBarItem[] }
    >("/VAGetAll", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: params.company_code,
        location_code: params.location_code,
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    return rows
      .map((r) => ({
        announcement_id: Number(r.announcement_id) || 0,
        announcement_title: String(r.announcement_title || "").trim(),
        announcement_message: String(r.announcement_message || "").trim(),
        announcement_type: String(r.announcement_type || "").trim(),
        coupon_code: r.coupon_code ? String(r.coupon_code).trim() : "",
        coupon_description: String(r.coupon_description || "").trim(),
        link_text: String(r.link_text || "").trim(),
        link_route: String(r.link_route || "").trim(),
        display_order: Number(r.display_order) || 1,
        start_date: r.start_date ? String(r.start_date).slice(0, 10) : "",
        end_date: r.end_date ? String(r.end_date).slice(0, 10) : "",
        status: (r.status === "Close" ? "Close" : "Active") as "Active" | "Close",
      }))
      .sort((a, b) => a.display_order - b.display_order);
  } catch (err) {
    console.error("Error fetching active announcement bars:", err);
    return [];
  }
}