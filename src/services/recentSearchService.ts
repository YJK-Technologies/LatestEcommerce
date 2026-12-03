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