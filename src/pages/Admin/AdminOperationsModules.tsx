// AdminOperationsModules.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useShop } from '../../context/ShopContext';
import { ReturnRequest } from '../../types';
import { Star, CheckCircle2, EyeOff, Trash2, MessageSquare, RotateCcw, RefreshCw, Loader2, Search, CreditCard, Truck, MapPin, Download, BarChart3, Save, Sliders, Plus, Pencil, X, Bell, ExternalLink, Tag, Edit2, Megaphone, Calendar, Eye, HelpCircle, Upload, QrCode, ChevronLeft, ChevronRight } from 'lucide-react';
import { getStoreSettingsApi, insertStoreSettingsApi, getUserCompanyMappingsApi, UserCompanyMappingRow, } from '../../services/storeSettingsService';
import { INSERT_CONFIG, updateInsertConfig } from '../../config/insertConfig';
import { NotificationMasterItem, fetchAllNotificationMastersApi, insertNotificationMasterApi, updateNotificationMasterApi, deleteNotificationMasterApi, } from '../../services/notificationMasterService';
import { ServiceablePincodeItem, fetchAllServiceablePincodesApi, insertServiceablePincodeApi, updateServiceablePincodeApi, deleteServiceablePincodeApi, } from '../../services/serviceablePincodeService';
import {AnnouncementBarItem,insertAnnouncementBarApi,updateAnnouncementBarApi,deleteAnnouncementBarApi,searchAnnouncementBarsApi} from '../../services/announcementBarService';
import {FooterMenuSectionItem,insertFooterMenuSectionApi,updateFooterMenuSectionApi,deleteFooterMenuSectionApi,searchFooterMenuSectionsApi,FooterMenuItem,insertFooterMenuItemApi,
  updateFooterMenuItemApi,deleteFooterMenuItemApi,searchFooterMenuItemsApi} from '../../services/footerMenuService';
import {FooterTrustPillarItem,insertFooterTrustPillarApi,updateFooterTrustPillarApi,deleteFooterTrustPillarApi,searchFooterTrustPillarsApi} from '../../services/footerTrustPillarService';
import {
  fetchAnnouncementTypeMaster,
  fetchNavigationTypeMaster,
  fetchLinkRouteMaster,
  fetchStatusMaster,
  AttributeOption,
  fetchIconNameMaster,
  fetchNotificationTypeMaster,
  fetchNotificationCodesByType,
  fetchPaymentStatusMaster,
  fetchReturnTypeMaster,
} from '../../services/attributeMasterService';
import {fetchFooterMenuSectionDropdownApi,FooterSectionOption,} from '../../services/footerMenuService';
import {fetchValidCouponDropdownApi,ValidCouponOption,} from '../../services/couponService';
import {
  ReturnRequestRecord,
  searchReturnRequestsApi,
  updateReturnRequestApi,
  deleteReturnRequestApi,
  getReturnRequestType,
  stripReturnTypePrefix,
} from '../../services/returnRequestService';
import {ProductReviewItem,fetchAllProductReviewsApi,updateProductReviewApi,deleteProductReviewApi,} from '../../services/productReviewService';
import {
  fetchReturnStatusMaster,
  ReturnStatusOption,
  fetchFaqCategoryMaster,
  fetchStateMaster,
} from '../../services/attributeMasterService';
import {
  PaymentTransactionRecord,
  searchPaymentTransactionsApi,
  updatePaymentTransactionApi,
  deletePaymentTransactionApi,
} from '../../services/paymentTransactionService';
import {
  FaqItem,
  searchFaqsApi,
  insertFaqApi,
  updateFaqApi,
  deleteFaqApi,
} from '../../services/faqService';
import { resolveImageLocation } from '../../services/imageLocationService';

const PRODUCTS_PER_PAGE = 10;

