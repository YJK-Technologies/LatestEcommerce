import { apiRequest } from './apiClient';

export interface ProductReviewItem {
  review_id: string;
  product_id: string;
  product_title?: string;
  user_id: string;
  reviewer_name: string;
  reviewer_avatar: string;
  rating_score: number;
  review_date_display: string;
  review_date_iso?: string;
  review_title: string;
  review_comment: string;
  verified_purchase: boolean;
  helpful_count: number;
  moderation_status: string;
  admin_reply: string;
  created_date?: string;
}

export interface ReviewEligibility {
  has_ordered: boolean;
  has_reviewed: boolean;
  can_review: boolean;
}

export interface InsertProductReviewPayload {
  product_id: string;
  user_id: string;
  reviewer_name: string;
  reviewer_avatar: string;
  rating_score: number;
  review_date_display: string;
  review_title: string;
  review_comment: string;
  verified_purchase: number;
  helpful_count: number;
  moderation_status: string;
  admin_reply: string;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date: string;
}

export async function fetchProductReviewsByProductApi(params: {
  product_id: string;
  user_id?: string;
  company_code: string;
  location_code: string;
}): Promise<{ reviews: ProductReviewItem[]; eligibility: ReviewEligibility }> {
  try {
    const res = await apiRequest<{
      success?: boolean;
      reviews?: Record<string, unknown>[];
      eligibility?: Record<string, unknown>;
    }>('/product_reviewsGetByProduct', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        product_id: params.product_id,
        user_id: params.user_id || '',
        company_code: params.company_code,
        location_code: params.location_code,
      }),
    });

    const rawReviews = Array.isArray(res?.reviews) ? res.reviews : [];
    const reviews: ProductReviewItem[] = rawReviews.map((r) => ({
      review_id: String(r.review_id || '').trim(),
      product_id: String(r.product_id || '').trim(),
      user_id: String(r.user_id || '').trim(),
      reviewer_name: String(r.reviewer_name || 'Customer').trim(),
      reviewer_avatar: String(r.reviewer_avatar || '').trim(),
      rating_score: Number(r.rating_score) || 5,
      review_date_display: r.review_date_display
        ? new Date(String(r.review_date_display)).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : '',
      review_title: String(r.review_title || '').trim(),
      review_comment: String(r.review_comment || '').trim(),
      verified_purchase:
        r.verified_purchase === true || Number(r.verified_purchase) === 1,
      helpful_count: Number(r.helpful_count) || 0,
      moderation_status: String(r.moderation_status || 'Approved').trim(),
      admin_reply: String(r.admin_reply || '').trim(),
      created_date: r.created_date ? String(r.created_date) : '',
    }));

    const elig = res?.eligibility || {};
    const eligibility: ReviewEligibility = {
      has_ordered: elig.has_ordered === true || Number(elig.has_ordered) === 1,
      has_reviewed: elig.has_reviewed === true || Number(elig.has_reviewed) === 1,
      can_review: elig.can_review === true || Number(elig.can_review) === 1,
    };

    return { reviews, eligibility };
  } catch (err) {
    console.error('Error fetching product reviews:', err);
    return {
      reviews: [],
      eligibility: { has_ordered: false, has_reviewed: false, can_review: false },
    };
  }
}

export async function insertProductReviewApi(
  payload: InsertProductReviewPayload
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>(
      '/product_reviewsInsert',
      {
        method: 'POST',
        requiresAuth: true,
        body: JSON.stringify(payload),
      }
    );
    return {
      success: res?.success !== false,
      message: res?.message || 'Review submitted successfully',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Unable to submit review',
    };
  }
}

export interface UpdateProductReviewPayload {
  review_id: string;
  product_id: string;
  user_id: string;
  reviewer_name: string;
  reviewer_avatar: string;
  rating_score: number;
  review_date_display: string;
  review_title: string;
  review_comment: string;
  verified_purchase: number;
  helpful_count: number;
  moderation_status: 'Approved' | 'Pending' | 'Hidden';
  admin_reply: string;
  company_code: string;
  location_code: string;
  modified_by: string;
  modified_date: string;
}

