// footerMenuService.ts
import { apiRequest } from './apiClient'; // update to match your apiRequest path

export type FooterStatus = 'Active' | 'Close';
export type FooterNavigationType = 'ROUTE' | 'TEXT' | 'INTERNAL' | 'EXTERNAL';

export interface FooterMenuSectionItem {
  section_id: number;
  section_title: string;
  display_order: number;
  status: FooterStatus;
  company_code?: string;
  location_code?: string;
}

export interface InsertFooterMenuSectionPayload {
  section_title: string;
  display_order: number;
  status: FooterStatus;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface UpdateFooterMenuSectionPayload {
  section_id: number;
  section_title: string;
  display_order: number;
  status: FooterStatus;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface DeleteFooterMenuSectionPayload {
  section_id: number;
  company_code: string;
  location_code: string;
}

export interface FooterMenuItem {
  menu_item_id: number;
  section_id: number;
  section_title?: string;
  item_text: string;
  navigation_type: FooterNavigationType;
  link_route: string;
  route_param_key: string;
  route_param_value: string;
  external_url: string;
  display_order: number;
  highlight_flag: boolean;
  status: FooterStatus;
  company_code?: string;
  location_code?: string;
}

export interface InsertFooterMenuItemPayload {
  section_id: number;
  item_text: string;
  navigation_type: FooterNavigationType;
  link_route: string;
  route_param_key: string;
  route_param_value: string;
  external_url: string;
  display_order: number;
  highlight_flag: boolean;
  status: FooterStatus;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface UpdateFooterMenuItemPayload {
  menu_item_id: number;
  section_id: number;
  item_text: string;
  navigation_type: FooterNavigationType;
  link_route: string;
  route_param_key: string;
  route_param_value: string;
  external_url: string;
  display_order: number;
  highlight_flag: boolean;
  status: FooterStatus;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface DeleteFooterMenuItemPayload {
  menu_item_id: number;
  company_code: string;
  location_code: string;
}

interface MutationResponse {
  success?: boolean;
  message?: string;
}

// --- Footer Menu Sections ---

export async function insertFooterMenuSectionApi(
  payload: InsertFooterMenuSectionPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/footerMenuSectionInsert', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      section_title: String(payload.section_title ?? '').trim(),
      display_order: Number(payload.display_order) || 1,
      status: payload.status || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      created_by: String(payload.created_by ?? '').trim(),
    }),
  });
}

export async function updateFooterMenuSectionApi(
  payload: UpdateFooterMenuSectionPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/footerMenuSectionUpdate', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      section_id: Number(payload.section_id) || 0,
      section_title: String(payload.section_title ?? '').trim(),
      display_order: Number(payload.display_order) || 1,
      status: payload.status || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      modified_by: String(payload.modified_by ?? '').trim(),
    }),
  });
}

export async function deleteFooterMenuSectionApi(
  payload: DeleteFooterMenuSectionPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/footerMenuSectionDelete', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      section_id: Number(payload.section_id) || 0,
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
    }),
  });
}

export interface SearchFooterMenuSectionPayload {
  section_title?: string;
  status?: string;
  company_code: string;
  location_code: string;
}

interface FooterMenuSectionRow {
  section_id?: number | string;
  section_title?: string;
  display_order?: number | string;
  status?: string;
  company_code?: string;
  location_code?: string;
}

type SearchFooterMenuSectionResponse =
  | FooterMenuSectionRow[]
  | {
      success?: boolean;
      message?: string;
      data?: FooterMenuSectionRow[];
      recordset?: FooterMenuSectionRow[];
    };

export function mapFooterMenuSectionRow(
  row: FooterMenuSectionRow
): FooterMenuSectionItem {
  const rawStatus = String(row.status ?? 'Active').trim();
  const statusValue: FooterStatus =
    rawStatus.toLowerCase() === 'close' ? 'Close' : 'Active';

  return {
    section_id: Number(row.section_id) || 0,
    section_title: String(row.section_title ?? '').trim(),
    display_order: Number(row.display_order) || 1,
    status: statusValue,
    company_code: String(row.company_code ?? '').trim(),
    location_code: String(row.location_code ?? '').trim(),
  };
}

export async function searchFooterMenuSectionsApi(
  payload: SearchFooterMenuSectionPayload
): Promise<FooterMenuSectionItem[]> {
  try {
    const res = await apiRequest<SearchFooterMenuSectionResponse>(
      '/searchFooterMenuSection',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify({
          section_title: String(payload.section_title ?? '').trim(),
          status: String(payload.status ?? '').trim(),
          company_code: String(payload.company_code ?? '').trim(),
          location_code: String(payload.location_code ?? '').trim(),
        }),
      }
    );

    const rows: FooterMenuSectionRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows.filter(Boolean).map(mapFooterMenuSectionRow);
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
    console.error('Error in searchFooterMenuSectionsApi:', apiErr?.message || err);
    return [];
  }
}

export interface FooterSectionOption {
  section_id: number;
  section_title: string;
}