export const AdminReviewsModule: React.FC = () => {
  const { storeSettings, authUser, showToast } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string }).userCompanyCode ||
    (storeSettings as { companyCode?: string }).companyCode ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string }).userLocationCode ||
    (storeSettings as { locationCode?: string }).locationCode ||
    INSERT_CONFIG.location_code;

  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Approved' | 'Pending' | 'Hidden'>('All');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadReviews = useCallback(async () => {
    if (!companyCode || !locationCode) return;
    setLoading(true);
    try {
      const list = await fetchAllProductReviewsApi({
        company_code: companyCode,
        location_code: locationCode,
      });
      setReviews(list);
    } finally {
      setLoading(false);
    }
  }, [companyCode, locationCode]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleModerate = async (
    rev: ProductReviewItem,
    nextStatus: 'Approved' | 'Pending' | 'Hidden',
    nextReply?: string
  ) => {
    setBusyId(rev.review_id);
    try {
      const res = await updateProductReviewApi({
        review_id: rev.review_id,
        product_id: rev.product_id,
        user_id: rev.user_id,
        reviewer_name: rev.reviewer_name,
        reviewer_avatar: rev.reviewer_avatar || '',
        rating_score: rev.rating_score,
        review_date_display: rev.review_date_iso || new Date().toISOString(),
        review_title: rev.review_title,
        review_comment: rev.review_comment,
        verified_purchase: rev.verified_purchase ? 1 : 0,
        helpful_count: rev.helpful_count,
        moderation_status: nextStatus,
        admin_reply: nextReply !== undefined ? nextReply : rev.admin_reply || '',
        company_code: companyCode,
        location_code: locationCode,
        modified_by: authUser?.id || 'ADMIN',
        modified_date: new Date().toISOString(),
      });

      if (!res.success) {
        showToast('Update Failed', res.message, 'error');
        return;
      }

      showToast(
        nextReply !== undefined ? 'Reply Posted' : 'Review Updated',
        nextReply !== undefined
          ? 'Official reply saved and visible to customers'
          : `Review marked as ${nextStatus}`,
        'success'
      );
      await loadReviews();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (rev: ProductReviewItem) => {
    if (!window.confirm(`Delete review by ${rev.reviewer_name}?`)) return;
    setBusyId(rev.review_id);
    try {
      const res = await deleteProductReviewApi({
        review_id: rev.review_id,
        product_id: rev.product_id,
        user_id: rev.user_id,
        company_code: companyCode,
        location_code: locationCode,
      });

      if (!res.success) {
        showToast('Delete Failed', res.message, 'error');
        return;
      }

      showToast('Review Deleted', 'Review removed permanently', 'info');
      await loadReviews();
    } finally {
      setBusyId(null);
    }
  };

  const visible = reviews.filter((r) =>
    statusFilter === 'All' ? true : (r.moderation_status || 'Approved') === statusFilter
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-pink-900 rounded-2xl border border-pink-200 dark:border-pink-800 p-4 flex flex-wrap items-center justify-between gap-3">
        {/* <div className="flex items-center gap-2">
          {(['All', 'Approved', 'Pending', 'Hidden'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                statusFilter === tab
                  ? 'bg-pink-600 text-white'
                  : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div> */}

        <div className="flex items-center justify-between gap-3 w-full">
          <span className="text-xs text-slate-500 font-medium">
            {reviews.length} total customer reviews
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={loadReviews}
            title="Refresh Reviews"
            aria-label="Refresh Reviews"
            className="p-2 rounded-xl border border-pink-200 dark:border-pink-700 text-slate-600 dark:text-pink-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-800 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && reviews.length === 0 ? (
        <div className="bg-white dark:bg-pink-900 rounded-2xl border border-pink-200 dark:border-pink-800 p-10 text-center text-xs text-slate-500">
          Loading customer reviews...
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white dark:bg-pink-900 rounded-2xl border border-pink-200 dark:border-pink-800 p-10 text-center text-xs text-slate-500">
          No reviews found in this category.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((rev) => {
            const st = rev.moderation_status || 'Approved';
            const isBusy = busyId === rev.review_id;

            return (
              <div
                key={rev.review_id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {rev.reviewer_name}
                      </span>
                      <span className="text-[11px] text-amber-500 font-bold flex items-center gap-0.5">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {rev.rating_score}.0
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          st === 'Approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : st === 'Pending'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-pink-100 text-slate-600'
                        }`}
                      >
                        {st}
                      </span>
                    </div>
                    <p className="text-[11px] text-pink-600 font-semibold mt-0.5">
                      {rev.product_title || rev.product_id} ({rev.product_id}) · {rev.review_date_display}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    {st !== 'Approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleModerate(rev, 'Approved')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                    )}

                    {st !== 'Hidden' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleModerate(rev, 'Hidden')}
                        className="px-2.5 py-1 rounded-lg bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-pink-100 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(rev)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50"
                      title="Delete Review"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {rev.review_title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {rev.review_comment}
                  </p>
                </div>

                {rev.admin_reply && (
                  <div className="p-3 rounded-xl bg-pink-50/70 dark:bg-pink-950/30 border border-pink-100 dark:border-pink-900/50 text-xs">
                    <span className="font-bold text-pink-700 dark:text-pink-300">
                      Official Store Reply:
                    </span>{' '}
                    <span className="text-slate-700 dark:text-slate-300">{rev.admin_reply}</span>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    disabled={isBusy}
                    value={replyDrafts[rev.review_id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [rev.review_id]: e.target.value }))
                    }
                    placeholder="Write an official store response..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs outline-none"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      const text = replyDrafts[rev.review_id]?.trim();
                      if (!text) return;
                      await handleModerate(
                        rev,
                        st === 'Hidden' ? 'Hidden' : 'Approved',
                        text
                      );
                      setReplyDrafts((prev) => ({ ...prev, [rev.review_id]: '' }));
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Post Reply</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const AdminReturnsModule: React.FC = () => {
  const {
    storeSettings,
    authUser,
    formatPrice,
    showToast,
    refreshOrders,
    refreshNotifications,
  } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string; company_code?: string })
      .userCompanyCode ||
    (storeSettings as { companyCode?: string; company_code?: string }).companyCode ||
    (storeSettings as { company_code?: string }).company_code ||
    'YJKT';

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string; location_code?: string })
      .userLocationCode ||
    (storeSettings as { locationCode?: string; location_code?: string }).locationCode ||
    (storeSettings as { location_code?: string }).location_code ||
    'PON001';

  const [requests, setRequests] = useState<ReturnRequestRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [page, setPage] = useState<number>(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<ReturnRequestRecord | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<ReturnRequestRecord | null>(null);
  const [returnStatusOptions, setReturnStatusOptions] = useState<ReturnStatusOption[]>([]);
  const [returnTypeOptions, setReturnTypeOptions] = useState<AttributeOption[]>([]);
  const [returnTypesLoading, setReturnTypesLoading] = useState<boolean>(false);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, typeFilter, statusFilter]);

  // Fetch return status & return type options when Admin opens Returns & Refunds
  useEffect(() => {
    if (!companyCode) return;

    let isMounted = true;
    setReturnTypesLoading(true);

    Promise.all([
      fetchReturnStatusMaster(companyCode),
      fetchReturnTypeMaster(companyCode),
    ])
      .then(([statusList, typeList]) => {
        if (!isMounted) return;
        setReturnStatusOptions(statusList);
        setReturnTypeOptions(typeList);
      })
      .catch((err) => {
        console.error('Failed to load return status/type masters:', err);
      })
      .finally(() => {
        if (isMounted) setReturnTypesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  // Live backend search for return_id, order_id, customer, product, reason & status
  const runReturnSearch = useCallback(
    async (searchText: string, statusVal: string, reqType: string) => {
      if (!companyCode || !locationCode) return;
      setLoading(true);
      try {
        const list = await searchReturnRequestsApi({
          search_text: searchText.trim(),
          return_status: statusVal === 'All' ? '' : statusVal,
          request_type: reqType === 'All' ? '' : reqType,
          company_code: companyCode,
          location_code: locationCode,
        });
        setRequests(list);
      } catch (err) {
        console.error('Failed to search return requests:', err);
        showToast('Load Failed', 'Could not fetch return requests', 'error');
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, showToast]
  );

  // Trigger on mount (when Admin opens Returns & Refunds), live typing, or dropdown change
  useEffect(() => {
    const delay = searchTerm.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      runReturnSearch(searchTerm, statusFilter, typeFilter);
    }, delay);

    return () => clearTimeout(timer);
  }, [searchTerm, statusFilter, typeFilter, runReturnSearch]);

  const handleStatusUpdate = async (item: ReturnRequestRecord, nextStatus: string) => {
    if (!nextStatus || item.return_status === nextStatus || updatingId === item.return_id) return;

    setUpdatingId(item.return_id);
    try {
      const res = await updateReturnRequestApi({
        return_id: item.return_id,
        order_id: item.order_id,
        order_number: item.order_number || item.order_id,
        customer_name: item.customer_name,
        product_id: item.product_id,
        product_title: item.product_title,
        return_reason: item.return_reason,
        refund_amount: item.refund_amount,
        requested_date: item.requested_date_iso || new Date().toISOString(),
        return_status: nextStatus,
        company_code: companyCode,
        location_code: locationCode,
        modified_by: authUser?.id || 'ADMIN',
        modified_date: new Date().toISOString(),
      });

      if (!res.success) {
        showToast('Update Failed', res.message || 'Could not update return status', 'error');
        return;
      }

      showToast(
        'Return Updated',
        `${item.return_id} marked as "${nextStatus}"`,
        'success'
      );
      await Promise.all([
        runReturnSearch(searchTerm, statusFilter, typeFilter),
        refreshOrders(),
        refreshNotifications(),
      ]);
    } catch (err) {
      console.error('Error updating return status:', err);
      showToast(
        'Update Error',
        (err as Error).message || 'Failed to update return request',
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (item: ReturnRequestRecord) => {
    if (deletingId === item.return_id) return;

    setDeletingId(item.return_id);
    try {
      const res = await deleteReturnRequestApi({
        return_id: item.return_id,
        order_id: item.order_id,
        product_id: item.product_id,
        company_code: companyCode,
        location_code: locationCode,
      });

      if (!res.success) {
        showToast('Delete Failed', res.message || 'Could not delete return request', 'error');
        return;
      }

      if (selectedRequest?.return_id === item.return_id) {
        setSelectedRequest(null);
      }
      showToast('Deleted', `Return request ${item.return_id} removed`, 'info');
      await runReturnSearch(searchTerm, statusFilter, typeFilter);
    } catch (err) {
      console.error('Error deleting return request:', err);
      showToast(
        'Delete Error',
        (err as Error).message || 'Failed to delete return request',
        'error'
      );
    } finally {
      setDeletingId(null);
      setConfirmDeleteItem(null);
    }
  };

  const getReturnBadgeClass = (st: string) => {
    switch (st) {
      case 'Refunded':
      case 'Replaced':
        return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400';
      case 'Approved':
      case 'Pickup Scheduled':
      case 'Received':
        return 'bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-400';
      case 'Rejected':
        return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400';
      default:
        return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400';
    }
  };

  const getAllowedStatusOptions = (item: ReturnRequestRecord): ReturnStatusOption[] => {
    const reqType = getReturnRequestType(item.return_reason);
    return returnStatusOptions.filter((opt) => {
      const val = opt.value.trim().toLowerCase();
      if (reqType === 'Return') {
        return val !== 'replaced' && val !== 'replacement shipped';
      }
      return val !== 'refunded';
    });
  };

  const activeSelected = selectedRequest
    ? requests.find((r) => r.return_id === selectedRequest.return_id) || selectedRequest
    : null;

  const returnOnlyList = requests.filter(
    (r) => getReturnRequestType(r.return_reason) === 'Return'
  );
  const replaceOnlyList = requests.filter(
    (r) => getReturnRequestType(r.return_reason) === 'Replace'
  );
  const pendingCount = requests.filter((r) => r.return_status === 'Requested').length;
  const totalRefundValue = returnOnlyList.reduce(
    (sum, r) => sum + (Number(r.refund_amount) || 0),
    0
  );
  const totalReplacementValue = replaceOnlyList.reduce(
    (sum, r) => sum + (Number(r.refund_amount) || 0),
    0
  );

  const totalPages = Math.max(1, Math.ceil(requests.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedRequests = requests.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-5">
      {/* Quick Summary Strip */}
      {/* <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Matching Requests
          </span>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {requests.length}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">
            {returnOnlyList.length} Returns · {replaceOnlyList.length} Replacements
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 block">
            Awaiting Action
          </span>
          <div className="text-xl font-black text-amber-600 mt-1 tabular-nums">
            {pendingCount}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">
            Pending admin review
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 block">
            Cash Refund Value
          </span>
          <div className="text-xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {formatPrice(totalRefundValue)}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">
            {returnOnlyList.filter((r) => r.return_status === 'Refunded').length} refunded
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-500 block">
            Replacement Value
          </span>
          <div className="text-xl font-black text-teal-600 dark:text-teal-400 mt-1 tabular-nums">
            {formatPrice(totalReplacementValue)}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">
            {replaceOnlyList.filter((r) => r.return_status === 'Replaced').length} replaced
          </span>
        </div>
      </div> */}

      {/* Live Search & Status Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full lg:flex-1 lg:max-w-md">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search return ID, order ID, customer, product, or reason..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => runReturnSearch(searchTerm, statusFilter, typeFilter)}
            title="Refresh Return Requests"
            aria-label="Refresh Return Requests"
            className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:flex lg:items-center gap-2 w-full lg:w-auto">
          <select
            disabled={returnTypesLoading && returnTypeOptions.length === 0}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full lg:w-auto px-2.5 sm:px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <option value="All">All Types</option>
            {returnTypeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full lg:w-auto px-2.5 sm:px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <option value="All">All Statuses ({requests.length})</option>
            {returnStatusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => runReturnSearch(searchTerm, statusFilter, typeFilter)}
            title="Refresh Return Requests"
            aria-label="Refresh Return Requests"
            className="hidden lg:inline-flex p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Return Requests Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {loading && requests.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
            <span>Loading return & refund requests...</span>
          </div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 space-y-2">
            <RotateCcw className="w-8 h-8 text-slate-400 mx-auto" />
            <p>No return requests match your search or filter.</p>
            {(searchTerm || statusFilter !== 'All' || typeFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setTypeFilter('All');
                  setStatusFilter('All');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-pink-600 text-white font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Return / Order ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Product & Reason</th>
                    <th className="py-3 px-4">Amount / Type</th>
                    <th className="py-3 px-4">Requested</th>
                    <th className="py-3 px-4">Response / Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedRequests.map((req) => {
                    const reqType = getReturnRequestType(req.return_reason);
                    const cleanReason = stripReturnTypePrefix(req.return_reason);
                    const allowedStatuses = getAllowedStatusOptions(req);

                    return (
                      <tr
                        key={req.return_id}
                        className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-3 px-4 font-mono">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-pink-600 dark:text-pink-400">
                              {req.return_id}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-sans font-bold uppercase ${
                                reqType === 'Replace'
                                  ? 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              }`}
                            >
                              {reqType}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Order: {req.order_id}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {req.customer_name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {req.created_by}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                            {req.product_title}
                          </div>
                          <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                            {cleanReason}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatPrice(req.refund_amount)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {reqType === 'Replace' ? 'Item Value' : 'Cash Refund'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                          {req.requested_date || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            disabled={updatingId === req.return_id}
                            value={req.return_status}
                            onChange={(e) => handleStatusUpdate(req, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {!allowedStatuses.some((opt) => opt.value === req.return_status) && (
                              <option value={req.return_status}>{req.return_status}</option>
                            )}
                            {allowedStatuses.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(req)}
                              className="px-2.5 py-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-100 dark:hover:bg-slate-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Review</span>
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === req.return_id}
                              onClick={() => setConfirmDeleteItem(req)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                              title="Delete Request"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {requests.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, requests.length)} of {requests.length} requests
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Inspect & Respond Modal */}
      {activeSelected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600 block">
                  {getReturnRequestType(activeSelected.return_reason) === 'Replace'
                    ? 'Replacement Claim Review'
                    : 'Return & Refund Review'}
                </span>
                <h3 className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {activeSelected.return_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Order ID
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {activeSelected.order_id}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Current Status
                </span>
                <span
                  className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${getReturnBadgeClass(
                    activeSelected.return_status
                  )}`}
                >
                  {activeSelected.return_status}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Customer
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {activeSelected.customer_name}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  {getReturnRequestType(activeSelected.return_reason) === 'Replace'
                    ? 'Replacement Item Value'
                    : 'Cash Refund Amount'}
                </span>
                <span className="font-extrabold text-pink-600 dark:text-pink-400 tabular-nums">
                  {formatPrice(activeSelected.refund_amount)}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700 space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Product ({activeSelected.product_id})
              </span>
              <div className="font-bold text-slate-900 dark:text-white">
                {activeSelected.product_title}
              </div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block pt-2">
                Customer Reason
              </span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {stripReturnTypePrefix(activeSelected.return_reason)}
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Quick Admin Response
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {getAllowedStatusOptions(activeSelected)
                  .filter((opt) => opt.value.toLowerCase() !== 'requested')
                  .map((opt) => {
                    const st = opt.value;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={
                          updatingId === activeSelected.return_id ||
                          activeSelected.return_status === st
                        }
                        onClick={() => handleStatusUpdate(activeSelected, st)}
                        className={`py-2 px-3 rounded-xl font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                          st === 'Rejected'
                            ? 'border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            : st === 'Refunded' || st === 'Replaced'
                              ? 'border-emerald-200 dark:border-emerald-900/60 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              : 'border-pink-200 dark:border-pink-900/60 text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-950/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-pink-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Toast */}
      {confirmDeleteItem && (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="fixed bottom-4 sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[70] sm:w-full sm:max-w-sm bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl shadow-2xl p-4 text-xs"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Confirm Delete Request
                </h4>
                <button
                  type="button"
                  disabled={deletingId === confirmDeleteItem.return_id}
                  onClick={() => setConfirmDeleteItem(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer disabled:opacity-50"
                  aria-label="Close confirmation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Delete return request{' '}
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {confirmDeleteItem.return_id}
                </span>{' '}
                for order{' '}
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {confirmDeleteItem.order_id}
                </span>
                ?
              </p>

              <div className="flex items-center justify-end gap-2 pt-2.5">
                <button
                  type="button"
                  disabled={deletingId === confirmDeleteItem.return_id}
                  onClick={() => setConfirmDeleteItem(null)}
                  className="px-3 py-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-pink-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingId === confirmDeleteItem.return_id}
                  onClick={() => handleDelete(confirmDeleteItem)}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {deletingId === confirmDeleteItem.return_id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <span>Delete</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminPaymentsModule: React.FC = () => {
  const {
    storeSettings,
    authUser,
    formatPrice,
    showToast,
    refreshOrders,
    refreshNotifications,
  } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string; company_code?: string })
      .userCompanyCode ||
    (storeSettings as { companyCode?: string; company_code?: string }).companyCode ||
    (storeSettings as { company_code?: string }).company_code ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string; location_code?: string })
      .userLocationCode ||
    (storeSettings as { locationCode?: string; location_code?: string }).locationCode ||
    (storeSettings as { location_code?: string }).location_code ||
    INSERT_CONFIG.location_code;

  const [payments, setPayments] = useState<PaymentTransactionRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [page, setPage] = useState<number>(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<PaymentTransactionRecord | null>(null);
  const [paymentStatusOptions, setPaymentStatusOptions] = useState<AttributeOption[]>([]);
  const [paymentStatusesLoading, setPaymentStatusesLoading] = useState<boolean>(false);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter]);

  // Fetch Payment Status options from Attribute Master when Admin opens Payments
  useEffect(() => {
    if (!companyCode) return;

    let isMounted = true;
    setPaymentStatusesLoading(true);
    fetchPaymentStatusMaster(companyCode)
      .then((list) => {
        if (isMounted) setPaymentStatusOptions(list);
      })
      .catch((err) => {
        console.error('Failed to load payment status master:', err);
      })
      .finally(() => {
        if (isMounted) setPaymentStatusesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const runPaymentSearch = useCallback(
    async (searchText: string, statusVal: string) => {
      if (!companyCode || !locationCode) return;
      setLoading(true);
      try {
        const list = await searchPaymentTransactionsApi({
          search_text: searchText.trim(),
          transaction_status: statusVal === 'All' ? '' : statusVal,
          company_code: companyCode,
          location_code: locationCode,
        });
        setPayments(list);
      } catch (err) {
        console.error('Failed to search payment transactions:', err);
        showToast('Load Failed', 'Could not fetch payment transactions', 'error');
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, showToast]
  );

  useEffect(() => {
    const delay = searchTerm.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      runPaymentSearch(searchTerm, statusFilter);
    }, delay);

    return () => clearTimeout(timer);
  }, [searchTerm, statusFilter, runPaymentSearch]);

  const handleStatusUpdate = async (item: PaymentTransactionRecord, nextStatus: string) => {
    if (!nextStatus || item.transaction_status === nextStatus || updatingId === item.payment_id) {
      return;
    }

    setUpdatingId(item.payment_id);
    try {
      const res = await updatePaymentTransactionApi({
        payment_id: item.payment_id,
        transaction_ref: item.transaction_ref,
        order_id: item.order_id,
        order_number: item.order_number || item.order_id,
        currency: item.currency || 'INR',
        customer_name: item.customer_name,
        payment_method: item.payment_method || 'UPI QR',
        transaction_amount: item.transaction_amount,
        transaction_date: item.transaction_date_iso || new Date().toISOString(),
        transaction_status: nextStatus,
        company_code: companyCode,
        location_code: locationCode,
        modified_by: authUser?.id || 'ADMIN',
        modified_date: new Date().toISOString(),
      });

      if (!res.success) {
        showToast('Update Failed', res.message || 'Could not update payment status', 'error');
        return;
      }

      showToast(
        'Payment Updated',
        `${item.payment_id} marked as "${nextStatus}"`,
        'success'
      );
      await Promise.all([
        runPaymentSearch(searchTerm, statusFilter),
        refreshOrders(),
        refreshNotifications(),
      ]);
    } catch (err) {
      console.error('Error updating payment transaction:', err);
      showToast(
        'Update Error',
        (err as Error).message || 'Failed to update payment status',
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (item: PaymentTransactionRecord) => {
    if (deletingId === item.payment_id) return;
    if (!window.confirm(`Delete payment record ${item.payment_id} for order ${item.order_id}?`)) {
      return;
    }

    setDeletingId(item.payment_id);
    try {
      const res = await deletePaymentTransactionApi({
        payment_id: item.payment_id,
        order_id: item.order_id,
        company_code: companyCode,
        location_code: locationCode,
      });

      if (!res.success) {
        showToast('Delete Failed', res.message || 'Could not delete payment record', 'error');
        return;
      }

      if (selectedPayment?.payment_id === item.payment_id) {
        setSelectedPayment(null);
      }
      showToast('Deleted', `Payment record ${item.payment_id} removed`, 'info');
      await runPaymentSearch(searchTerm, statusFilter);
    } catch (err) {
      console.error('Error deleting payment transaction:', err);
      showToast(
        'Delete Error',
        (err as Error).message || 'Failed to delete payment record',
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const getStatusBadgeClass = (st: string) => {
    switch (st) {
      case 'Captured':
        return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400';
      case 'Pending':
        return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400';
      case 'Failed':
      case 'Refunded':
        return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400';
      default:
        return 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
    }
  };

  const activeSelected = selectedPayment
    ? payments.find((p) => p.payment_id === selectedPayment.payment_id) || selectedPayment
    : null;

  const pendingCount = payments.filter((p) => p.transaction_status === 'Pending').length;
  const capturedSum = payments
    .filter((p) => p.transaction_status === 'Captured')
    .reduce((acc, p) => acc + (Number(p.transaction_amount) || 0), 0);
  const totalSum = payments.reduce(
    (acc, p) => acc + (Number(p.transaction_amount) || 0),
    0
  );

  const totalPages = Math.max(1, Math.ceil(payments.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedPayments = payments.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-5">
      {/* Summary KPI Strip */}
      {/* <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Matching Transactions
          </span>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {payments.length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 block">
            Pending Verification
          </span>
          <div className="text-xl font-black text-amber-600 mt-1 tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 block">
            Verified / Captured
          </span>
          <div className="text-xl font-black text-emerald-600 mt-1 tabular-nums">
            {formatPrice(capturedSum)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-pink-500 block">
            Total Submitted Volume
          </span>
          <div className="text-xl font-black text-pink-600 dark:text-pink-400 mt-1 tabular-nums">
            {formatPrice(totalSum)}
          </div>
        </div>
      </div> */}

      {/* Live Search & Status Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative w-full md:flex-1 md:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search payment ID, transaction ID (UTR), order ID, customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs outline-none focus:border-pink-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            disabled={paymentStatusesLoading && paymentStatusOptions.length === 0}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 md:flex-initial px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <option value="All">All Statuses ({payments.length})</option>
            {paymentStatusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => runPaymentSearch(searchTerm, statusFilter)}
            title="Refresh Payments"
            aria-label="Refresh Payments"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {loading && payments.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
            <span>Loading payment transactions...</span>
          </div>
        ) : payments.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 space-y-2">
            <CreditCard className="w-8 h-8 text-slate-400 mx-auto" />
            <p>No payment transactions match your search or filter.</p>
            {(searchTerm || statusFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('All');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-pink-600 text-white font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Payment / Transaction ID</th>
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Verification Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedPayments.map((tx) => (
                    <tr
                      key={tx.payment_id}
                      className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {tx.transaction_ref}
                        </div>
                        <div className="text-[10px] text-slate-400">{tx.payment_id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-pink-600 dark:text-pink-400">
                        {tx.order_id}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {tx.customer_name}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {tx.transaction_date || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-pink-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[10px]">
                          {tx.payment_method}
                        </span>
                      </td>
                      <td className="py-3 px-4 tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatPrice(tx.transaction_amount)}
                        <span className="block text-[10px] font-normal text-slate-400">
                          {tx.currency}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={
                            updatingId === tx.payment_id ||
                            (paymentStatusesLoading && paymentStatusOptions.length === 0)
                          }
                          value={tx.transaction_status}
                          onChange={(e) => handleStatusUpdate(tx, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {!paymentStatusOptions.some((opt) => opt.value === tx.transaction_status) && (
                            <option value={tx.transaction_status}>
                              {tx.transaction_status}
                            </option>
                          )}
                          {paymentStatusOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPayment(tx)}
                            className="px-2.5 py-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-100 dark:hover:bg-slate-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === tx.payment_id}
                            onClick={() => handleDelete(tx)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                            title="Delete Payment Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {payments.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, payments.length)} of {payments.length} transactions
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Manual Payment Verification Modal */}
      {activeSelected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600 block">
                  Manual Payment Verification
                </span>
                <h3 className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {activeSelected.payment_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-pink-50/70 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-900/50">
              <span className="text-[10px] uppercase font-bold text-pink-600 dark:text-pink-400 block">
                Customer Submitted Transaction ID (UTR)
              </span>
              <div className="text-base font-mono font-black text-slate-900 dark:text-white mt-0.5 break-all">
                {activeSelected.transaction_ref}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Order ID
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {activeSelected.order_id}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Current Status
                </span>
                <span
                  className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(
                    activeSelected.transaction_status
                  )}`}
                >
                  {activeSelected.transaction_status}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Customer
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {activeSelected.customer_name}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Amount ({activeSelected.currency})
                </span>
                <span className="font-extrabold text-pink-600 dark:text-pink-400 tabular-nums">
                  {formatPrice(activeSelected.transaction_amount)}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Update Verification Status
              </span>
              <div className="grid grid-cols-2 gap-2">
                {paymentStatusOptions.map((opt) => {
                  const st = opt.value;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={
                        updatingId === activeSelected.payment_id ||
                        activeSelected.transaction_status === st
                      }
                      onClick={() => handleStatusUpdate(activeSelected, st)}
                      className={`py-2.5 px-3 rounded-xl font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                        st === 'Captured'
                          ? 'border-emerald-200 dark:border-emerald-900/60 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                          : st === 'Failed' || st === 'Refunded'
                            ? 'border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            : 'border-amber-200 dark:border-amber-900/60 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                      }`}
                    >
                      {st === 'Captured' ? 'Verify & Capture' : `Mark ${opt.label}`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-pink-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminDeliveryModule: React.FC = () => {
  const {
    deliveryCarriers,
    refreshDeliveryCarriers,
    storeSettings,
    adminAddCarrier,
    adminUpdateCarrier,
    adminDeleteCarrier,
    adminToggleCarrierStatus,
  } = useShop();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefreshCarriers = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refreshDeliveryCarriers();
    } finally {
      setIsRefreshing(false);
    }
  };

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string; company_code?: string })
      ?.userCompanyCode ||
    (storeSettings as { companyCode?: string; company_code?: string })?.companyCode ||
    (storeSettings as { company_code?: string })?.company_code ||
    INSERT_CONFIG.company_code;

  const [statusOptions, setStatusOptions] = useState<AttributeOption[]>([]);
  const [statusesLoading, setStatusesLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [serviceType, setServiceType] = useState('Express Air');
  const [avgDeliveryDays, setAvgDeliveryDays] = useState('2');
  const [activeShipments, setActiveShipments] = useState(1);
  const [onTimeRate, setOnTimeRate] = useState('98.5%');
  const [status, setStatus] = useState<string>('');

  const [pincode, setPincode] = useState('400026');
  const [pinStatus, setPinStatus] = useState<string | null>(
    'Serviceable: Express Air Next-Day & White-Glove Installation available for 400026.'
  );

  useEffect(() => {
    if (!companyCode) return;
    let isMounted = true;
    setStatusesLoading(true);

    fetchStatusMaster(companyCode)
      .then((list) => {
        if (!isMounted) return;
        setStatusOptions(list);
        if (list.length > 0) {
          setStatus((prev) => prev || list[0].value);
        }
      })
      .catch((err) => {
        console.error('Failed to load carrier status master:', err);
      })
      .finally(() => {
        if (isMounted) setStatusesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setServiceType('Express Air');
    setAvgDeliveryDays('2');
    setActiveShipments(1);
    setOnTimeRate('98.5%');
    setStatus(statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  // Always save 'Active' or 'Close' to backend (never 'Paused')
  const normalizeToDbStatus = (rawStatus: string): string => {
    const clean = String(rawStatus || '').trim().toLowerCase();
    const activeOpt =
      statusOptions.find((opt) => opt.value.toLowerCase() === 'active')?.value || 'Active';
    const closeOpt =
      statusOptions.find((opt) => opt.value.toLowerCase() === 'close')?.value || 'Close';
    return clean === 'active' ? activeOpt : closeOpt;
  };

  // Display 'Paused' on screen whenever backend status is 'Close' (or legacy 'Paused')
  const getDisplayCarrierStatus = (rawStatus: string): 'Active' | 'Paused' =>
    String(rawStatus || '').trim().toLowerCase() === 'active' ? 'Active' : 'Paused';

  const openEditModal = (car: (typeof deliveryCarriers)[number]) => {
    setEditingId(car.id);
    setName(car.name);
    setServiceType(car.serviceType);
    setAvgDeliveryDays(String(car.avgDeliveryDays || '1'));
    setActiveShipments(Number(car.activeShipments) || 1);
    setOnTimeRate(car.onTimeRate);
    // If partner is paused, dropdown selects 'Close' from STATUS attribute master
    setStatus(normalizeToDbStatus(car.status));
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (car: (typeof deliveryCarriers)[number]) => {
    if (togglingId === car.id) return;
    const isCurrentlyActive = String(car.status || '').trim().toLowerCase() === 'active';
    const nextDbStatus = normalizeToDbStatus(isCurrentlyActive ? 'Close' : 'Active');

    setTogglingId(car.id);
    try {
      await adminUpdateCarrier({
        id: car.id,
        name: car.name,
        serviceType: car.serviceType,
        avgDeliveryDays: String(car.avgDeliveryDays || '1'),
        activeShipments: Number(car.activeShipments) || 1,
        onTimeRate: car.onTimeRate,
        status: nextDbStatus as (typeof deliveryCarriers)[number]['status'],
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !serviceType.trim() || !status.trim() || isSaving) return;

    const resolvedStatus = normalizeToDbStatus(
      status
    ) as (typeof deliveryCarriers)[number]['status'];

    setIsSaving(true);
    try {
      if (editingId) {
        await adminUpdateCarrier({
          id: editingId,
          name: name.trim(),
          serviceType: serviceType.trim(),
          avgDeliveryDays: String(avgDeliveryDays),
          activeShipments: Number(activeShipments) || 1,
          onTimeRate: onTimeRate.trim(),
          status: resolvedStatus,
        });
      } else {
        await adminAddCarrier({
          name: name.trim(),
          serviceType: serviceType.trim(),
          avgDeliveryDays: String(avgDeliveryDays),
          activeShipments: Number(activeShipments) || 1,
          onTimeRate: onTimeRate.trim(),
          status: resolvedStatus,
        });
      }
      setIsModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const checkPincode = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(pincode.trim())) {
      setPinStatus(
        `Serviceable: Express Air Next-Day & White-Glove Installation active for PIN ${pincode}.`
      );
    } else {
      setPinStatus('Enter a valid 6-digit Indian postal pincode to verify coverage.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
        <div className="text-xs text-slate-500">
          Manage authorized logistics carriers, transit SLAs, and active shipment partners.
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Delivery Partner</span>
          </button>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={handleRefreshCarriers}
            title="Refresh Delivery Partners"
            aria-label="Refresh Delivery Partners"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Carrier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {deliveryCarriers.map((car) => (
          <div
            key={car.id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-pink-600" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{car.name}</h4>
                  <span className="font-mono text-[10px] text-slate-400">{car.id}</span>
                </div>
                <p className="text-xs text-slate-500">{car.serviceType}</p>
                <div className="flex items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300 pt-2 tabular-nums">
                  <span>Avg Transit: {car.avgDeliveryDays} days</span>
                  <span>Active: {car.activeShipments}</span>
                  <span className="text-emerald-600 font-bold">SLA: {car.onTimeRate}</span>
                </div>
              </div>
              <button
                type="button"
                disabled={togglingId === car.id}
                onClick={() => handleToggleStatus(car)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 ${
                  getDisplayCarrierStatus(car.status) === 'Active'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-pink-100 text-slate-600'
                }`}
              >
                {togglingId === car.id
                  ? 'Updating...'
                  : getDisplayCarrierStatus(car.status)}
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-pink-100 dark:border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => openEditModal(car)}
                className="font-semibold text-slate-600 dark:text-slate-300 hover:text-pink-600 flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => adminDeleteCarrier(car.id)}
                className="font-semibold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Pincode Serviceability Checker */}
      {/* <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-pink-600" />
          Pincode Logistics Serviceability Lookup
        </h4>
        <form onSubmit={checkPincode} className="flex gap-2 max-w-md">
          <input
            type="text"
            maxLength={6}
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            placeholder="Enter 6-digit PIN"
            className="flex-1 px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-mono"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-pink-600 text-white text-xs font-bold cursor-pointer"
          >
            Check Hub
          </button>
        </form>
        {pinStatus && <p className="text-xs text-emerald-600 font-medium">{pinStatus}</p>}
      </div> */}

      {/* Add / Edit Delivery Partner Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-4 h-4 text-pink-600" />
                {editingId ? `Edit Partner: ${editingId}` : 'Add Delivery Partner'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Carrier ID</label>
                <input
                  type="text"
                  disabled
                  readOnly
                  value={editingId || ''}
                  placeholder="Auto-generated"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono uppercase disabled:opacity-60 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Carrier Name *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Blue Dart Express"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Service Type *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  placeholder="e.g. Express Air, Surface Cargo"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Avg Delivery Days *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min={0.5}
                    disabled={isSaving}
                    value={avgDeliveryDays}
                    onChange={(e) => setAvgDeliveryDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Active Shipments *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    disabled={isSaving}
                    value={activeShipments}
                    onChange={(e) => setActiveShipments(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">On-Time Rate (SLA) *</label>
                  <input
                    type="text"
                    required
                    disabled={isSaving}
                    value={onTimeRate}
                    onChange={(e) => setOnTimeRate(e.target.value)}
                    placeholder="e.g. 98.5%"
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Status *</label>
                  <select
                    required
                    disabled={isSaving || (statusesLoading && statusOptions.length === 0)}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {statusesLoading && statusOptions.length === 0 ? (
                      <option value="">Loading statuses...</option>
                    ) : statusOptions.length === 0 ? (
                      <option value="">No statuses available</option>
                    ) : (
                      statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingId ? 'Update Partner' : 'Add Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminReportsModule: React.FC = () => {
  const {
    allProducts,
    orders,
    categoriesList,
    registeredUsers,
    returnRequests,
    formatPrice,
    showToast,
  } = useShop();

  const [reportType, setReportType] = useState<
    'sales' | 'orders' | 'products' | 'categories' | 'customers' | 'inventory' | 'returns'
  >('sales');
  const [dateRange, setDateRange] = useState('30d');

  const totalRevenue = orders.reduce((acc, o) => acc + o.totalAmount, 0);

  const exportReport = () => {
    const csv =
      `Report Type,Date Range,Metric,Value\n` +
      `${reportType},${dateRange},Total Orders,${orders.length}\n` +
      `${reportType},${dateRange},Gross Revenue,${totalRevenue}\n` +
      `${reportType},${dateRange},Catalog SKUs,${allProducts.length}\n` +
      `${reportType},${dateRange},Customers,${registeredUsers.length}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yjk_${reportType}_report_${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Report Downloaded', `${reportType.toUpperCase()} CSV exported`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'sales', label: 'Sales' },
            { id: 'orders', label: 'Orders' },
            { id: 'products', label: 'Product Perf.' },
            { id: 'categories', label: 'Categories' },
            { id: 'customers', label: 'Customers' },
            { id: 'inventory', label: 'Inventory' },
            { id: 'returns', label: 'Returns' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setReportType(t.id as typeof reportType)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${reportType === t.id
                ? 'bg-pink-600 text-white'
                : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="q4">Q4 2026</option>
            <option value="ytd">Year to Date</option>
          </select>
          <button
            onClick={exportReport}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Dynamic Report Body */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 uppercase tracking-wider">
            <BarChart3 className="w-4 h-4 text-pink-600" />
            {reportType} Executive Summary ({dateRange.toUpperCase()})
          </h3>
          <span className="text-xs text-slate-400">Live Aggregated Store Metrics</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-100 dark:border-slate-800">
            <span className="text-slate-500">Gross Merchandise Value</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {formatPrice(totalRevenue)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-100 dark:border-slate-800">
            <span className="text-slate-500">Orders Processed</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {orders.length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-100 dark:border-slate-800">
            <span className="text-slate-500">Active Categories</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {categoriesList.length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-100 dark:border-slate-800">
            <span className="text-slate-500">Open Returns</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {returnRequests.length}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            Top Performing Catalog Categories by SKU Depth
          </span>
          {categoriesList.slice(0, 6).map((c) => {
            const pct = Math.min(100, Math.max(15, c.productCount * 2));
            return (
              <div key={c.id} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{c.name}</span>
                  <span className="tabular-nums text-slate-500">{c.productCount} items</span>
                </div>
                <div className="h-2 rounded-full bg-pink-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-pink-600 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsModule: React.FC = () => {
  const { storeSettings, adminUpdateStoreSettings, authUser, showToast } = useShop();

  const [form, setForm] = useState({
    ...storeSettings,
    paymentQrUrl: storeSettings.paymentQrUrl || '',
    companyCode: String(INSERT_CONFIG.company_code),
    locationCode: String(INSERT_CONFIG.location_code),
    userCompanyCode: '',
    userLocationCode: '',
  });
  const [originalPaymentQrUrl, setOriginalPaymentQrUrl] = useState('');

  const [userMappings, setUserMappings] = useState<UserCompanyMappingRow[]>([]);
  const [mappingsLoading, setMappingsLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, paymentQrUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateSettingsRef = useRef(adminUpdateStoreSettings);
  updateSettingsRef.current = adminUpdateStoreSettings;

  // Unique companies from getusercompany
  const companyOptions = Array.from(
    new Map(
      userMappings.map((m) => [
        m.company_no,
        { code: m.company_no, name: m.company_name },
      ])
    ).values()
  );

  // Locations filtered by selected User_Company_code
  const locationOptions = Array.from(
    new Map(
      userMappings
        .filter((m) => !form.userCompanyCode || m.company_no === form.userCompanyCode)
        .map((m) => [
          m.location_no,
          { code: m.location_no, name: m.location_name },
        ])
    ).values()
  );

  const loadUserCompanyMappings = useCallback(async () => {
    const userCode = String(
      (authUser as any)?.user_code || authUser?.id || ''
    );
    setMappingsLoading(true);
    try {
      const list = await getUserCompanyMappingsApi(userCode);
      setUserMappings(list);

      if (list.length > 0) {
        setForm((prev) => ({
          ...prev,
          userCompanyCode: prev.userCompanyCode || list[0].company_no,
          userLocationCode: prev.userLocationCode || list[0].location_no,
        }));
      }
    } finally {
      setMappingsLoading(false);
    }
  }, [authUser]);

  const loadStoreSettings = useCallback(async (compCode?: string, locCode?: string) => {
    setIsLoading(true);
    try {
      const saved = await getStoreSettingsApi(
        compCode || INSERT_CONFIG.company_code,
        locCode || INSERT_CONFIG.location_code
      );
      if (saved) {
        const resolvedQr = saved.paymentQrUrl
          ? resolveImageLocation(saved.paymentQrUrl, 'store_settings')
          : '';
        setOriginalPaymentQrUrl(resolvedQr);
        setForm((prev) => ({
          ...prev,
          ...saved,
          paymentQrUrl: resolvedQr,
          companyCode: saved.companyCode || INSERT_CONFIG.company_code,
          locationCode: saved.locationCode || INSERT_CONFIG.location_code,
          userCompanyCode: saved.userCompanyCode || prev.userCompanyCode,
          userLocationCode: saved.userLocationCode || prev.userLocationCode,
        }));
        updateSettingsRef.current({ ...saved, paymentQrUrl: resolvedQr });
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUserCompanyMappings();
    loadStoreSettings();
  }, [loadUserCompanyMappings, loadStoreSettings]);

  const handleUserCompanyChange = (selectedCompanyCode: string) => {
    const firstMatchingLoc = userMappings.find(
      (m) => m.company_no === selectedCompanyCode
    );
    setForm((prev) => ({
      ...prev,
      userCompanyCode: selectedCompanyCode,
      userLocationCode: firstMatchingLoc ? firstMatchingLoc.location_no : '',
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const selectedMapping = userMappings.find(
      (m) =>
        m.company_no === form.userCompanyCode &&
        m.location_no === form.userLocationCode
    );

    setIsSaving(true);
    try {
      const res = await insertStoreSettingsApi({
        store_name: form.storeName.trim(),
        support_email: form.supportEmail.trim(),
        support_phone: form.supportPhone.trim(),
        gst_rate: Number(form.gstRate) || 0,
        free_shipping_threshold: Number(form.freeShippingThreshold) || 0,
        enable_cod: form.enableCod ? 1 : 0,
        enable_guest_checkout: form.enableGuestCheckout ? 1 : 0,
        maintenance_mode: form.maintenanceMode ? 1 : 0,
        payment_qr_url: form.paymentQrUrl || '',
        old_payment_qr_url: originalPaymentQrUrl || '',
        company_code: form.companyCode.trim(),
        location_code: form.locationCode.trim(),
        company_name: selectedMapping?.company_name || form.companyCode.trim(),
        location_name: selectedMapping?.location_name || form.locationCode.trim(),
        User_Company_code: form.userCompanyCode.trim(),
        User_Location_code: form.userLocationCode.trim(),
        created_by: String(authUser?.id || 'ADMIN'),
        created_date: new Date().toISOString(),
      });

      if (!res.success) {
        showToast('Save Failed', res.message || 'Could not save store configuration', 'error');
        return;
      }
      updateInsertConfig(form.userCompanyCode, form.userLocationCode);
      adminUpdateStoreSettings(form);
      showToast('Settings Saved', res.message || 'Store configuration updated', 'success');
      await loadStoreSettings(form.companyCode.trim(), form.locationCode.trim());
    } finally {
      setIsSaving(false);
    }
  };

  const resolvedQrPreview = form.paymentQrUrl
    ? resolveImageLocation(form.paymentQrUrl, 'store_settings')
    : '';

  return (
    <form
      onSubmit={handleSave}
      className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start text-xs"
    >
      <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
      <div className="pb-3 border-b border-pink-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sliders className="w-4 h-4 text-indigo-600 shrink-0" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Global Store Configuration & Checkout Rules
          </h3>
        </div>
        <button
          type="button"
          disabled={isLoading || mappingsLoading}
          onClick={() => {
            loadUserCompanyMappings();
            loadStoreSettings(form.companyCode.trim(), form.locationCode.trim());
          }}
          title="Refresh Store Settings"
          aria-label="Refresh Store Settings"
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading || mappingsLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="font-semibold block mb-1">Storefront Brand Name</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.storeName}
            onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Concierge Support Email</label>
          <input
            type="email"
            required
            disabled={isSaving}
            value={form.supportEmail}
            onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Toll-Free Support Phone</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.supportPhone}
            onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="font-semibold block mb-1">GST Tax Rate (%)</label>
            <input
              type="number"
              min={0}
              max={28}
              disabled={isSaving}
              value={form.gstRate}
              onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 tabular-nums"
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Free Shipping Above (₹)</label>
            <input
              type="number"
              min={0}
              disabled={isSaving}
              value={form.freeShippingThreshold}
              onChange={(e) =>
                setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 tabular-nums"
            />
          </div>
        </div>

        {/* Company & Location Fields */}
        {/* <div>
          <label className="font-semibold block mb-1">Company Code *</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.companyCode}
            onChange={(e) => setForm({ ...form, companyCode: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono uppercase"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Location Code *</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.locationCode}
            onChange={(e) => setForm({ ...form, locationCode: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono uppercase"
          />
        </div> */}

        {/* User Company & User Location Dropdowns */}
        <div>
          <label className="font-semibold block mb-1">User Company Code *</label>
          <select
            required
            disabled={isSaving || mappingsLoading}
            value={form.userCompanyCode}
            onChange={(e) => handleUserCompanyChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
          >
            {mappingsLoading ? (
              <option value="">Loading companies...</option>
            ) : companyOptions.length === 0 ? (
              <option value="">No companies mapped</option>
            ) : (
              companyOptions.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="font-semibold block mb-1">User Location Code *</label>
          <select
            required
            disabled={isSaving || mappingsLoading || locationOptions.length === 0}
            value={form.userLocationCode}
            onChange={(e) => setForm({ ...form, userLocationCode: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
          >
            {mappingsLoading ? (
              <option value="">Loading locations...</option>
            ) : locationOptions.length === 0 ? (
              <option value="">No locations mapped</option>
            ) : (
              locationOptions.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.code} - {l.name}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700 cursor-pointer">
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              Enable Cash on Delivery (COD)
            </span>
            <span className="text-[11px] text-slate-500">
              Show COD as a payment instrument during Step 3 of Checkout.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={isSaving}
            checked={form.enableCod}
            onChange={(e) => setForm({ ...form, enableCod: e.target.checked })}
            className="w-4 h-4 accent-pink-600"
          />
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700 cursor-pointer">
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              Allow Guest Checkout
            </span>
            <span className="text-[11px] text-slate-500">
              Allow visitors to place orders without signing in first.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={isSaving}
            checked={form.enableGuestCheckout}
            onChange={(e) => setForm({ ...form, enableGuestCheckout: e.target.checked })}
            className="w-4 h-4 accent-pink-600"
          />
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700 cursor-pointer">
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              Maintenance Mode Notice
            </span>
            <span className="text-[11px] text-slate-500">
              Display scheduled maintenance banner across storefront.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={isSaving}
            checked={form.maintenanceMode}
            onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
            className="w-4 h-4 accent-pink-600"
          />
        </label>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSaving}
          className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving...' : 'Save Store Configuration'}</span>
        </button>
      </div>
      </div>

      {/* Right Column: Large Checkout Payment QR Code Upload & Preview */}
      <div className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Checkout Payment QR Code
              </h3>
              <p className="text-[11px] text-slate-500">
                Displayed to customers on Step 2 of Checkout for UPI payments.
              </p>
            </div>
          </div>
        </div>

        {resolvedQrPreview ? (
          <div className="space-y-4">
            <div className="relative aspect-square w-full max-w-[360px] mx-auto rounded-2xl bg-white p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center">
              <img
                src={resolvedQrPreview}
                alt="Merchant UPI Payment QR Code"
                className="w-full h-full object-contain"
              />
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setForm((prev) => ({ ...prev, paymentQrUrl: '' }))}
                title="Remove QR image"
                className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="w-full py-2.5 px-4 rounded-xl border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>Replace QR Code Image</span>
              <input
                type="file"
                accept="image/*"
                disabled={isSaving}
                onChange={handleQrFileChange}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <label className="aspect-square w-full max-w-[360px] mx-auto rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-indigo-500 flex flex-col items-center justify-center gap-2 p-6 text-center cursor-pointer transition-colors">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Upload className="w-6 h-6" />
            </div>
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Upload Payment QR Code
            </span>
            <span className="text-[11px] text-slate-400">
              Click to browse · PNG, JPG, or WEBP
            </span>
            <input
              type="file"
              accept="image/*"
              disabled={isSaving}
              onChange={handleQrFileChange}
              className="hidden"
            />
          </label>
        )}
      </div>
    </form>
  );
};

export const AdminNotificationsModule: React.FC = () => {
  const { storeSettings, showToast } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string }).userCompanyCode ||
    (storeSettings as { companyCode?: string }).companyCode ||
    INSERT_CONFIG.company_code;

  const [items, setItems] = useState<NotificationMasterItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [notificationTypeOptions, setNotificationTypeOptions] = useState<AttributeOption[]>([]);
  const [typesLoading, setTypesLoading] = useState(false);

  const [notificationCodeOptions, setNotificationCodeOptions] = useState<AttributeOption[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);

  const [statusOptions, setStatusOptions] = useState<AttributeOption[]>([]);
  const [statusesLoading, setStatusesLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('');
  const [targetRouteLink, setTargetRouteLink] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (!companyCode) return;
    let isMounted = true;

    setTypesLoading(true);
    setStatusesLoading(true);
    Promise.all([
      fetchNotificationTypeMaster(companyCode),
      fetchStatusMaster(companyCode),
    ])
      .then(([typeList, statusList]) => {
        if (!isMounted) return;
        setNotificationTypeOptions(typeList);
        setStatusOptions(statusList);
        if (typeList.length > 0) {
          setType((prev) => prev || typeList[0].value);
        }
        if (statusList.length > 0) {
          setStatus((prev) => prev || statusList[0].value);
        }
      })
      .catch((err) => {
        console.error('Failed to load notification types/statuses:', err);
      })
      .finally(() => {
        if (!isMounted) return;
        setTypesLoading(false);
        setStatusesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  // Reload Notification Code options whenever selected Type changes
  useEffect(() => {
    if (!companyCode || !type) {
      setNotificationCodeOptions([]);
      return;
    }

    let isMounted = true;
    setCodesLoading(true);

    fetchNotificationCodesByType(companyCode, type)
      .then((list) => {
        if (!isMounted) return;
        setNotificationCodeOptions(list);
        setCode((prev) => {
          const matched = list.find(
            (opt) => opt.value.toUpperCase() === prev.trim().toUpperCase()
          );
          if (matched) return matched.value;
          return list[0]?.value || '';
        });
      })
      .catch((err) => {
        console.error('Failed to load notification codes:', err);
        if (isMounted) {
          setNotificationCodeOptions([]);
        }
      })
      .finally(() => {
        if (isMounted) setCodesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode, type]);

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await fetchAllNotificationMastersApi();
      setItems(list);
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const openCreateModal = () => {
    const defaultType = notificationTypeOptions[0]?.value || '';
    setEditingId(null);
    setType(defaultType);
    setCode(defaultType === type ? notificationCodeOptions[0]?.value || '' : '');
    setTitle('');
    setMessage('');
    setTargetRouteLink('');
    setStatus(statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const openEditModal = (item: NotificationMasterItem) => {
    const matchedType =
      notificationTypeOptions.find(
        (opt) => opt.value.toLowerCase() === String(item.notification_type || '').toLowerCase()
      )?.value ||
      item.notification_type ||
      notificationTypeOptions[0]?.value ||
      '';

    const matchedStatus =
      statusOptions.find(
        (opt) => opt.value.toLowerCase() === String(item.status || '').toLowerCase()
      )?.value ||
      item.status ||
      statusOptions[0]?.value ||
      '';

    setEditingId(item.notification_master_id);
    setCode(item.notification_code);
    setTitle(item.notification_title);
    setMessage(item.notification_message);
    setType(matchedType);
    setTargetRouteLink(item.target_route_link || '');
    setStatus(matchedStatus);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim() || !message.trim() || !type.trim() || isSaving) return;

    setIsSaving(true);
    try {
      const payload: NotificationMasterItem = {
        notification_master_id: editingId || `NTF-${Date.now()}`,
        notification_code: code.trim().toUpperCase(),
        notification_title: title.trim(),
        notification_message: message.trim(),
        notification_type: type,
        target_route_link: targetRouteLink.trim(),
        status,
      };

      if (editingId) {
        await updateNotificationMasterApi(payload);
        showToast('Notification Updated', `Saved changes to ${payload.notification_code}`, 'success');
      } else {
        await insertNotificationMasterApi(payload);
        showToast('Notification Created', `${payload.notification_code} added to master`, 'success');
      }

      setIsModalOpen(false);
      await loadNotifications();
    } catch (err) {
      console.error('Error saving notification:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save notification', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId === id) return;
    setDeletingId(id);
    try {
      await deleteNotificationMasterApi(id);
      showToast('Notification Deleted', `Removed ${id}`, 'info');
      await loadNotifications();
    } catch (err) {
      console.error('Error deleting notification:', err);
      showToast('Delete Failed', (err as Error).message || 'Could not delete notification', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.notification_code.toLowerCase().includes(q) ||
      item.notification_title.toLowerCase().includes(q) ||
      item.notification_type.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filtered.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notification code, title, type..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Notification</span>
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={loadNotifications}
            title="Refresh Notifications"
            aria-label="Refresh Notifications"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Code & ID</th>
                <th className="py-3 px-4">Title & Message</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Route Link</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading notifications...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No notification templates found. Click &quot;Add Notification&quot; to create one.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.notification_master_id} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-pink-600 dark:text-pink-400">
                        {item.notification_code}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {item.notification_master_id}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-sm">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {item.notification_title}
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">
                        {item.notification_message}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-pink-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[10px] uppercase">
                        {item.notification_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {item.target_route_link || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${item.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                          : 'bg-pink-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="font-semibold text-pink-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.notification_master_id}
                          onClick={() => handleDelete(item.notification_master_id)}
                          className="font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{deletingId === item.notification_master_id ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
            {Math.min(safePage * PRODUCTS_PER_PAGE, filtered.length)} of {filtered.length} notifications
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Notification Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-pink-600" />
                {editingId ? `Edit Notification: ${editingId}` : 'Add Notification Template'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Type *</label>
                  <select
                    required
                    disabled={isSaving || typesLoading}
                    value={type}
                    onChange={(e) => {
                      setType(e.target.value);
                      setCode('');
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {typesLoading && notificationTypeOptions.length === 0 ? (
                      <option value="">Loading types...</option>
                    ) : notificationTypeOptions.length === 0 ? (
                      <option value="">No types configured</option>
                    ) : (
                      <>
                        {type &&
                          !notificationTypeOptions.some((opt) => opt.value === type) && (
                            <option value={type}>{type}</option>
                          )}
                        {notificationTypeOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Notification Code *</label>
                  <select
                    required
                    disabled={isSaving || codesLoading || !type}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {codesLoading ? (
                      <option value="">Loading codes...</option>
                    ) : notificationCodeOptions.length === 0 ? (
                      <option value="">No codes configured</option>
                    ) : (
                      <>
                        {editingId &&
                          code &&
                          !notificationCodeOptions.some(
                            (opt) => opt.value.toUpperCase() === code.toUpperCase()
                          ) && <option value={code}>{code}</option>}
                        {notificationCodeOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Title *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Order Confirmed!"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Message *</label>
                <textarea
                  rows={3}
                  required
                  disabled={isSaving}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Enter notification message body..."
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Target Route Link</label>
                  <input
                    type="text"
                    disabled={isSaving}
                    value={targetRouteLink}
                    onChange={(e) => setTargetRouteLink(e.target.value)}
                    placeholder="e.g. orders, offers"
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Status *</label>
                  <select
                    required
                    disabled={isSaving || (statusesLoading && statusOptions.length === 0)}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {statusesLoading && statusOptions.length === 0 ? (
                      <option value="">Loading statuses...</option>
                    ) : statusOptions.length === 0 ? (
                      <option value="">No statuses available</option>
                    ) : (
                      <>
                        {editingId &&
                          status &&
                          !statusOptions.some(
                            (opt) => opt.value.toLowerCase() === status.toLowerCase()
                          ) && <option value={status}>{status}</option>}
                        {statusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminServiceablePincodesModule: React.FC = () => {
  const { authUser, storeSettings, showToast } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string }).userCompanyCode ||
    INSERT_CONFIG.company_code;
  const locationCode =
    (storeSettings as { userLocationCode?: string }).userLocationCode ||
    INSERT_CONFIG.location_code;

  const [items, setItems] = useState<ServiceablePincodeItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [pincode, setPincode] = useState('');
  const [cityName, setCityName] = useState('');
  const [stateName, setStateName] = useState('');
  const [expressAir, setExpressAir] = useState(true);
  const [whiteGlove, setWhiteGlove] = useState(false);
  const [codAvailable, setCodAvailable] = useState(true);

  const [statesLoading, setStatesLoading] = useState(true);
  const [stateOptions, setStateOptions] = useState<Array<{ value: string; label: string }>>([]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (!companyCode) return;
    let active = true;
    const loadStates = async () => {
      setStatesLoading(true);
      try {
        const list = await fetchStateMaster(companyCode);
        if (!active) return;
        setStateOptions(list);
      } finally {
        if (active) setStatesLoading(false);
      }
    };

    loadStates();
    return () => {
      active = false;
    };
  }, [companyCode]);

  const loadPincodes = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await fetchAllServiceablePincodesApi(companyCode, locationCode);
      setItems(list);
    } catch (err) {
      console.error('Error fetching serviceable pincodes:', err);
    } finally {
      setIsLoading(false);
    }
  }, [companyCode, locationCode]);

  useEffect(() => {
    loadPincodes();
  }, [loadPincodes]);

  const openCreateModal = () => {
    setEditingId(null);
    setPincode('');
    setCityName('');
    setStateName(stateOptions[0]?.value || '');
    setExpressAir(true);
    setWhiteGlove(false);
    setCodAvailable(true);
    setIsModalOpen(true);
  };

  const openEditModal = (item: ServiceablePincodeItem) => {
    setEditingId(item.pincode_id);
    setPincode(item.pincode);
    setCityName(item.city_name);
    setStateName(item.state_name);
    setExpressAir(item.express_air_available);
    setWhiteGlove(item.white_glove_available);
    setCodAvailable(item.cod_available);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pincode.trim() || !cityName.trim() || !stateName.trim() || isSaving) return;

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const userId = String(authUser?.id || 'admin');

      if (editingId !== null) {
        await updateServiceablePincodeApi({
          pincode_id: editingId,
          pincode: pincode.trim(),
          city_name: cityName.trim(),
          state_name: stateName.trim(),
          express_air_available: expressAir ? 1 : 0,
          white_glove_available: whiteGlove ? 1 : 0,
          cod_available: codAvailable ? 1 : 0,
          company_code: companyCode,
          location_code: locationCode,
          modified_by: userId,
          modified_date: nowIso,
        });
        showToast('Pincode Updated', `Saved changes for PIN ${pincode.trim()}`, 'success');
      } else {
        await insertServiceablePincodeApi({
          pincode_id: 0,
          pincode: pincode.trim(),
          city_name: cityName.trim(),
          state_name: stateName.trim(),
          express_air_available: expressAir ? 1 : 0,
          white_glove_available: whiteGlove ? 1 : 0,
          cod_available: codAvailable ? 1 : 0,
          company_code: companyCode,
          location_code: locationCode,
          created_by: userId,
          created_date: nowIso,
        });
        showToast('Pincode Added', `PIN ${pincode.trim()} added to serviceable zones`, 'success');
      }

      setIsModalOpen(false);
      await loadPincodes();
    } catch (err) {
      console.error('Error saving serviceable pincode:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save pincode', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (item: ServiceablePincodeItem) => {
    if (deletingId === item.pincode_id) return;
    setDeletingId(item.pincode_id);
    try {
      await deleteServiceablePincodeApi({
        pincode_id: item.pincode_id,
        company_code: companyCode,
        location_code: locationCode,
      });
      showToast('Pincode Deleted', `Removed PIN ${item.pincode}`, 'info');
      await loadPincodes();
    } catch (err) {
      console.error('Error deleting serviceable pincode:', err);
      showToast('Delete Failed', (err as Error).message || 'Could not delete pincode', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.pincode.toLowerCase().includes(q) ||
      item.city_name.toLowerCase().includes(q) ||
      item.state_name.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filtered.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  const renderBadge = (enabled: boolean) => (
    <span
      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
        enabled
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
          : 'bg-pink-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
      }`}
    >
      {enabled ? 'Yes' : 'No'}
    </span>
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pincode, city, state..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs outline-none"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Pincode</span>
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={loadPincodes}
            title="Refresh Pincodes"
            aria-label="Refresh Pincodes"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Pincode</th>
                <th className="py-3 px-4">City & State</th>
                <th className="py-3 px-4">Express Air</th>
                <th className="py-3 px-4">White Glove</th>
                <th className="py-3 px-4">COD</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading serviceable pincodes...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No serviceable pincodes found. Click &quot;Add Pincode&quot; to create one.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.pincode_id} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono font-bold text-pink-600 dark:text-pink-400">
                      {item.pincode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{item.city_name}</div>
                      <div className="text-[11px] text-slate-500">{item.state_name}</div>
                    </td>
                    <td className="py-3 px-4">{renderBadge(item.express_air_available)}</td>
                    <td className="py-3 px-4">{renderBadge(item.white_glove_available)}</td>
                    <td className="py-3 px-4">{renderBadge(item.cod_available)}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="font-semibold text-pink-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.pincode_id}
                          onClick={() => handleDelete(item)}
                          className="font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{deletingId === item.pincode_id ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
            {Math.min(safePage * PRODUCTS_PER_PAGE, filtered.length)} of {filtered.length} pincodes
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Pincode Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-pink-600" />
                {editingId !== null ? `Edit Pincode: ${pincode}` : 'Add Serviceable Pincode'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Pincode *</label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  disabled={isSaving}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="e.g. 600001"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">City *</label>
                  <input
                    type="text"
                    required
                    disabled={isSaving}
                    value={cityName}
                    onChange={(e) => setCityName(e.target.value)}
                    placeholder="e.g. Chennai"
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">State *</label>
                  <select
                    required
                    disabled={isSaving || statesLoading || stateOptions.length === 0}
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {statesLoading ? (
                      <option value="">Loading states...</option>
                    ) : stateOptions.length === 0 ? (
                      <option value="">No states available</option>
                    ) : (
                      stateOptions.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 cursor-pointer select-none">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Express Air Available
                  </span>
                  <input
                    type="checkbox"
                    disabled={isSaving}
                    checked={expressAir}
                    onChange={(e) => setExpressAir(e.target.checked)}
                    className="w-4 h-4 accent-pink-600 rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 cursor-pointer select-none">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    White Glove Delivery Available
                  </span>
                  <input
                    type="checkbox"
                    disabled={isSaving}
                    checked={whiteGlove}
                    onChange={(e) => setWhiteGlove(e.target.checked)}
                    className="w-4 h-4 accent-pink-600 rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 cursor-pointer select-none">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Cash on Delivery (COD) Available
                  </span>
                  <input
                    type="checkbox"
                    disabled={isSaving}
                    checked={codAvailable}
                    onChange={(e) => setCodAvailable(e.target.checked)}
                    className="w-4 h-4 accent-pink-600 rounded cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving
                    ? editingId !== null
                      ? 'Updating...'
                      : 'Saving...'
                    : editingId !== null
                      ? 'Update Pincode'
                      : 'Save Pincode'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminAnnouncementBarModule: React.FC = () => {
  const { storeSettings, authUser, couponsList, showToast } = useShop();

  const companyCode = (storeSettings as { userCompanyCode?: string }).userCompanyCode || INSERT_CONFIG.company_code;
  const locationCode = (storeSettings as { userLocationCode?: string }).userLocationCode || INSERT_CONFIG.location_code;

  const [items, setItems] = useState<AnnouncementBarItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);

  const [announcementTypeOptions, setAnnouncementTypeOptions] = useState<AttributeOption[]>([]);
  const [linkRouteOptions, setLinkRouteOptions] = useState<AttributeOption[]>([]);
  const [statusOptions, setStatusOptions] = useState<AttributeOption[]>([]);
  const [mastersLoading, setMastersLoading] = useState<boolean>(false);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<AnnouncementBarItem | null>(null);

  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');
  const [announcementType, setAnnouncementType] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponDescription, setCouponDescription] = useState('');
  const [linkText, setLinkText] = useState('');
  const [linkRoute, setLinkRoute] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState('');

  const [couponOptions, setCouponOptions] = useState<ValidCouponOption[]>([]);
  const [couponsLoading, setCouponsLoading] = useState<boolean>(false);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter]);

  const loadAnnouncements = useCallback(
    async (query: string = '') => {
      setLoading(true);
      try {
        const list = await searchAnnouncementBarsApi({
          announcement_message: query.trim(),
          company_code: companyCode,
          location_code: locationCode,
        });
        setItems(list);
      } catch (err) {
        console.error('Failed to load announcements:', err);
        showToast('Load Failed', 'Could not fetch announcement bar records', 'error');
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAnnouncements(searchTerm);
    }, 250);

    return () => clearTimeout(timer);
  }, [loadAnnouncements, searchTerm]);

  useEffect(() => {
    let isMounted = true;

    const loadMasterDropdowns = async () => {
      if (!companyCode) return;
      setMastersLoading(true);
      try {
        const [types, routes, statuses] = await Promise.all([
          fetchAnnouncementTypeMaster(companyCode),
          fetchLinkRouteMaster(companyCode),
          fetchStatusMaster(companyCode),
        ]);

        if (!isMounted) return;

        setAnnouncementTypeOptions(types);
        setLinkRouteOptions(routes);
        setStatusOptions(statuses);

        if (types.length > 0) {
          setAnnouncementType((prev) => prev || types[0].value);
        }
        if (statuses.length > 0) {
          setStatus((prev) => prev || statuses[0].value);
        }
      } catch (err) {
        console.error('Failed to load announcement master dropdowns:', err);
      } finally {
        if (isMounted) {
          setMastersLoading(false);
        }
      }
    };

    loadMasterDropdowns();

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  useEffect(() => {
    let isMounted = true;

    const loadValidCoupons = async () => {
      if (!companyCode || !locationCode) return;
      setCouponsLoading(true);
      try {
        const list = await fetchValidCouponDropdownApi(companyCode, locationCode);
        if (isMounted) {
          setCouponOptions(list);
        }
      } catch (err) {
        console.error('Failed to load valid coupon dropdown:', err);
        if (isMounted) {
          setCouponOptions([]);
        }
      } finally {
        if (isMounted) {
          setCouponsLoading(false);
        }
      }
    };

    loadValidCoupons();

    return () => {
      isMounted = false;
    };
  }, [companyCode, locationCode]);

  const normalizeRouteValue = (rawVal: string) =>
    rawVal.trim().toLowerCase() === 'none' ? '' : rawVal.trim();

  const openCreateModal = () => {
    setEditingItem(null);
    setAnnouncementTitle('');
    setAnnouncementMessage('');
    setAnnouncementType(announcementTypeOptions[0]?.value || '');
    setCouponCode('');
    setCouponDescription('');
    setLinkText('');
    setLinkRoute('');
    setDisplayOrder(items.length + 1);
    setStartDate('');
    setEndDate('');
    setStatus(statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const openEditModal = (item: AnnouncementBarItem) => {
    setEditingItem(item);
    setAnnouncementTitle(item.announcement_title);
    setAnnouncementMessage(item.announcement_message);
    setAnnouncementType(item.announcement_type || announcementTypeOptions[0]?.value || '');
    setCouponCode(item.coupon_code);
    setCouponDescription(item.coupon_description);
    setLinkText(item.link_text);
    setLinkRoute(normalizeRouteValue(item.link_route || ''));
    setDisplayOrder(item.display_order || 1);
    setStartDate(item.start_date || '');
    setEndDate(item.end_date || '');
    setStatus(item.status || statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementType.trim() || Number(displayOrder) <= 0) {
      showToast('Validation Error', 'Announcement Type and Display Order (> 0) are required', 'error');
      return;
    }

    setSaving(true);
    try {
      const resolvedStatus = status || statusOptions[0]?.value || '';

      if (editingItem) {
        await updateAnnouncementBarApi({
          announcement_id: editingItem.announcement_id,
          announcement_title: announcementTitle.trim(),
          announcement_message: announcementMessage.trim(),
          announcement_type: announcementType.trim(),
          coupon_code: couponCode.trim().toUpperCase(),
          coupon_description: couponDescription.trim(),
          link_text: linkText.trim(),
          link_route: normalizeRouteValue(linkRoute),
          display_order: Number(displayOrder) || 1,
          start_date: startDate,
          end_date: endDate,
          status: resolvedStatus as AnnouncementBarItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          modified_by: authUser?.id || 'admin',
        });
        showToast('Updated', 'Announcement bar updated successfully', 'success');
      } else {
        await insertAnnouncementBarApi({
          announcement_title: announcementTitle.trim(),
          announcement_message: announcementMessage.trim(),
          announcement_type: announcementType.trim(),
          coupon_code: couponCode.trim().toUpperCase(),
          coupon_description: couponDescription.trim(),
          link_text: linkText.trim(),
          link_route: normalizeRouteValue(linkRoute),
          display_order: Number(displayOrder) || 1,
          start_date: startDate,
          end_date: endDate,
          status: resolvedStatus as AnnouncementBarItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          created_by: authUser?.id || 'admin',
        });
        showToast('Created', 'New announcement added to bar', 'success');
      }

      setIsModalOpen(false);
      await loadAnnouncements();
    } catch (err) {
      console.error('Error saving announcement:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save announcement', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: AnnouncementBarItem) => {
    const activeVal =
      statusOptions.find((o) => o.value.toLowerCase() === 'active')?.value ||
      statusOptions[0]?.value ||
      item.status;
    const inactiveVal =
      statusOptions.find((o) => o.value.toLowerCase() !== 'active')?.value ||
      statusOptions[1]?.value ||
      item.status;
    const nextStatus =
      item.status.toLowerCase() === activeVal.toLowerCase() ? inactiveVal : activeVal;

    try {
      await updateAnnouncementBarApi({
        ...item,
        status: nextStatus as AnnouncementBarItem['status'],
        company_code: companyCode,
        location_code: locationCode,
        modified_by: authUser?.id,
      });
      await loadAnnouncements();
      showToast('Status Updated', `Announcement marked as ${nextStatus}`, 'info');
    } catch (err) {
      console.error('Error toggling status:', err);
      showToast('Update Failed', 'Could not update status', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteAnnouncementBarApi({
        announcement_id: id,
        company_code: companyCode,
        location_code: locationCode,
      });
      await loadAnnouncements();
      showToast('Deleted', 'Announcement removed', 'info');
    } catch (err) {
      console.error('Error deleting announcement:', err);
      showToast('Delete Failed', 'Could not delete announcement', 'error');
    }
  };

  const filteredItems = items.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.announcement_title.toLowerCase().includes(q) ||
      item.announcement_message.toLowerCase().includes(q) ||
      item.announcement_type.toLowerCase().includes(q) ||
      item.coupon_code.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title, message, type, or coupon..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`flex-1 sm:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === 'ALL'
                ? 'bg-pink-600 text-white'
                : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
            >
              ALL
            </button>
            {statusOptions.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setStatusFilter(st.value)}
                className={`flex-1 sm:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === st.value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 lg:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Announcement</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadAnnouncements(searchTerm)}
            title="Refresh Announcements"
            aria-label="Refresh Announcements"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading announcement bar entries...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No announcements found. Click &quot;New Announcement&quot; to create one.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-50 dark:bg-slate-800/60 border-b border-pink-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Title & Message</th>
                    <th className="py-3 px-4">Coupon</th>
                    <th className="py-3 px-4">Link / Route</th>
                    <th className="py-3 px-4">Schedule</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedItems.map((item) => (
                    <tr key={item.announcement_id} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                        #{item.display_order}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-400 font-bold text-[10px] uppercase">
                          {item.announcement_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
                          {item.announcement_title || '—'}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-2">
                          {item.announcement_message}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {item.coupon_code ? (
                          <div>
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {item.coupon_code}
                            </span>
                            {item.coupon_description && (
                              <p className="text-[10px] text-slate-400 line-clamp-1">
                                {item.coupon_description}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {item.link_text || item.link_route ? (
                          <div className="text-[11px]">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {item.link_text || 'Link'}
                            </span>
                            {item.link_route && (
                              <span className="text-slate-400 block font-mono text-[10px]">
                                /{item.link_route}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                        {item.start_date || item.end_date
                          ? `${item.start_date || 'Now'} → ${item.end_date || 'No Expiry'}`
                          : 'Always On'}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${item.status.toLowerCase() === 'active'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                            : 'bg-pink-100 dark:bg-slate-800 text-slate-500'
                            }`}
                        >
                          {item.status}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.announcement_id)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {filteredItems.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, filteredItems.length)} of {filteredItems.length} announcements
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                {editingItem
                  ? `Edit Announcement #${editingItem.announcement_id}`
                  : 'Create Announcement Bar Item'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Announcement Type*</label>
                  <select
                    required
                    disabled={mastersLoading}
                    value={announcementType}
                    onChange={(e) => setAnnouncementType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {mastersLoading && announcementTypeOptions.length === 0 ? (
                      <option value="">Loading types...</option>
                    ) : (
                      announcementTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Display Order*</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Status*</label>
                  <select
                    required
                    disabled={mastersLoading}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {mastersLoading && statusOptions.length === 0 ? (
                      <option value="">Loading statuses...</option>
                    ) : (
                      statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Announcement Title</label>
                <input
                  type="text"
                  placeholder="e.g. Complimentary Insured Express Delivery"
                  value={announcementTitle}
                  onChange={(e) => setAnnouncementTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Announcement Message</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Enjoy free doorstep shipping on orders above ₹5,000"
                  value={announcementMessage}
                  onChange={(e) => setAnnouncementMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Coupon Code (Optional)</label>
                  <select
                    disabled={couponsLoading}
                    value={couponCode}
                    onChange={(e) => {
                      const selectedCode = e.target.value;
                      setCouponCode(selectedCode);
                      const matched = couponOptions.find(
                        (c) => c.coupon_code === selectedCode
                      );
                      if (matched && !couponDescription.trim()) {
                        setCouponDescription(matched.coupon_title);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono"
                  >
                    <option value="">
                      {couponsLoading ? 'Loading coupons...' : '-- Select Coupon (Optional) --'}
                    </option>
                    {couponOptions.map((c) => (
                      <option key={c.coupon_code} value={c.coupon_code}>
                        {c.coupon_code} - {c.coupon_title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Coupon Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Extra 15% off on Skin Care"
                    value={couponDescription}
                    onChange={(e) => setCouponDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Link Text</label>
                  <input
                    type="text"
                    placeholder="e.g. Shop Collection"
                    value={linkText}
                    onChange={(e) => setLinkText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Link Route</label>
                  <select
                    disabled={mastersLoading}
                    value={linkRoute}
                    onChange={(e) => setLinkRoute(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {mastersLoading && linkRouteOptions.length === 0 ? (
                      <option value="">Loading routes...</option>
                    ) : (
                      linkRouteOptions.map((opt) => (
                        <option key={opt.value} value={normalizeRouteValue(opt.value)}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : editingItem ? 'Update Announcement' : 'Create Announcement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminFooterMenuSectionsModule: React.FC = () => {
  const { storeSettings, authUser, showToast } = useShop();

  const companyCode = (storeSettings as { userCompanyCode?: string }).userCompanyCode || INSERT_CONFIG.company_code;
  const locationCode = (storeSettings as { userLocationCode?: string }).userLocationCode || INSERT_CONFIG.location_code;

  const [sections, setSections] = useState<FooterMenuSectionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);

  const [statusOptions, setStatusOptions] = useState<AttributeOption[]>([]);
  const [statusLoading, setStatusLoading] = useState<boolean>(false);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<FooterMenuSectionItem | null>(null);

  const [sectionTitle, setSectionTitle] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter]);

  const loadSections = useCallback(
    async (query: string = '') => {
      setLoading(true);
      try {
        const list = await searchFooterMenuSectionsApi({
          section_title: query.trim(),
          company_code: companyCode,
          location_code: locationCode,
        });
        setSections(list);
      } catch (err) {
        console.error('Failed to load footer menu sections:', err);
        showToast('Load Failed', 'Could not fetch footer menu sections', 'error');
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSections(searchTerm);
    }, 250);

    return () => clearTimeout(timer);
  }, [loadSections, searchTerm]);

  useEffect(() => {
    let isMounted = true;

    const loadStatuses = async () => {
      if (!companyCode) return;
      setStatusLoading(true);
      try {
        const list = await fetchStatusMaster(companyCode);
        if (!isMounted) return;
        setStatusOptions(list);
        if (list.length > 0) {
          setStatus((prev) => prev || list[0].value);
        }
      } catch (err) {
        console.error('Failed to load status master:', err);
        if (isMounted) {
          setStatusOptions([]);
        }
      } finally {
        if (isMounted) {
          setStatusLoading(false);
        }
      }
    };

    loadStatuses();

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const openCreateModal = () => {
    setEditingItem(null);
    setSectionTitle('');
    setDisplayOrder(sections.length + 1);
    setStatus(statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const openEditModal = (item: FooterMenuSectionItem) => {
    setEditingItem(item);
    setSectionTitle(item.section_title);
    setDisplayOrder(item.display_order || 1);
    setStatus(item.status || statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionTitle.trim() || Number(displayOrder) <= 0) {
      showToast('Validation Error', 'Section Title and Display Order (> 0) are required', 'error');
      return;
    }

    setSaving(true);
    try {
      const resolvedStatus = status || statusOptions[0]?.value || '';

      if (editingItem) {
        await updateFooterMenuSectionApi({
          section_id: editingItem.section_id,
          section_title: sectionTitle.trim(),
          display_order: Number(displayOrder) || 1,
          status: resolvedStatus as FooterMenuSectionItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          modified_by: authUser?.id,
        });
        showToast('Updated', 'Footer section updated successfully', 'success');
      } else {
        await insertFooterMenuSectionApi({
          section_title: sectionTitle.trim(),
          display_order: Number(displayOrder) || 1,
          status: resolvedStatus as FooterMenuSectionItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          created_by: authUser?.id,
        });
        showToast('Created', 'New footer section added', 'success');
      }

      setIsModalOpen(false);
      await loadSections();
    } catch (err) {
      console.error('Error saving footer section:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save footer section', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: FooterMenuSectionItem) => {
    const activeVal =
      statusOptions.find((o) => o.value.toLowerCase() === 'active')?.value ||
      statusOptions[0]?.value ||
      item.status;
    const inactiveVal =
      statusOptions.find((o) => o.value.toLowerCase() !== 'active')?.value ||
      statusOptions[1]?.value ||
      item.status;
    const nextStatus =
      item.status.toLowerCase() === activeVal.toLowerCase() ? inactiveVal : activeVal;

    try {
      await updateFooterMenuSectionApi({
        ...item,
        status: nextStatus as FooterMenuSectionItem['status'],
        company_code: companyCode,
        location_code: locationCode,
        modified_by: authUser?.id || 'admin',
      });
      await loadSections();
      showToast('Status Updated', `Section marked as ${nextStatus}`, 'info');
    } catch (err) {
      console.error('Error toggling section status:', err);
      showToast('Update Failed', 'Could not update status', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteFooterMenuSectionApi({
        section_id: id,
        company_code: companyCode,
        location_code: locationCode,
      });
      await loadSections();
      showToast('Deleted', 'Footer section removed', 'info');
    } catch (err) {
      console.error('Error deleting footer section:', err);
      showToast('Delete Failed', 'Could not delete footer section', 'error');
    }
  };

  const filteredSections = sections.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    return item.section_title.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const totalPages = Math.max(1, Math.ceil(filteredSections.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedSections = filteredSections.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search footer section title..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`flex-1 sm:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === 'ALL'
                ? 'bg-pink-600 text-white'
                : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
            >
              ALL
            </button>
            {statusOptions.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setStatusFilter(st.value)}
                className={`flex-1 sm:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === st.value
                  ? 'bg-pink-600 text-white'
                  : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 lg:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Footer Section</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadSections(searchTerm)}
            title="Refresh Footer Sections"
            aria-label="Refresh Footer Sections"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading footer menu sections...
          </div>
        ) : filteredSections.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No footer sections found. Click &quot;New Footer Section&quot; to create one.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-50 dark:bg-slate-800/60 border-b border-pink-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Section ID</th>
                    <th className="py-3 px-4">Section Title</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedSections.map((item) => (
                    <tr key={item.section_id} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                        #{item.display_order}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {item.section_id}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {item.section_title}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${item.status.toLowerCase() === 'active'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                            : 'bg-pink-100 dark:bg-slate-800 text-slate-500'
                            }`}
                        >
                          {item.status}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.section_id)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {filteredSections.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, filteredSections.length)} of {filteredSections.length} sections
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                {editingItem
                  ? `Edit Footer Section #${editingItem.section_id}`
                  : 'Create Footer Menu Section'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold block mb-1">Section Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Customer Care, About YJK, Policies"
                  value={sectionTitle}
                  onChange={(e) => setSectionTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Display Order *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Status *</label>
                  <select
                    required
                    disabled={statusLoading}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {statusLoading && statusOptions.length === 0 ? (
                      <option value="">Loading statuses...</option>
                    ) : (
                      statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : editingItem ? 'Update Section' : 'Create Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminFooterMenuItemsModule: React.FC = () => {
  const { storeSettings, authUser, showToast } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string }).userCompanyCode ||
    INSERT_CONFIG.company_code;
  const locationCode =
    (storeSettings as { userLocationCode?: string }).userLocationCode ||
    INSERT_CONFIG.location_code;

  const [sectionOptions, setSectionOptions] = useState<FooterSectionOption[]>([]);
  const [sections, setSections] = useState<FooterMenuSectionItem[]>([]);
  const [items, setItems] = useState<FooterMenuItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sectionFilter, setSectionFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);

  const [navTypeOptions, setNavTypeOptions] = useState<AttributeOption[]>([]);
  const [linkRouteOptions, setLinkRouteOptions] = useState<AttributeOption[]>([]);
  const [statusOptions, setStatusOptions] = useState<AttributeOption[]>([]);
  const [dropdownsLoading, setDropdownsLoading] = useState<boolean>(false);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<FooterMenuItem | null>(null);

  const [sectionId, setSectionId] = useState<number>(0);
  const [itemText, setItemText] = useState('');
  const [navigationType, setNavigationType] = useState<string>('');
  const [linkRoute, setLinkRoute] = useState('');
  const [routeParamKey, setRouteParamKey] = useState('');
  const [routeParamValue, setRouteParamValue] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [highlightFlag, setHighlightFlag] = useState<boolean>(false);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    setPage(1);
  }, [searchTerm, sectionFilter, statusFilter]);

  const normalizeRouteValue = (rawVal: string) =>
    rawVal.trim().toLowerCase() === 'none' ? '' : rawVal.trim();

  const isRouteNav = navigationType.trim().toUpperCase() === 'ROUTE';
  const isTextNav = navigationType.trim().toUpperCase() === 'TEXT';

  useEffect(() => {
    let isMounted = true;

    const loadDropdownMasters = async () => {
      if (!companyCode || !locationCode) return;
      setDropdownsLoading(true);
      try {
        const [secList, navTypes, routes, statuses] = await Promise.all([
          fetchFooterMenuSectionDropdownApi(companyCode, locationCode),
          fetchNavigationTypeMaster(companyCode),
          fetchLinkRouteMaster(companyCode),
          fetchStatusMaster(companyCode),
        ]);

        if (!isMounted) return;

        setSectionOptions(secList);
        setSections(
          secList.map((s) => ({
            section_id: s.section_id,
            section_title: s.section_title,
            display_order: 1,
            status: 'Active',
          }))
        );
        setNavTypeOptions(navTypes);
        setLinkRouteOptions(routes);
        setStatusOptions(statuses);

        if (navTypes.length > 0) {
          setNavigationType((prev) => prev || navTypes[0].value);
        }
        if (statuses.length > 0) {
          setStatus((prev) => prev || statuses[0].value);
        }
      } catch (err) {
        console.error('Failed to load footer menu item dropdowns:', err);
      } finally {
        if (isMounted) {
          setDropdownsLoading(false);
        }
      }
    };

    loadDropdownMasters();

    return () => {
      isMounted = false;
    };
  }, [companyCode, locationCode]);

  const loadFooterMenuItems = useCallback(
    async (query: string = '') => {
      setLoading(true);
      try {
        const list = await searchFooterMenuItemsApi({
          item_text: query.trim(),
          company_code: companyCode,
          location_code: locationCode,
        });
        setItems(list);
      } catch (err) {
        console.error('Failed to load footer menu items:', err);
        showToast('Load Failed', 'Could not fetch footer menu items', 'error');
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFooterMenuItems(searchTerm);
    }, 250);

    return () => clearTimeout(timer);
  }, [loadFooterMenuItems, searchTerm]);

  const handleNavigationTypeChange = (nextType: string) => {
    setNavigationType(nextType);
    if (nextType.trim().toUpperCase() === 'TEXT') {
      setLinkRoute('');
      setRouteParamKey('');
      setRouteParamValue('');
      setExternalUrl('');
    }
  };

  const openCreateModal = () => {
    const defaultSectionId =
      sectionFilter > 0 ? sectionFilter : sectionOptions[0]?.section_id || 0;
    const defaultNavType = navTypeOptions[0]?.value || '';
    const isDefaultRoute = defaultNavType.trim().toUpperCase() === 'ROUTE';
    const defaultRoute =
      isDefaultRoute && linkRouteOptions[0]?.value
        ? normalizeRouteValue(linkRouteOptions[0].value)
        : '';
    const defaultStatus = statusOptions[0]?.value || '';

    setEditingItem(null);
    setSectionId(defaultSectionId);
    setItemText('');
    setNavigationType(defaultNavType);
    setLinkRoute(defaultRoute);
    setRouteParamKey('');
    setRouteParamValue('');
    setExternalUrl('');
    setDisplayOrder(items.filter((i) => i.section_id === defaultSectionId).length + 1);
    setHighlightFlag(false);
    setStatus(defaultStatus);
    setIsModalOpen(true);
  };

  const openEditModal = (item: FooterMenuItem) => {
    const matchedNav =
      navTypeOptions.find(
        (opt) => opt.value.toLowerCase() === String(item.navigation_type || '').toLowerCase()
      )?.value ||
      item.navigation_type ||
      navTypeOptions[0]?.value ||
      '';

    setEditingItem(item);
    setSectionId(item.section_id);
    setItemText(item.item_text);
    setNavigationType(matchedNav);
    setLinkRoute(normalizeRouteValue(item.link_route || ''));
    setRouteParamKey(item.route_param_key || '');
    setRouteParamValue(item.route_param_value || '');
    setExternalUrl(item.external_url || '');
    setDisplayOrder(item.display_order || 1);
    setHighlightFlag(Boolean(item.highlight_flag));
    setStatus(item.status || statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionId || Number(sectionId) <= 0) {
      showToast('Validation Error', 'Please select a Footer Section', 'error');
      return;
    }
    if (!itemText.trim() || Number(displayOrder) <= 0) {
      showToast('Validation Error', 'Item Text and Display Order (> 0) are required', 'error');
      return;
    }

    setSaving(true);
    try {
      const resolvedNavType = navigationType || navTypeOptions[0]?.value || '';
      const shouldSaveRoute = resolvedNavType.trim().toUpperCase() === 'ROUTE';
      const resolvedStatus = status || statusOptions[0]?.value || '';

      if (editingItem) {
        await updateFooterMenuItemApi({
          menu_item_id: editingItem.menu_item_id,
          section_id: Number(sectionId),
          item_text: itemText.trim(),
          navigation_type: resolvedNavType as FooterMenuItem['navigation_type'],
          link_route: shouldSaveRoute ? normalizeRouteValue(linkRoute) : '',
          route_param_key: shouldSaveRoute ? routeParamKey.trim() : '',
          route_param_value: shouldSaveRoute ? routeParamValue.trim() : '',
          external_url: '',
          display_order: Number(displayOrder) || 1,
          highlight_flag: highlightFlag,
          status: resolvedStatus as FooterMenuItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          modified_by: authUser?.id,
        });
        showToast('Updated', 'Footer menu item updated successfully', 'success');
      } else {
        await insertFooterMenuItemApi({
          section_id: Number(sectionId),
          item_text: itemText.trim(),
          navigation_type: resolvedNavType as FooterMenuItem['navigation_type'],
          link_route: shouldSaveRoute ? normalizeRouteValue(linkRoute) : '',
          route_param_key: shouldSaveRoute ? routeParamKey.trim() : '',
          route_param_value: shouldSaveRoute ? routeParamValue.trim() : '',
          external_url: '',
          display_order: Number(displayOrder) || 1,
          highlight_flag: highlightFlag,
          status: resolvedStatus as FooterMenuItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          created_by: authUser?.id,
        });
        showToast('Created', 'New footer menu item added', 'success');
      }

      setIsModalOpen(false);
      await loadFooterMenuItems(searchTerm);
    } catch (err) {
      console.error('Error saving footer menu item:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save footer menu item', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: FooterMenuItem) => {
    const activeVal =
      statusOptions.find((o) => o.value.toLowerCase() === 'active')?.value ||
      statusOptions[0]?.value ||
      item.status;
    const inactiveVal =
      statusOptions.find((o) => o.value.toLowerCase() !== 'active')?.value ||
      statusOptions[1]?.value ||
      item.status;
    const nextStatus =
      item.status.toLowerCase() === activeVal.toLowerCase() ? inactiveVal : activeVal;

    try {
      await updateFooterMenuItemApi({
        ...item,
        status: nextStatus as FooterMenuItem['status'],
        company_code: companyCode,
        location_code: locationCode,
        modified_by: authUser?.id || 'admin',
      });
      await loadFooterMenuItems(searchTerm);
      showToast('Status Updated', `Item marked as ${nextStatus}`, 'info');
    } catch (err) {
      console.error('Error toggling item status:', err);
      showToast('Update Failed', 'Could not update status', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteFooterMenuItemApi({
        menu_item_id: id,
        company_code: companyCode,
        location_code: locationCode,
      });
      await loadFooterMenuItems(searchTerm);
      showToast('Deleted', 'Footer menu item removed', 'info');
    } catch (err) {
      console.error('Error deleting footer menu item:', err);
      showToast('Delete Failed', 'Could not delete footer menu item', 'error');
    }
  };

  const sectionNameMap = new Map<number, string>(
    sectionOptions.map((s) => [s.section_id, s.section_title])
  );

  const filteredItems = items.filter((item) => {
    if (sectionFilter > 0 && item.section_id !== sectionFilter) return false;
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const secTitle = (item.section_title || sectionNameMap.get(item.section_id) || '').toLowerCase();
    return (
      item.item_text.toLowerCase().includes(q) ||
      secTitle.includes(q) ||
      item.link_route.toLowerCase().includes(q) ||
      item.external_url.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 flex-1">
            <div className="relative lg:flex-1 lg:min-w-[200px] lg:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search link label, section, or route..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <select
              disabled={dropdownsLoading}
              value={sectionFilter}
              onChange={(e) => setSectionFilter(Number(e.target.value))}
              className="w-full lg:w-auto px-3 py-2 rounded-xl  bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value={0}>All Sections ({sectionOptions.length})</option>
              {sectionOptions.map((sec) => (
                <option key={sec.section_id} value={sec.section_id}>
                  {sec.section_title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`flex-1 lg:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === 'ALL'
                  ? 'bg-pink-600 text-white'
                  : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
            >
              ALL
            </button>
            {statusOptions.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setStatusFilter(st.value)}
                className={`flex-1 lg:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === st.value
                    ? 'bg-pink-600 text-white'
                    : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full xl:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 xl:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Footer Item</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadFooterMenuItems(searchTerm)}
            title="Refresh Footer Items"
            aria-label="Refresh Footer Items"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading footer menu items...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No footer menu items found. Click &quot;New Footer Item&quot; to add one.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-50 dark:bg-slate-800/60 border-b border-pink-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Section</th>
                    <th className="py-3 px-4">Item Text</th>
                    <th className="py-3 px-4">Navigation</th>
                    <th className="py-3 px-4">Destination / Params</th>
                    <th className="py-3 px-4">Highlight</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedItems.map((item) => {
                    const secLabel =
                      item.section_title ||
                      sectionNameMap.get(item.section_id) ||
                      `Section #${item.section_id}`;
                    const isItemRoute =
                      String(item.navigation_type || '').trim().toUpperCase() === 'ROUTE';

                    return (
                      <tr
                        key={item.menu_item_id}
                        className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                          #{item.display_order}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-pink-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                            {secLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                          {item.item_text}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${isItemRoute
                                ? 'bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-400'
                                : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                          >
                            {item.navigation_type}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                          {isItemRoute
                            ? `/${item.link_route || ''}${item.route_param_key
                              ? `?${item.route_param_key}=${item.route_param_value}`
                              : ''
                            }`
                            : 'Static Text'}
                        </td>
                        <td className="py-3 px-4">
                          {item.highlight_flag ? (
                            <span className="px-2 py-0.5 rounded bg-pink-600 text-white text-[10px] font-bold">
                              Highlighted
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Normal</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(item)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${item.status.toLowerCase() === 'active'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                                : 'bg-pink-100 dark:bg-slate-800 text-slate-500'
                              }`}
                          >
                            {item.status}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.menu_item_id)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {filteredItems.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, filteredItems.length)} of {filteredItems.length} items
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                {editingItem
                  ? `Edit Footer Item #${editingItem.menu_item_id}`
                  : 'Create Footer Menu Item'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Footer Section*</label>
                  <select
                    required
                    disabled={dropdownsLoading}
                    value={sectionId}
                    onChange={(e) => setSectionId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    <option value={0}>
                      {dropdownsLoading ? 'Loading sections...' : '-- Select Section --'}
                    </option>
                    {sectionOptions.map((sec) => (
                      <option key={sec.section_id} value={sec.section_id}>
                        {sec.section_title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Item Text (Link Label)*</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Track Your Order, Return Policy"
                    value={itemText}
                    onChange={(e) => setItemText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Navigation Type*</label>
                  <select
                    required
                    disabled={dropdownsLoading}
                    value={navigationType}
                    onChange={(e) => handleNavigationTypeChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {dropdownsLoading && navTypeOptions.length === 0 ? (
                      <option value="">Loading types...</option>
                    ) : (
                      navTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Display Order*</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Status*</label>
                  <select
                    required
                    disabled={dropdownsLoading}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {dropdownsLoading && statusOptions.length === 0 ? (
                      <option value="">Loading statuses...</option>
                    ) : (
                      statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {isRouteNav ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Link Route</label>
                    <select
                      disabled={dropdownsLoading}
                      value={linkRoute}
                      onChange={(e) => setLinkRoute(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                    >
                      {dropdownsLoading && linkRouteOptions.length === 0 ? (
                        <option value="">Loading routes...</option>
                      ) : (
                        linkRouteOptions.map((opt) => (
                          <option key={opt.value} value={normalizeRouteValue(opt.value)}>
                            {opt.label}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1">Route Param Key</label>
                    <input
                      type="text"
                      placeholder="e.g. cat, q, mode"
                      value={routeParamKey}
                      onChange={(e) => setRouteParamKey(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono"
                    />
                  </div>

                  <div>
                    <label className="font-semibold block mb-1">Route Param Value</label>
                    <input
                      type="text"
                      placeholder="e.g. Electronics"
                      value={routeParamValue}
                      onChange={(e) => setRouteParamValue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                    />
                  </div>
                </div>
              ) : isTextNav ? (
                <div className="px-3 py-2.5 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 text-[11px] text-slate-500">
                  Navigation Type is <span className="font-mono font-bold">TEXT</span> — this item will render as plain text without a route.
                </div>
              ) : null}

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={highlightFlag}
                  onChange={(e) => setHighlightFlag(e.target.checked)}
                  className="rounded border-pink-200 text-pink-600 focus:ring-pink-500"
                />
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Highlight this menu link (Featured badge / accent styling)
                </span>
              </label>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : editingItem ? 'Update Item' : 'Create Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminFooterTrustPillarsModule: React.FC = () => {
  const { storeSettings, authUser, showToast } = useShop();

  const companyCode =
    (storeSettings as { companyCode?: string; company_code?: string }).companyCode ||
    (storeSettings as { companyCode?: string; company_code?: string }).company_code ||
    'YJKT';
  const locationCode =
    (storeSettings as { locationCode?: string; location_code?: string }).locationCode ||
    (storeSettings as { locationCode?: string; location_code?: string }).location_code ||
    'PON001';

  const [pillars, setPillars] = useState<FooterTrustPillarItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);

  const [iconOptions, setIconOptions] = useState<AttributeOption[]>([]);
  const [statusOptions, setStatusOptions] = useState<AttributeOption[]>([]);
  const [mastersLoading, setMastersLoading] = useState<boolean>(false);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<FooterTrustPillarItem | null>(null);

  const [iconName, setIconName] = useState<string>('');
  const [pillarTitle, setPillarTitle] = useState('');
  const [pillarDescription, setPillarDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter]);

  useEffect(() => {
    let isMounted = true;

    const loadMasterDropdowns = async () => {
      if (!companyCode) return;
      setMastersLoading(true);
      try {
        const [icons, statuses] = await Promise.all([
          fetchIconNameMaster(companyCode),
          fetchStatusMaster(companyCode),
        ]);

        if (!isMounted) return;

        setIconOptions(icons);
        setStatusOptions(statuses);

        if (icons.length > 0) {
          setIconName((prev) => prev || icons[0].value);
        }
        if (statuses.length > 0) {
          setStatus((prev) => prev || statuses[0].value);
        }
      } catch (err) {
        console.error('Failed to load trust pillar dropdowns:', err);
      } finally {
        if (isMounted) {
          setMastersLoading(false);
        }
      }
    };

    loadMasterDropdowns();

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const loadPillars = useCallback(
    async (query: string = '') => {
      setLoading(true);
      try {
        const list = await searchFooterTrustPillarsApi({
          pillar_description: query.trim(),
          company_code: companyCode,
          location_code: locationCode,
        });
        setPillars(list);
      } catch (err) {
        console.error('Failed to load footer trust pillars:', err);
        showToast('Load Failed', 'Could not fetch footer trust pillars', 'error');
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPillars(searchTerm);
    }, 250);

    return () => clearTimeout(timer);
  }, [loadPillars, searchTerm]);

  const openCreateModal = () => {
    setEditingItem(null);
    setIconName(iconOptions[0]?.value || '');
    setPillarTitle('');
    setPillarDescription('');
    setDisplayOrder(pillars.length + 1);
    setStatus(statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const openEditModal = (item: FooterTrustPillarItem) => {
    setEditingItem(item);
    setIconName(item.icon_name || iconOptions[0]?.value || '');
    setPillarTitle(item.pillar_title);
    setPillarDescription(item.pillar_description);
    setDisplayOrder(item.display_order || 1);
    setStatus(item.status || statusOptions[0]?.value || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !iconName.trim() ||
      !pillarTitle.trim() ||
      !pillarDescription.trim() ||
      Number(displayOrder) <= 0
    ) {
      showToast(
        'Validation Error',
        'Icon Name, Title, Description, and Display Order (> 0) are required',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const resolvedStatus = status || statusOptions[0]?.value || '';

      if (editingItem) {
        await updateFooterTrustPillarApi({
          trust_pillar_id: editingItem.trust_pillar_id,
          icon_name: iconName.trim(),
          pillar_title: pillarTitle.trim(),
          pillar_description: pillarDescription.trim(),
          display_order: Number(displayOrder) || 1,
          status: resolvedStatus as FooterTrustPillarItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          modified_by: authUser?.id || 'admin',
        });
        showToast('Updated', 'Footer trust pillar updated successfully', 'success');
      } else {
        await insertFooterTrustPillarApi({
          icon_name: iconName.trim(),
          pillar_title: pillarTitle.trim(),
          pillar_description: pillarDescription.trim(),
          display_order: Number(displayOrder) || 1,
          status: resolvedStatus as FooterTrustPillarItem['status'],
          company_code: companyCode,
          location_code: locationCode,
          created_by: authUser?.id || 'admin',
        });
        showToast('Created', 'New footer trust pillar added', 'success');
      }

      setIsModalOpen(false);
      await loadPillars();
    } catch (err) {
      console.error('Error saving footer trust pillar:', err);
      showToast(
        'Save Failed',
        (err as Error).message || 'Could not save footer trust pillar',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: FooterTrustPillarItem) => {
    const activeVal =
      statusOptions.find((o) => o.value.toLowerCase() === 'active')?.value ||
      statusOptions[0]?.value ||
      item.status;
    const inactiveVal =
      statusOptions.find((o) => o.value.toLowerCase() !== 'active')?.value ||
      statusOptions[1]?.value ||
      item.status;
    const nextStatus =
      item.status.toLowerCase() === activeVal.toLowerCase() ? inactiveVal : activeVal;

    try {
      await updateFooterTrustPillarApi({
        ...item,
        status: nextStatus as FooterTrustPillarItem['status'],
        company_code: companyCode,
        location_code: locationCode,
        modified_by: authUser?.id || 'admin',
      });
      await loadPillars();
      showToast('Status Updated', `Trust pillar marked as ${nextStatus}`, 'info');
    } catch (err) {
      console.error('Error toggling trust pillar status:', err);
      showToast('Update Failed', 'Could not update status', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this footer trust pillar?')) return;
    try {
      await deleteFooterTrustPillarApi({
        trust_pillar_id: id,
        company_code: companyCode,
        location_code: locationCode,
      });
      await loadPillars();
      showToast('Deleted', 'Footer trust pillar removed', 'info');
    } catch (err) {
      console.error('Error deleting footer trust pillar:', err);
      showToast('Delete Failed', 'Could not delete footer trust pillar', 'error');
    }
  };

  const filteredPillars = pillars.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.pillar_title.toLowerCase().includes(q) ||
      item.pillar_description.toLowerCase().includes(q) ||
      item.icon_name.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredPillars.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedPillars = filteredPillars.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title, description, or icon name..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`flex-1 sm:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === 'ALL'
                  ? 'bg-pink-600 text-white'
                  : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
            >
              ALL
            </button>
            {statusOptions.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setStatusFilter(st.value)}
                className={`flex-1 sm:flex-initial text-center px-3 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${statusFilter === st.value
                    ? 'bg-pink-600 text-white'
                    : 'bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 lg:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Trust Pillar</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadPillars(searchTerm)}
            title="Refresh Trust Pillars"
            aria-label="Refresh Trust Pillars"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading footer trust pillars...
          </div>
        ) : filteredPillars.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No trust pillars found. Click &quot;New Trust Pillar&quot; to create one.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-50 dark:bg-slate-800/60 border-b border-pink-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Icon Name</th>
                    <th className="py-3 px-4">Pillar Title</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedPillars.map((item) => (
                    <tr
                      key={item.trust_pillar_id}
                      className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                        #{item.display_order}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-400 font-mono font-bold text-[11px]">
                          {item.icon_name}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {item.pillar_title}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-md">
                        {item.pillar_description}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${item.status.toLowerCase() === 'active'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                              : 'bg-pink-100 dark:bg-slate-800 text-slate-500'
                            }`}
                        >
                          {item.status}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.trust_pillar_id)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {filteredPillars.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, filteredPillars.length)} of {filteredPillars.length} pillars
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                {editingItem
                  ? `Edit Trust Pillar #${editingItem.trust_pillar_id}`
                  : 'Create Footer Trust Pillar'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Icon Name *</label>
                  <select
                    required
                    disabled={mastersLoading}
                    value={iconName}
                    onChange={(e) => setIconName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono"
                  >
                    {mastersLoading && iconOptions.length === 0 ? (
                      <option value="">Loading icons...</option>
                    ) : (
                      iconOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Display Order *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Status *</label>
                  <select
                    required
                    disabled={mastersLoading}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {mastersLoading && statusOptions.length === 0 ? (
                      <option value="">Loading statuses...</option>
                    ) : (
                      statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Pillar Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 100% Authentic Luxury"
                  value={pillarTitle}
                  onChange={(e) => setPillarTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Pillar Description *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Direct-sourced from authorized ateliers with verified provenance"
                  value={pillarDescription}
                  onChange={(e) => setPillarDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : editingItem ? 'Update Pillar' : 'Create Pillar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminFaqsModule: React.FC = () => {
  const { storeSettings, authUser, showToast } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string; company_code?: string })
      ?.userCompanyCode ||
    (storeSettings as { companyCode?: string; company_code?: string })?.companyCode ||
    (storeSettings as { company_code?: string })?.company_code ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string; location_code?: string })
      ?.userLocationCode ||
    (storeSettings as { locationCode?: string; location_code?: string })?.locationCode ||
    (storeSettings as { location_code?: string })?.location_code ||
    INSERT_CONFIG.location_code;

  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<FaqItem | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const prevCategoryRef = useRef<string>('ALL');

  const [categoryOptions, setCategoryOptions] = useState<AttributeOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(false);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<FaqItem | null>(null);

  const [faqCategory, setFaqCategory] = useState<string>('');
  const [questionText, setQuestionText] = useState<string>('');
  const [answerText, setAnswerText] = useState<string>('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [isActive, setIsActive] = useState<boolean>(true);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, categoryFilter]);

  useEffect(() => {
    if (!companyCode) return;
    let isMounted = true;
    setCategoriesLoading(true);
    fetchFaqCategoryMaster(companyCode)
      .then((list) => {
        if (!isMounted) return;
        setCategoryOptions(list);
        if (list.length > 0) {
          setFaqCategory((prev) => prev || list[0].value);
        }
      })
      .catch((err) => {
        console.error('Failed to load FAQ categories:', err);
      })
      .finally(() => {
        if (isMounted) setCategoriesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const runFaqSearch = useCallback(
    async (searchText: string, categoryVal: string) => {
      if (!companyCode || !locationCode) return;
      setLoading(true);
      try {
        const list = await searchFaqsApi({
          search_text: searchText.trim(),
          faq_category: categoryVal === 'ALL' ? '' : categoryVal,
          company_code: companyCode,
          location_code: locationCode,
        });
        setFaqs(list);
      } catch (err) {
        console.error('Failed to search FAQs:', err);
        showToast('Load Failed', 'Could not fetch FAQ entries', 'error');
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, showToast]
  );

  // Instant backend fetch on mount or category dropdown change; 250ms debounce while typing
  useEffect(() => {
    const categoryChanged = prevCategoryRef.current !== categoryFilter;
    prevCategoryRef.current = categoryFilter;
    const delay = categoryChanged || !searchTerm.trim() ? 0 : 250;

    const timer = setTimeout(() => {
      runFaqSearch(searchTerm, categoryFilter);
    }, delay);

    return () => clearTimeout(timer);
  }, [searchTerm, categoryFilter, runFaqSearch]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFaqCategory(categoryOptions[0]?.value || '');
    setQuestionText('');
    setAnswerText('');
    setDisplayOrder(faqs.length + 1);
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (item: FaqItem) => {
    setEditingItem(item);
    setFaqCategory(item.faq_category || categoryOptions[0]?.value || '');
    setQuestionText(item.question_text);
    setAnswerText(item.answer_text);
    setDisplayOrder(item.display_order || 1);
    setIsActive(Boolean(item.is_active));
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !faqCategory.trim() ||
      !questionText.trim() ||
      !answerText.trim() ||
      Number(displayOrder) <= 0
    ) {
      showToast(
        'Validation Error',
        'Category, Question, Answer, and Display Order (> 0) are required',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const actor = String(authUser?.id || 'ADMIN');

      if (editingItem) {
        const res = await updateFaqApi({
          faq_id: editingItem.faq_id,
          faq_category: faqCategory.trim(),
          question_text: questionText.trim(),
          answer_text: answerText.trim(),
          display_order: Number(displayOrder) || 1,
          is_active: isActive ? 1 : 0,
          company_code: companyCode,
          location_code: locationCode,
          modified_by: actor,
        });

        if (!res.success) {
          showToast('Update Failed', res.message || 'Could not update FAQ', 'error');
          return;
        }
        showToast('FAQ Updated', `Saved changes to ${editingItem.faq_id}`, 'success');
      } else {
        const res = await insertFaqApi({
          faq_category: faqCategory.trim(),
          question_text: questionText.trim(),
          answer_text: answerText.trim(),
          display_order: Number(displayOrder) || 1,
          is_active: isActive ? 1 : 0,
          company_code: companyCode,
          location_code: locationCode,
          created_by: actor,
        });

        if (!res.success) {
          showToast('Create Failed', res.message || 'Could not create FAQ', 'error');
          return;
        }
        showToast('FAQ Created', 'New FAQ added successfully', 'success');
      }

      setIsModalOpen(false);
      await runFaqSearch(searchTerm, categoryFilter);
    } catch (err) {
      console.error('Error saving FAQ:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save FAQ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: FaqItem) => {
    const nextActive = !item.is_active;
    try {
      const res = await updateFaqApi({
        faq_id: item.faq_id,
        faq_category: item.faq_category,
        question_text: item.question_text,
        answer_text: item.answer_text,
        display_order: item.display_order || 1,
        is_active: nextActive ? 1 : 0,
        company_code: companyCode,
        location_code: locationCode,
        modified_by: String(authUser?.id || 'ADMIN'),
      });

      if (!res.success) {
        showToast('Update Failed', res.message || 'Could not update FAQ status', 'error');
        return;
      }

      showToast('Status Updated', `FAQ marked as ${nextActive ? 'Active' : 'Inactive'}`, 'info');
      await runFaqSearch(searchTerm, categoryFilter);
    } catch (err) {
      console.error('Error toggling FAQ status:', err);
      showToast('Update Failed', (err as Error).message || 'Could not update status', 'error');
    }
  };

  const handleDelete = async (item: FaqItem) => {
    if (deletingId === item.faq_id) return;
    setDeletingId(item.faq_id);
    try {
      const res = await deleteFaqApi({
        faq_id: item.faq_id,
        company_code: companyCode,
        location_code: locationCode,
      });

      if (!res.success) {
        showToast('Delete Failed', res.message || 'Could not delete FAQ', 'error');
        return;
      }

      showToast('Deleted', `FAQ ${item.faq_id} removed`, 'info');
      await runFaqSearch(searchTerm, categoryFilter);
    } catch (err) {
      console.error('Error deleting FAQ:', err);
      showToast('Delete Error', (err as Error).message || 'Could not delete FAQ', 'error');
    } finally {
      setDeletingId(null);
      setConfirmDeleteItem(null);
    }
  };

  const filteredFaqs = faqs;
  const totalPages = Math.max(1, Math.ceil(filteredFaqs.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedFaqs = filteredFaqs.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 flex-1">
          <div className="relative lg:flex-1 lg:min-w-[220px] lg:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search FAQ ID, category, question, answer, or status..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs outline-none focus:border-pink-500"
            />
          </div>

          <select
            disabled={categoriesLoading && categoryOptions.length === 0}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full lg:w-auto px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <option value="ALL">All Categories ({faqs.length})</option>
            {categoryOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 lg:flex-initial justify-center px-4 py-2 rounded-xl border-pink-200 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New FAQ</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => runFaqSearch(searchTerm, categoryFilter)}
            title="Refresh FAQs"
            aria-label="Refresh FAQs"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-pink-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {loading && faqs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
            <span>Loading FAQs...</span>
          </div>
        ) : filteredFaqs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No FAQs found. Click &quot;New FAQ&quot; to add one.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-50 dark:bg-slate-800/60 border-b border-pink-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">FAQ ID & Category</th>
                    <th className="py-3 px-4">Question & Answer</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedFaqs.map((item) => (
                    <tr
                      key={item.faq_id}
                      className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                        #{item.display_order}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-pink-600 dark:text-pink-400">
                          {item.faq_id}
                        </div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-400 font-bold text-[10px]">
                          {item.faq_category}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-lg">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {item.question_text}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                          {item.answer_text}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                            item.is_active
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                              : 'bg-pink-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {item.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer"
                            title="Edit FAQ"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.faq_id}
                            onClick={() => setConfirmDeleteItem(item)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                            title="Delete FAQ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {filteredFaqs.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, filteredFaqs.length)} of {filteredFaqs.length} FAQs
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit FAQ Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 font-display">
                <HelpCircle className="w-4 h-4 text-pink-600" />
                {editingItem ? `Edit FAQ: ${editingItem.faq_id}` : 'Create FAQ'}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">FAQ Category *</label>
                  <select
                    required
                    disabled={saving || categoriesLoading}
                    value={faqCategory}
                    onChange={(e) => setFaqCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {categoriesLoading && categoryOptions.length === 0 ? (
                      <option value="">Loading categories...</option>
                    ) : categoryOptions.length === 0 ? (
                      <option value="">No FAQ categories configured</option>
                    ) : (
                      <>
                        {faqCategory &&
                          !categoryOptions.some((opt) => opt.value === faqCategory) && (
                            <option value={faqCategory}>{faqCategory}</option>
                          )}
                        {categoryOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Display Order *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    disabled={saving}
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Question *</label>
                <input
                  type="text"
                  required
                  disabled={saving}
                  placeholder="e.g. How can I track my order?"
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Answer *</label>
                <textarea
                  rows={4}
                  required
                  disabled={saving}
                  placeholder="Enter clear, concise answer for customers..."
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 cursor-pointer select-none">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white block">
                    Active
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Publish this FAQ on the customer storefront
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-pink-600 rounded cursor-pointer"
                />
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : editingItem ? 'Update FAQ' : 'Create FAQ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Toast */}
      {confirmDeleteItem && (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="fixed bottom-4 sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[70] sm:w-full sm:max-w-sm bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl shadow-2xl p-4 text-xs"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white">Confirm Delete FAQ</h4>
                <button
                  type="button"
                  disabled={deletingId === confirmDeleteItem.faq_id}
                  onClick={() => setConfirmDeleteItem(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer disabled:opacity-50"
                  aria-label="Close confirmation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Delete FAQ{' '}
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {confirmDeleteItem.faq_id}
                </span>
                ?
              </p>

              <div className="flex items-center justify-end gap-2 pt-2.5">
                <button
                  type="button"
                  disabled={deletingId === confirmDeleteItem.faq_id}
                  onClick={() => setConfirmDeleteItem(null)}
                  className="px-3 py-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-pink-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingId === confirmDeleteItem.faq_id}
                  onClick={() => handleDelete(confirmDeleteItem)}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {deletingId === confirmDeleteItem.faq_id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <span>Delete</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};