export async function fetchAllProductReviewsApi(params: {
  company_code: string;
  location_code: string;
}): Promise<ProductReviewItem[]> {
  try {
    const res = await apiRequest<
      Record<string, unknown>[] | { success?: boolean; data?: Record<string, unknown>[] }
    >('/product_reviewsGetAll', {
      method: 'POST',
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

    return rows.map((r) => ({
      review_id: String(r.review_id || '').trim(),
      product_id: String(r.product_id || '').trim(),
      product_title: String(r.product_title || r.product_id || '').trim(),
      user_id: String(r.user_id || '').trim(),
      reviewer_name: String(r.reviewer_name || 'Customer').trim(),
      reviewer_avatar: String(r.reviewer_avatar || '').trim(),
      rating_score: Number(r.rating_score) || 5,
      review_date_iso: r.review_date_display
        ? String(r.review_date_display)
        : new Date().toISOString(),
      review_date_display: r.review_date_display
        ? new Date(String(r.review_date_display)).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : '',
      review_title: String(r.review_title || '').trim(),
      review_comment: String(r.review_comment || '').trim(),
      verified_purchase:
        r.verified_purchase === true || Number(r.verified_purchase) === 1,
      helpful_count: Number(r.helpful_count) || 0,
      moderation_status: String(r.moderation_status || 'Approved').trim(),
      admin_reply: String(r.admin_reply || '').trim(),
      created_date: r.created_date ? String(r.created_date) : '',
    }));
  } catch (err) {
    console.error('Error fetching all product reviews:', err);
    return [];
  }
}

export async function updateProductReviewApi(
  payload: UpdateProductReviewPayload
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>(
      '/product_reviewsUpdate',
      {
        method: 'POST',
        requiresAuth: true,
        body: JSON.stringify(payload),
      }
    );
    return {
      success: res?.success !== false,
      message: res?.message || 'Review updated successfully',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Unable to update review',
    };
  }
}

export async function deleteProductReviewApi(params: {
  review_id: string;
  product_id: string;
  user_id: string;
  company_code: string;
  location_code: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>(
      '/product_reviewsDelete',
      {
        method: 'POST',
        requiresAuth: true,
        body: JSON.stringify(params),
      }
    );
    return {
      success: res?.success !== false,
      message: res?.message || 'Review deleted successfully',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Unable to delete review',
    };
  }
}

export interface RatingBreakdownItem {
  stars: number;
  count: number;
  pct: number;
}

export interface RatingSummary {
  total_reviews: number;
  average_rating: number;
  breakdown: RatingBreakdownItem[];
}

export const EMPTY_RATING_SUMMARY: RatingSummary = {
  total_reviews: 0,
  average_rating: 0,
  breakdown: [
    { stars: 5, count: 0, pct: 0 },
    { stars: 4, count: 0, pct: 0 },
    { stars: 3, count: 0, pct: 0 },
    { stars: 2, count: 0, pct: 0 },
    { stars: 1, count: 0, pct: 0 },
  ],
};

export async function fetchProductRatingSummaryApi(params: {
  product_id: string;
  company_code: string;
  location_code: string;
}): Promise<RatingSummary> {
  try {
    const res = await apiRequest<{
      success?: boolean;
      data?: Record<string, unknown> | null;
    }>('/product_reviewsRatingSummary', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        product_id: params.product_id,
        company_code: params.company_code,
        location_code: params.location_code,
      }),
    });

    const raw = res?.data;
    if (!raw) return EMPTY_RATING_SUMMARY;

    return {
      total_reviews: Number(raw.total_reviews) || 0,
      average_rating: Number(raw.average_rating) || 0,
      breakdown: [5, 4, 3, 2, 1].map((stars) => ({
        stars,
        count: Number(raw[`star_${stars}_count`]) || 0,
        pct: Number(raw[`star_${stars}_pct`]) || 0,
      })),
    };
  } catch (err) {
    console.error('Error fetching product rating summary:', err);
    return EMPTY_RATING_SUMMARY;
  }
}

export interface ProductRatingMapItem {
  average_rating: number;
  total_reviews: number;
}

export async function fetchProductRatingsSummaryAllApi(params: {
  min_rating?: number;
  company_code: string;
  location_code: string;
}): Promise<Record<string, ProductRatingMapItem>> {
  try {
    const res = await apiRequest<
      | Array<Record<string, unknown>>
      | { success?: boolean; data?: Array<Record<string, unknown>> }
    >('/product_reviewsRatingFilter', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        min_rating: Number(params.min_rating) || 0,
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    const ratingMap: Record<string, ProductRatingMapItem> = {};

    for (const row of rows) {
      const productId = String(row.product_id ?? '').trim().toLowerCase();
      if (!productId) continue;
      ratingMap[productId] = {
        average_rating: Number(row.average_rating) || 0,
        total_reviews: Number(row.total_reviews) || 0,
      };
    }

    return ratingMap;
  } catch (err) {
    console.error('Error fetching product ratings filter:', err);
    return {};
  }
}