interface FooterSectionDropdownRow {
  section_id?: number | string;
  section_title?: string;
}

type FooterSectionDropdownResponse =
  | FooterSectionDropdownRow[]
  | {
      success?: boolean;
      message?: string;
      data?: FooterSectionDropdownRow[];
      recordset?: FooterSectionDropdownRow[];
    };

export async function fetchFooterMenuSectionDropdownApi(
  companyCode: string,
  locationCode: string
): Promise<FooterSectionOption[]> {
  try {
    const res = await apiRequest<FooterSectionDropdownResponse>(
      '/getFooterMenuSection',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify({
          company_code: String(companyCode ?? '').trim(),
          location_code: String(locationCode ?? '').trim(),
        }),
      }
    );

    const rows: FooterSectionDropdownRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter(Boolean)
      .map((row) => ({
        section_id: Number(row.section_id) || 0,
        section_title: String(row.section_title ?? '').trim(),
      }))
      .filter((opt) => opt.section_id > 0 && opt.section_title.length > 0);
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
    console.error('Error in fetchFooterMenuSectionDropdownApi:', apiErr?.message || err);
    return [];
  }
}

// --- Footer Menu Items ---
function normalizeNavigationType(raw: unknown): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return 'ROUTE';
  const upper = trimmed.toUpperCase();
  if (upper === 'ROUTE' || upper === 'TEXT') return upper;
  if (upper === 'EXTERNAL') return 'External';
  if (upper === 'INTERNAL') return 'Internal';
  return trimmed;
}

export async function insertFooterMenuItemApi(
  payload: InsertFooterMenuItemPayload
): Promise<MutationResponse> {
  const navType = normalizeNavigationType(payload.navigation_type);
  const isRoute = navType.toUpperCase() === 'ROUTE';
  const isExternal = navType.toUpperCase() === 'EXTERNAL';

  return apiRequest<MutationResponse>('/footerMenuItemInsert', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      section_id: Number(payload.section_id) || 0,
      item_text: String(payload.item_text ?? '').trim(),
      navigation_type: navType,
      link_route: isRoute ? String(payload.link_route ?? '').trim() : '',
      route_param_key: isRoute ? String(payload.route_param_key ?? '').trim() : '',
      route_param_value: isRoute ? String(payload.route_param_value ?? '').trim() : '',
      external_url: isExternal ? String(payload.external_url ?? '').trim() : '',
      display_order: Number(payload.display_order) || 1,
      highlight_flag: Boolean(payload.highlight_flag),
      status: String(payload.status ?? '').trim() || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      created_by: String(payload.created_by ?? '').trim(),
    }),
  });
}

export async function updateFooterMenuItemApi(
  payload: UpdateFooterMenuItemPayload
): Promise<MutationResponse> {
  const navType = normalizeNavigationType(payload.navigation_type);
  const isRoute = navType.toUpperCase() === 'ROUTE';
  const isExternal = navType.toUpperCase() === 'EXTERNAL';

  return apiRequest<MutationResponse>('/footerMenuItemUpdate', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      menu_item_id: Number(payload.menu_item_id) || 0,
      section_id: Number(payload.section_id) || 0,
      item_text: String(payload.item_text ?? '').trim(),
      navigation_type: navType,
      link_route: isRoute ? String(payload.link_route ?? '').trim() : '',
      route_param_key: isRoute ? String(payload.route_param_key ?? '').trim() : '',
      route_param_value: isRoute ? String(payload.route_param_value ?? '').trim() : '',
      external_url: isExternal ? String(payload.external_url ?? '').trim() : '',
      display_order: Number(payload.display_order) || 1,
      highlight_flag: Boolean(payload.highlight_flag),
      status: String(payload.status ?? '').trim() || 'Active',
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
      modified_by: String(payload.modified_by ?? '').trim(),
    }),
  });
}

export async function deleteFooterMenuItemApi(
  payload: DeleteFooterMenuItemPayload
): Promise<MutationResponse> {
  return apiRequest<MutationResponse>('/footerMenuItemDelete', {
    method: 'POST',
    requiresAuth: false,
    body: JSON.stringify({
      menu_item_id: Number(payload.menu_item_id) || 0,
      company_code: String(payload.company_code ?? '').trim(),
      location_code: String(payload.location_code ?? '').trim(),
    }),
  });
}

export interface SearchFooterMenuItemPayload {
  item_text?: string;
  section_id?: number;
  status?: string;
  company_code: string;
  location_code: string;
}

interface FooterMenuItemRow {
  menu_item_id?: number | string;
  section_id?: number | string;
  section_title?: string;
  item_text?: string;
  navigation_type?: string;
  link_route?: string;
  route_param_key?: string;
  route_param_value?: string;
  external_url?: string;
  display_order?: number | string;
  highlight_flag?: boolean | number | string;
  status?: string;
  company_code?: string;
  location_code?: string;
}

