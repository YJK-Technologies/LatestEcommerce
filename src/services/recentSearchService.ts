import { apiRequest } from "./apiClient";

export interface RecentSearchItem {
  search_id: number;
  user_id: string;
  search_query: string;
  search_category?: string;
  company_code?: string;
  location_code?: string;
  created_by?: string;
  created_date?: string;
}

interface RecentSearchListResponse {
  success: boolean;
  data: RecentSearchItem[];
}

export async function fetchUserRecentSearches(params: {
  user_id: string;
  company_code: string;
  location_code: string;
}): Promise<RecentSearchItem[]> {
  const res = await apiRequest<RecentSearchListResponse>("/getUserRecentSearches", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(params),
  });
  return res?.data || [];
}

export async function insertUserRecentSearch(params: {
  user_id: string;
  search_query: string;
  search_category?: string;
  company_code: string;
  location_code: string;
  created_by: string;
}): Promise<void> {
  await apiRequest("/user_recent_searchesInsert", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(params),
  });
}

export async function deleteUserRecentSearch(params: {
  search_id: number;
  company_code: string;
  location_code: string;
}): Promise<void> {
  await apiRequest("/user_recent_searchesDelete", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(params),
  });
}

export interface TrendingSearchItem {
  search_query: string;
  search_count?: number;
}

export async function fetchTrendingSearchesApi(params: {
  company_code: string;
  location_code: string;
}): Promise<TrendingSearchItem[]> {
  try {
    const res = await apiRequest<
      | Array<Record<string, unknown>>
      | { success?: boolean; data?: Array<Record<string, unknown>> }
    >('/getUserTrendingSearches', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    return rows
      .map((row) => ({
        search_query: String(
          row.search_query ?? row.query ?? row.search_term ?? ''
        ).trim(),
        search_count: Number(row.search_count ?? row.total_searches ?? 0) || 0,
      }))
      .filter((item) => item.search_query.length > 0);
  } catch (err) {
    console.error('Error fetching trending searches:', err);
    return [];
  }
}