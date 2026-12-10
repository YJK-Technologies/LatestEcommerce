import { apiRequest } from './apiClient';

export interface ProductReviewItem {
  review_id: string;
  product_id: string;
  user_id: string;
  reviewer_name: string;
  reviewer_avatar: string;
  rating_score: number;
  review_date_display: string;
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