type SearchFooterMenuItemResponse =
  | FooterMenuItemRow[]
  | {
      success?: boolean;
      message?: string;
      data?: FooterMenuItemRow[];
      recordset?: FooterMenuItemRow[];
    };

function parseHighlightFlag(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw === 1;
  const str = String(raw ?? '').trim().toLowerCase();
  return str === '1' || str === 'true' || str === 'yes';
}

export function mapFooterMenuItemRow(row: FooterMenuItemRow): FooterMenuItem {
  const navType = normalizeNavigationType(row.navigation_type) as FooterNavigationType;
  const rawStatus = String(row.status ?? 'Active').trim();
  const statusValue: FooterStatus =
    rawStatus.toLowerCase() === 'close' ? 'Close' : 'Active';

  return {
    menu_item_id: Number(row.menu_item_id) || 0,
    section_id: Number(row.section_id) || 0,
    section_title: String(row.section_title ?? '').trim(),
    item_text: String(row.item_text ?? '').trim(),
    navigation_type: navType,
    link_route: String(row.link_route ?? '').trim(),
    route_param_key: String(row.route_param_key ?? '').trim(),
    route_param_value: String(row.route_param_value ?? '').trim(),
    external_url: String(row.external_url ?? '').trim(),
    display_order: Number(row.display_order) || 1,
    highlight_flag: parseHighlightFlag(row.highlight_flag),
    status: statusValue,
    company_code: String(row.company_code ?? '').trim(),
    location_code: String(row.location_code ?? '').trim(),
  };
}

export async function searchFooterMenuItemsApi(
  payload: SearchFooterMenuItemPayload
): Promise<FooterMenuItem[]> {
  try {
    const res = await apiRequest<SearchFooterMenuItemResponse>(
      '/searchFooterMenuItem',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify({
          item_text: String(payload.item_text ?? '').trim(),
          section_id: Number(payload.section_id) || 0,
          status: String(payload.status ?? '').trim(),
          company_code: String(payload.company_code ?? '').trim(),
          location_code: String(payload.location_code ?? '').trim(),
        }),
      }
    );

    const rows: FooterMenuItemRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows.filter(Boolean).map(mapFooterMenuItemRow);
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
    console.error('Error in searchFooterMenuItemsApi:', apiErr?.message || err);
    return [];
  }
}

export async function fetchActiveFooterMenuItemsApi(params: {
  company_code: string;
  location_code: string;
}): Promise<FooterMenuItem[]> {
  try {
    const res = await apiRequest<SearchFooterMenuItemResponse>(
      '/footerMenuItem',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify({
          company_code: String(params.company_code ?? '').trim(),
          location_code: String(params.location_code ?? '').trim(),
        }),
      }
    );

    const rows: FooterMenuItemRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter(Boolean)
      .map(mapFooterMenuItemRow)
      .filter((item) => item.status === 'Active')
      .sort((a, b) => a.section_id - b.section_id || a.display_order - b.display_order);
  } catch (err) {
    const apiErr = err as { status?: number; message?: string };
    if (
      apiErr?.status === 404 ||
      String(apiErr?.message || '').toLowerCase().includes('not found')
    ) {
      return [];
    }
    console.error('Error in fetchActiveFooterMenuItemsApi:', apiErr?.message || err);
    return [];
  }
}

export interface FooterTrustPillarItem {
  trust_pillar_id: number;
  icon_name: string;
  pillar_title: string;
  pillar_description: string;
  display_order: number;
  status: FooterStatus;
  company_code?: string;
  location_code?: string;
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

type FooterTrustPillarResponse =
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
  const statusValue: FooterStatus =
    rawStatus.toLowerCase() === 'close' || rawStatus.toLowerCase() === 'inactive'
      ? 'Close'
      : 'Active';

  return {
    trust_pillar_id: Number(row.trust_pillar_id) || 0,
    icon_name: String(row.icon_name ?? 'ShieldCheck').trim(),
    pillar_title: String(row.pillar_title ?? '').trim(),
    pillar_description: String(row.pillar_description ?? '').trim(),
    display_order: Number(row.display_order) || 1,
    status: statusValue,
    company_code: String(row.company_code ?? '').trim(),
    location_code: String(row.location_code ?? '').trim(),
  };
}

export async function fetchActiveFooterTrustPillarsApi(params: {
  company_code: string;
  location_code: string;
}): Promise<FooterTrustPillarItem[]> {
  try {
    const res = await apiRequest<FooterTrustPillarResponse>(
      '/footerTrustPillar',
      {
        method: 'POST',
        requiresAuth: false,
        body: JSON.stringify({
          company_code: String(params.company_code ?? '').trim(),
          location_code: String(params.location_code ?? '').trim(),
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

    return rows
      .filter(Boolean)
      .map(mapFooterTrustPillarRow)
      .filter((item) => item.status === 'Active')
      .sort((a, b) => a.display_order - b.display_order);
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
    console.error('Error in fetchActiveFooterTrustPillarsApi:', apiErr?.message || err);
    return [];
  }
}