//AdminCommerceModules.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useShop } from '../../context/ShopContext';
import { ProductImage } from '../../components/Common/ProductImage';
import { Search, Eye, EyeOff, Edit, X, Plus, Trash2, Tag, Sparkles, Image as ImageIcon, ShieldAlert, CheckCircle2, Users, Upload, Pencil, RefreshCw, Loader2 } from 'lucide-react';
import { INSERT_CONFIG } from '../../config/insertConfig';
import { Order, OrderStatus, Banner, CartItem, Address } from '../../types';
import { getHeroBannersApi, insertHeroBannerApi, deleteHeroBannerApi, } from '../../services/heroBannerService';
import { getOfferCampaignsApi, insertOfferCampaignApi, updateOfferCampaignApi, deleteOfferCampaignApi, OfferCampaignItem, } from '../../services/offerCampaignService';
import {
  fetchOrderStatusMaster,
  fetchDiscountTypeMaster,
  fetchLoyaltyTierMaster,
  fetchCampaignTypeMaster,
  OrderStatusOption,
  AttributeOption,
} from '../../services/attributeMasterService';
import { searchOrdersApi } from '../../services/orderService';
import { fetchEcommerceCustomersApi, searchEcommerceCustomersApi, updateECMembershipTierApi, EcommerceCustomerItem } from '../../services/customerService';
import {
  fetchCodeGenerationApi,
  CodeGenerationType,
} from '../../services/numberSeriesService';
import { TablePagination } from './TablePagination';

const PRODUCTS_PER_PAGE = 10;

export const AdminOrdersModule: React.FC = () => {
  const {
    allProducts,
    addresses,
    storeSettings,
    adminUpdateOrderStatus,
    formatPrice,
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

  const [orderStatusOptions, setOrderStatusOptions] = useState<OrderStatusOption[]>([]);
  const [displayedOrders, setDisplayedOrders] = useState<Order[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(PRODUCTS_PER_PAGE);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [draftStatuses, setDraftStatuses] = useState<Record<string, OrderStatus>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // 1. Fetch order status options ONLY when the Admin Orders section opens
  useEffect(() => {
    if (!companyCode) return;

    let isMounted = true;
    fetchOrderStatusMaster(companyCode)
      .then((list) => {
        if (isMounted) setOrderStatusOptions(list);
      })
      .catch((err) => {
        console.error('Failed to load order status master:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  // 2. Backend live search function for order_id, customer & status
  const runOrderSearch = useCallback(
    async (searchText: string, statusVal: string) => {
      if (!companyCode || !locationCode) return;

      setIsSearching(true);
      try {
        const res = await searchOrdersApi({
          search_text: searchText.trim(),
          order_status: statusVal === 'All' ? '' : statusVal,
          company_code: companyCode,
          location_code: locationCode,
        });

        if (!res.success) {
          setDisplayedOrders([]);
          return;
        }

        const detailsByOrderId = new Map<string, Record<string, unknown>[]>();
        for (const d of res.details || []) {
          const oid = String(d.order_id || '').trim();
          if (!oid) continue;
          const arr = detailsByOrderId.get(oid) || [];
          arr.push(d);
          detailsByOrderId.set(oid, arr);
        }

        const mapped: Order[] = (res.headers || []).map((h) => {
          const oid = String(h.order_id || '').trim();
          const rawDate = h.order_date ? String(h.order_date) : '';
          const formattedDate = rawDate ? rawDate.replace('T', ' ').slice(0, 16) : '';
          const status = (String(h.order_status || 'Order Placed').trim() ||
            'Order Placed') as OrderStatus;

          const addrId = String(h.delivery_address_id || '').trim();
          const matchedAddr = addresses.find((a) => a.id === addrId);
          const deliveryAddress: Address = matchedAddr || {
            id: addrId,
            name: String(h.recipient_name || 'Customer').trim(),
            phone: String(h.recipient_phone || '').trim(),
            addressLine: '',
            locality: '',
            city: '',
            state: '',
            pincode: '',
            type: 'Home',
            isDefault: false,
          };

          const rawItems = detailsByOrderId.get(oid) || [];
          const items: CartItem[] = rawItems.map((d) => {
            const pid = String(d.product_id || '').trim();
            const matchedProd = allProducts.find(
              (p) => p.id.toLowerCase() === pid.toLowerCase()
            );
            const sellingPrice = Number(d.unit_selling_price) || matchedProd?.price || 0;
            const origPrice =
              Number(d.unit_original_price) || matchedProd?.originalPrice || sellingPrice;

            return {
              product: matchedProd
                ? { ...matchedProd, price: sellingPrice, originalPrice: origPrice }
                : {
                  id: pid,
                  title: String(d.product_title || pid).trim(),
                  brand: String(d.brand_name || '').trim(),
                  category: '',
                  subcategory: '',
                  price: sellingPrice,
                  originalPrice: origPrice,
                  discount: 0,
                  rating: 4.8,
                  reviewsCount: 0,
                  inStock: true,
                  stockCount: 1,
                  image: '',
                  gallery: [],
                  description: '',
                  highlights: [],
                  specs: {},
                  tags: [],
                },
              quantity: Number(d.product_quantity) || 1,
              selectedColor: String(d.selected_color || '').trim() || undefined,
              selectedSize: String(d.selected_size || '').trim() || undefined,
              selectedStorage: String(d.selected_storage || '').trim() || undefined,
            };
          });

          const orderUserId = String(h.user_id || '').trim();
          const orderModifiedBy = String(h.modified_by || '').trim();
          const isCancelledByUser =
            h.is_cancelled_by_user === true ||
            h.is_cancelled_by_user === 1 ||
            (status.toLowerCase() === 'cancelled' &&
              ((orderUserId !== '' &&
                orderModifiedBy.toLowerCase() === orderUserId.toLowerCase()) ||
                orderModifiedBy.toLowerCase() === 'customer'));

          return {
            id: oid,
            orderNumber: String(h.order_number || oid).trim(),
            date: formattedDate,
            items,
            subtotal: Number(h.subtotal_amount) || 0,
            discount: Number(h.product_discount) || 0,
            couponDiscount: Number(h.coupon_discount) || 0,
            shipping: Number(h.shipping_fee) || 0,
            tax: Number(h.tax_amount) || 0,
            totalAmount: Number(h.total_amount) || 0,
            deliveryAddress,
            deliverySpeed: String(h.delivery_speed || 'Standard').trim() as Order['deliverySpeed'],
            paymentMethod: String(h.payment_method || '').trim(),
            paymentStatus: String(h.payment_status || 'Pending').trim() as Order['paymentStatus'],
            status,
            estimatedDelivery: String(h.estimated_delivery || '').trim(),
            trackingSteps: [],
            userId: orderUserId,
            modifiedBy: orderModifiedBy,
            isCancelledByUser,
          };
        });

        setDisplayedOrders(mapped);
      } catch (err) {
        console.error('Error searching orders:', err);
      } finally {
        setIsSearching(false);
      }
    },
    [companyCode, locationCode, allProducts, addresses]
  );

  // Trigger backend search on mount or status dropdown change
  useEffect(() => {
    setPage(1);
    runOrderSearch(search, statusFilter);
  }, [statusFilter, runOrderSearch]);

  const handleStatusUpdate = async (ord: Order) => {
  const nextStatus = draftStatuses[ord.id] ?? ord.status;
  if (ord.isCancelledByUser || nextStatus === ord.status || updatingOrderId === ord.id) {
    return;
  }

  setUpdatingOrderId(ord.id);
  try {
    await adminUpdateOrderStatus(ord.id, nextStatus);
    setDraftStatuses((prev) => {
      const next = { ...prev };
      delete next[ord.id];
      return next;
    });
    await runOrderSearch(search, statusFilter);
  } finally {
    setUpdatingOrderId(null);
  }
};

  const activeSelectedOrder = selectedOrder
    ? displayedOrders.find((o) => o.id === selectedOrder.id) || selectedOrder
    : null;

  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(displayedOrders.length / safePageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = displayedOrders.slice(
    (safePage - 1) * safePageSize,
    safePage * safePageSize
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:flex-1 md:max-w-sm flex items-stretch rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setPage(1);
                runOrderSearch(search, statusFilter);
              }
            }}
            placeholder="Search order ID, order #, or customer..."
            className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setPage(1);
              runOrderSearch(search, statusFilter);
            }}
            title="Search Orders"
            aria-label="Search Orders"
            className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 md:flex-initial px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold"
          >
            <option value="All">All Order Statuses ({displayedOrders.length})</option>
            {!orderStatusOptions.some((opt) => opt.value === 'Order Placed') && (
              <option value="Order Placed">Order Placed</option>
            )}
            {orderStatusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={isSearching}
            onClick={() => runOrderSearch(search, statusFilter)}
            title="Refresh Orders"
            aria-label="Refresh Orders"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isSearching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {isSearching && displayedOrders.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
            <span>Loading orders...</span>
          </div>
        ) : displayedOrders.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No matching orders found.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Order ID / #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Date & Speed</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Live Status Transition</th>
                    <th className="py-3 px-4 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
                  {paginatedOrders.map((ord) => {
                  const currentDraftStatus = draftStatuses[ord.id] ?? ord.status;
                  const hasStatusChanged = currentDraftStatus !== ord.status;
                  const isUpdating = updatingOrderId === ord.id;
                                  
                  return (
                    <tr key={ord.id} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold text-pink-600 dark:text-pink-400">
                          {ord.id}
                        </div>
                        <div className="text-[10px] text-slate-400">{ord.orderNumber}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {ord.deliveryAddress.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ord.deliveryAddress.city ? `${ord.deliveryAddress.city} · ` : ''}
                          {ord.items.length} items
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        <div>{ord.date}</div>
                        <div className="text-[11px] text-slate-400">{ord.deliverySpeed}</div>
                      </td>
                      <td className="py-3 px-4 tabular-nums font-bold text-slate-900 dark:text-white">
                        {formatPrice(ord.totalAmount)}
                        <div className="text-[10px] font-normal text-slate-500">
                          {ord.paymentStatus}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={currentDraftStatus}
                          disabled={Boolean(ord.isCancelledByUser) || isUpdating}
                          title={
                            ord.isCancelledByUser
                              ? 'Cancelled by customer — status cannot be changed'
                              : 'Select order status, then click Edit to update'
                          }
                          onChange={(e) => {
                            const nextVal = e.target.value as OrderStatus;
                            setDraftStatuses((prev) => ({
                              ...prev,
                              [ord.id]: nextVal,
                            }));
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                            ord.isCancelledByUser
                              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 opacity-75 cursor-not-allowed'
                              : hasStatusChanged
                                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-400 dark:border-amber-700 cursor-pointer'
                                : 'bg-pink-50 dark:bg-slate-800 border-pink-200 dark:border-slate-700 cursor-pointer'
                          }`}
                        >
                          {!orderStatusOptions.some((opt) => opt.value === currentDraftStatus) && (
                            <option value={currentDraftStatus}>{currentDraftStatus}</option>
                          )}
                          {orderStatusOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {ord.isCancelledByUser && (
                          <div className="text-[10px] font-semibold text-rose-500 mt-1">
                            Cancelled by customer (Locked)
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={Boolean(ord.isCancelledByUser) || !hasStatusChanged || isUpdating}
                            onClick={() => handleStatusUpdate(ord)}
                            title={
                              hasStatusChanged
                                ? `Update status to ${currentDraftStatus}`
                                : 'Change status in dropdown to enable update'
                            }
                            aria-label="Update Order Status"
                            className={`p-1.5 rounded-lg border transition-colors ${
                              hasStatusChanged && !ord.isCancelledByUser
                                ? 'border-pink-600 bg-pink-600 text-white hover:bg-pink-700 cursor-pointer'
                                : 'border-pink-200 dark:border-slate-700 text-pink-600 dark:text-pink-400 opacity-40 cursor-not-allowed'
                            }`}
                          >
                            {isUpdating ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Edit className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(ord)}
                            title="View Order Details"
                            aria-label="View Order Details"
                            className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                </tbody>
              </table>
            </div>

            <TablePagination
              currentPage={safePage}
              totalItems={displayedOrders.length}
              pageSize={safePageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              entityLabel="orders"
              showPageSize
            />
          </>
        )}
      </div>

      {activeSelectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-pink-200 dark:border-slate-800 p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600">
                  Order Manifest
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white font-mono">
                  {activeSelectedOrder.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Shipping Destination
                </span>
                <div className="font-bold text-slate-900 dark:text-white">
                  {activeSelectedOrder.deliveryAddress.name}
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {activeSelectedOrder.deliveryAddress.addressLine}
                  {activeSelectedOrder.deliveryAddress.city
                    ? `, ${activeSelectedOrder.deliveryAddress.city}`
                    : ''}
                  {activeSelectedOrder.deliveryAddress.pincode
                    ? ` - ${activeSelectedOrder.deliveryAddress.pincode}`
                    : ''}
                </p>
                <p className="text-slate-500 mt-1">
                  {activeSelectedOrder.deliveryAddress.phone}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Payment & Total
                </span>
                <div className="font-bold text-slate-900 dark:text-white text-base tabular-nums">
                  {formatPrice(activeSelectedOrder.totalAmount)}
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                  {activeSelectedOrder.paymentMethod} ({activeSelectedOrder.paymentStatus})
                </p>
                <p className="text-pink-600 font-semibold mt-1">
                  Status: {activeSelectedOrder.status}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Line Items
              </h4>
              {activeSelectedOrder.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-pink-100 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                      <ProductImage
                        src={item.product.image}
                        alt={item.product.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {item.product.title}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        Qty: {item.quantity} ·{' '}
                        {item.selectedColor || item.selectedStorage || 'Standard'}
                      </span>
                    </div>
                  </div>
                  <span className="font-bold tabular-nums">
                    {formatPrice(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminCustomersModule: React.FC = () => {
  const { authUser, storeSettings, adminUpdateUserStatus, formatPrice, showToast } = useShop();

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

  const [customers, setCustomers] = useState<EcommerceCustomerItem[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PRODUCTS_PER_PAGE);
  const [isLoading, setIsLoading] = useState(false);
  const [updatingTierCode, setUpdatingTierCode] = useState<string | null>(null);
  const [loyaltyTierOptions, setLoyaltyTierOptions] = useState<AttributeOption[]>([]);
  const [loyaltyTiersLoading, setLoyaltyTiersLoading] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (!companyCode) return;
    let isMounted = true;
    setLoyaltyTiersLoading(true);

    fetchLoyaltyTierMaster(companyCode)
      .then((list) => {
        if (isMounted) setLoyaltyTierOptions(list);
      })
      .catch((err) => {
        console.error('Failed to load loyalty tier master:', err);
      })
      .finally(() => {
        if (isMounted) setLoyaltyTiersLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const loadCustomers = useCallback(
    async (searchText: string) => {
      if (!companyCode) return;
      setIsLoading(true);
      try {
        const trimmed = searchText.trim();
        const list = trimmed
          ? await searchEcommerceCustomersApi({
            search_text: trimmed,
            company_code: companyCode,
            location_code: locationCode,
            created_by: String(authUser?.id || 'ADMIN'),
            modified_by: String(authUser?.id || 'ADMIN'),
          })
          : await fetchEcommerceCustomersApi({
            company_code: companyCode,
            location_code: locationCode,
            created_by: String(authUser?.id || 'ADMIN'),
            modified_by: String(authUser?.id || 'ADMIN'),
          });

        setCustomers(list);
      } finally {
        setIsLoading(false);
      }
    },
    [companyCode, locationCode, authUser?.id]
  );

  // Initial backend fetch on mount
  useEffect(() => {
    loadCustomers('');
  }, [loadCustomers]);

  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(customers.length / safePageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedCustomers = customers.slice(
    (safePage - 1) * safePageSize,
    safePage * safePageSize
  );

  const handleTierChange = async (
    customerCode: string,
    nextTier: 'Diamond VIP' | 'Gold' | 'Standard'
  ) => {
    setUpdatingTierCode(customerCode);
    try {
      const res = await updateECMembershipTierApi({
        membership_tier: nextTier,
        customer_code: customerCode,
        company_code: companyCode,
        location_code: locationCode,
        created_by: String(authUser?.id || 'ADMIN'),
        modified_by: String(authUser?.id || 'ADMIN'),
      });

      if (!res.success) {
        showToast?.(res.message || 'Failed to update membership tier', 'error');
        return;
      }

      setCustomers((prev) =>
        prev.map((c) =>
          c.customer_code === customerCode ? { ...c, membership_tier: nextTier } : c
        )
      );
      showToast?.(res.message || 'Membership tier updated successfully', 'success');
    } finally {
      setUpdatingTierCode(null);
    }
  };

  const handleToggleStatus = async (usr: EcommerceCustomerItem) => {
    const nextStatus = usr.customer_status === 'Active' ? 'Close' : 'Active';
    await adminUpdateUserStatus(usr.user_code || usr.customer_code, nextStatus);
    await loadCustomers(search);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:flex-1 sm:max-w-sm flex items-stretch rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setPage(1);
                loadCustomers(search);
              }
            }}
            placeholder="Search customers by name, email, phone, or code..."
            className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setPage(1);
              loadCustomers(search);
            }}
            title="Search Customers"
            aria-label="Search Customers"
            className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Users className="w-4 h-4 text-pink-600 shrink-0" />
            <span className="font-semibold">{customers.length} Registered Accounts</span>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => loadCustomers(search)}
            title="Refresh Customers"
            aria-label="Refresh Customers"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {isLoading && customers.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No matching customers found.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Orders & Spend</th>
                    <th className="py-3 px-4">Loyalty Tier</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
                  {paginatedCustomers.map((usr) => {
                    const isAdmin = usr.role_name.toLowerCase() === 'admin';
                    return (
                      <tr key={`${usr.customer_code}-${usr.user_code}`}>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {usr.customer_name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {usr.customer_email_id} · {usr.customer_mobile_no}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${isAdmin
                                ? 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-400'
                                : 'bg-pink-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                          >
                            {usr.role_name}
                          </span>
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <div className="font-bold">{usr.total_orders} Orders</div>
                          <div className="text-[11px] text-slate-500">
                            {formatPrice(usr.total_order_amount)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={usr.membership_tier}
                            disabled={
                              updatingTierCode === usr.customer_code ||
                              (loyaltyTiersLoading && loyaltyTierOptions.length === 0)
                            }
                            onChange={(e) =>
                              handleTierChange(
                                usr.customer_code,
                                e.target.value as 'Diamond VIP' | 'Gold' | 'Standard'
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {loyaltyTiersLoading && loyaltyTierOptions.length === 0 ? (
                              <option value={usr.membership_tier}>Loading...</option>
                            ) : (
                              <>
                                {usr.membership_tier &&
                                  !loyaltyTierOptions.some(
                                    (opt) =>
                                      opt.value.toLowerCase() ===
                                      usr.membership_tier.toLowerCase()
                                  ) && (
                                    <option value={usr.membership_tier}>
                                      {usr.membership_tier}
                                    </option>
                                  )}
                                {loyaltyTierOptions.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </>
                            )}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${usr.customer_status === 'Active'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                              }`}
                          >
                            {usr.customer_status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <TablePagination
              currentPage={safePage}
              totalItems={customers.length}
              pageSize={safePageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              entityLabel="customers"
              showPageSize
            />
          </>
        )}
      </div>
    </div>
  );
};

export const AdminCouponsModule: React.FC = () => {
  const {
    couponsList,
    refreshCoupons,
    categoriesList,
    storeSettings,
    adminAddCoupon,
    adminUpdateCoupon,
    adminToggleCoupon,
    adminDeleteCoupon,
    formatPrice,
  } = useShop();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefreshCoupons = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refreshCoupons();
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

  const [codeGeneration, setCodeGeneration] = useState<CodeGenerationType>('Auto');
  const [isLoadingCodeGen, setIsLoadingCodeGen] = useState<boolean>(true);
  const [discountTypeOptions, setDiscountTypeOptions] = useState<AttributeOption[]>([]);
  const [discountTypesLoading, setDiscountTypesLoading] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [discountType, setDiscountType] = useState<string>('');
  const [value, setValue] = useState(15);
  const [maxDiscount, setMaxDiscount] = useState(5000);
  const [minSpend, setMinSpend] = useState(10000);
  const [expiryDate, setExpiryDate] = useState('2026-12-31');
  const [isActive, setIsActive] = useState(true);
  const [showSuggestion, setShowSuggestion] = useState(false);

  const getDiscountOptionByKind = (
    kind: 'percent' | 'flat',
    options: AttributeOption[] = discountTypeOptions
  ): string => {
    const matched = options.find((opt) =>
      kind === 'percent'
        ? opt.value.toLowerCase().includes('percent')
        : opt.value.toLowerCase().includes('flat')
    );
    return matched?.value || options[0]?.value || '';
  };

  useEffect(() => {
    if (!companyCode) return;
    let isMounted = true;
    setIsLoadingCodeGen(true);
    setDiscountTypesLoading(true);

    Promise.all([
      fetchCodeGenerationApi(companyCode, 'Coupons Code'),
      fetchDiscountTypeMaster(companyCode),
    ])
      .then(([mode, discountTypes]) => {
        if (!isMounted) return;
        setCodeGeneration(mode);
        setDiscountTypeOptions(discountTypes);
        if (discountTypes.length > 0) {
          setDiscountType(
            (prev) =>
              prev ||
              getDiscountOptionByKind('percent', discountTypes) ||
              discountTypes[0].value
          );
        }
      })
      .finally(() => {
        if (!isMounted) return;
        setIsLoadingCodeGen(false);
        setDiscountTypesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const isAutoCode = codeGeneration === 'Auto';
  const isCodeDisabled = Boolean(editingCode) || isAutoCode || isLoadingCodeGen;
  const isPercentMode = discountType.trim().toLowerCase().includes('percent');

  const openCreateModal = () => {
    setEditingCode(null);
    setCode('');
    setTitle('');
    setCategoryId(categoriesList[0]?.id || '');
    setDiscountType(getDiscountOptionByKind('percent') || discountTypeOptions[0]?.value || '');
    setValue(15);
    setMaxDiscount(5000);
    setMinSpend(10000);
    setExpiryDate('2026-12-31');
    setIsActive(true);
    setShowSuggestion(false);
    setIsModalOpen(true);
  };

  const openEditModal = (c: (typeof couponsList)[number]) => {
    setEditingCode(c.code);
    setCode(c.code);
    setTitle(c.title);
    setCategoryId(c.category || categoriesList[0]?.id || '');
    if (c.flatDiscount && c.flatDiscount > 0) {
      setDiscountType(getDiscountOptionByKind('flat'));
      setValue(c.flatDiscount);
      setMaxDiscount(0);
    } else {
      setDiscountType(getDiscountOptionByKind('percent'));
      setValue(c.discountPercent || 15);
      setMaxDiscount(c.maxDiscount || 5000);
    }
    setMinSpend(c.minSpend || 0);
    setExpiryDate(c.expiryDate ? c.expiryDate.split('T')[0] : '2026-12-31');
    setIsActive(c.active !== false);
    setShowSuggestion(c.showSuggestion !== false);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !categoryId || !discountType.trim()) return;
    if (!editingCode && !isAutoCode && !code.trim()) return;

    const payload = {
      code: editingCode ? editingCode : isAutoCode ? '' : code.trim().toUpperCase(),
      title: title.trim(),
      category: categoryId,
      ...(isPercentMode
        ? { discountPercent: Number(value), maxDiscount: Number(maxDiscount) }
        : { flatDiscount: Number(value) }),
      minSpend: Number(minSpend),
      expiryDate,
      description: isPercentMode
        ? `${value}% instant discount up to ₹${maxDiscount.toLocaleString()} on orders above ₹${minSpend.toLocaleString()}.`
        : `Flat ₹${value.toLocaleString()} instant rebate on orders above ₹${minSpend.toLocaleString()}.`,
      terms: 'Created via Admin Promotions Engine. Applicable at Cart & Checkout.',
      active: isActive,
      showSuggestion: showSuggestion,
    };

    if (editingCode) {
      adminUpdateCoupon(payload);
    } else {
      adminAddCoupon(payload);
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
        <div className="text-xs text-slate-500">
          Active promo codes sync immediately with Storefront Cart & Offers hub.
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Create Coupon</span>
          </button>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={handleRefreshCoupons}
            title="Refresh Coupons"
            aria-label="Refresh Coupons"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {couponsList.map((c) => {
          const isActiveCoupon = c.active !== false;
          const catName =
            categoriesList.find((cat) => cat.id === c.category)?.name || c.category || 'All';
          return (
            <div
              key={c.code}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/60 border border-pink-200 dark:border-pink-800 font-mono text-xs font-black text-pink-700 dark:text-pink-300 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5" />
                    {c.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-pink-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                      {catName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${isActiveCoupon
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                        : 'bg-pink-100 text-slate-500 dark:bg-slate-800'
                        }`}
                    >
                      {isActiveCoupon ? 'Active' : 'Paused'}
                    </span>
                  </div>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-3">
                  {c.title}
                </h4>
                <p className="text-xs text-slate-500 mt-1">{c.description}</p>
                <div className="flex items-center gap-4 text-[11px] text-slate-500 mt-3 tabular-nums">
                  <span>Min Spend: {formatPrice(c.minSpend)}</span>
                  <span>Expires: {c.expiryDate}</span>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-3 border-t border-pink-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => openEditModal(c)}
                  title="Edit Coupon"
                  aria-label="Edit Coupon"
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-pink-950/40 text-pink-600 dark:text-pink-400 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => adminToggleCoupon(c.code)}
                  title={isActiveCoupon ? 'Close / Pause Coupon' : 'Activate Coupon'}
                  aria-label={isActiveCoupon ? 'Close / Pause Coupon' : 'Activate Coupon'}
                  className={`p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 cursor-pointer ${isActiveCoupon
                      ? 'hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                      : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                    }`}
                >
                  {isActiveCoupon ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => adminDeleteCoupon(c.code)}
                  title="Delete Coupon"
                  aria-label="Delete Coupon"
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingCode ? `Edit Coupon: ${editingCode}` : 'Launch New Promo Coupon'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">
                    Coupon Code{!editingCode && !isAutoCode ? ' *' : ''}
                  </label>
                  <input
                    type="text"
                    required={!editingCode && !isAutoCode}
                    disabled={isCodeDisabled}
                    readOnly={isCodeDisabled}
                    value={editingCode ? code : isAutoCode ? '' : code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder={
                      editingCode
                        ? ''
                        : isLoadingCodeGen
                          ? 'Checking...'
                          : isAutoCode
                            ? 'Auto-generated'
                            : 'e.g. SAVE20'
                    }
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono uppercase disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">Campaign Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Winter VIP Privilege"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Category *</label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                >
                  <option value="">Select Category</option>
                  {categoriesList.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Discount Mode *</label>
                  <select
                    required
                    disabled={discountTypesLoading && discountTypeOptions.length === 0}
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {discountTypesLoading && discountTypeOptions.length === 0 ? (
                      <option value="">Loading...</option>
                    ) : discountTypeOptions.length === 0 ? (
                      <option value="">No discount modes available</option>
                    ) : (
                      discountTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    {isPercentMode ? 'Percent (%)' : 'Flat Value (₹)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={value}
                    onChange={(e) => setValue(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Min Cart Spend (₹)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={minSpend}
                    onChange={(e) => setMinSpend(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
                {isPercentMode && (
                  <div>
                    <label className="font-semibold block mb-1">Max Cap (₹)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={maxDiscount}
                      onChange={(e) => setMaxDiscount(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 cursor-pointer select-none">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white block">
                    Show Suggestion
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Display this coupon as a recommended offer on Cart & Checkout
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={showSuggestion}
                  onChange={(e) => setShowSuggestion(e.target.checked)}
                  className="w-4 h-4 accent-pink-600 rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 cursor-pointer select-none">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white block">
                    Active
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Enable or disable this coupon for customer use
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-pink-600 rounded cursor-pointer"
                />
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold cursor-pointer"
                >
                  {editingCode ? 'Update Coupon' : 'Publish Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminOffersModule: React.FC = () => {
  const { offerCampaigns, storeSettings, authUser, showToast } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string; company_code?: string })
      ?.userCompanyCode ||
    (storeSettings as { companyCode?: string; company_code?: string })?.companyCode ||
    (storeSettings as { company_code?: string })?.company_code ||
    INSERT_CONFIG.company_code;

  const [campaigns, setCampaigns] = useState<OfferCampaignItem[]>(offerCampaigns || []);
  const [campaignTypeOptions, setCampaignTypeOptions] = useState<AttributeOption[]>([]);
  const [campaignTypesLoading, setCampaignTypesLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // null = Create mode, string = Edit mode (holds campaign_id)
  const [editingId, setEditingId] = useState<string | null>(null);

  const [campaignId, setCampaignId] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<string>('');
  const [discountLabel, setDiscountLabel] = useState('Up to 30% Off Select Flagships');
  const [validUntil, setValidUntil] = useState('2026-12-31');
  const [isActive, setIsActive] = useState<boolean>(true);

  const [codeGeneration, setCodeGeneration] = useState<CodeGenerationType>('Auto');
  const [isLoadingCodeGen, setIsLoadingCodeGen] = useState<boolean>(true);

  useEffect(() => {
    if (!companyCode) return;
    let isMounted = true;
    setIsLoadingCodeGen(true);

    fetchCodeGenerationApi(companyCode, 'Campaign ID')
      .then((mode) => {
        if (isMounted) setCodeGeneration(mode);
      })
      .finally(() => {
        if (isMounted) setIsLoadingCodeGen(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode, isModalOpen]);

  const isAutoCode = codeGeneration === 'Auto';
  const isCampaignIdDisabled = Boolean(editingId) || isAutoCode || isLoadingCodeGen || isSaving;

  useEffect(() => {
    if (!companyCode) return;
    let isMounted = true;
    setCampaignTypesLoading(true);

    fetchCampaignTypeMaster(companyCode)
      .then((list) => {
        if (!isMounted) return;
        setCampaignTypeOptions(list);
        if (list.length > 0) {
          setType((prev) => prev || list[0].value);
        }
      })
      .catch((err) => {
        console.error('Failed to load campaign type master:', err);
      })
      .finally(() => {
        if (isMounted) setCampaignTypesLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [companyCode]);

  const loadCampaigns = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await getOfferCampaignsApi(
        INSERT_CONFIG.company_code,
        INSERT_CONFIG.location_code
      );
      setCampaigns(list);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const openCreateModal = () => {
    setEditingId(null);
    setCampaignId('');
    setTitle('');
    setType(campaignTypeOptions[0]?.value || '');
    setDiscountLabel('Up to 30% Off Select Flagships');
    setValidUntil('2026-12-31');
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (camp: OfferCampaignItem) => {
    const matchedType =
      campaignTypeOptions.find(
        (opt) => opt.value.toLowerCase() === String(camp.type || '').toLowerCase()
      )?.value ||
      camp.type ||
      campaignTypeOptions[0]?.value ||
      '';

    setEditingId(camp.id);
    setCampaignId(camp.id);
    setTitle(camp.title);
    setType(matchedType);
    setDiscountLabel(camp.discountLabel);
    setValidUntil(camp.validUntil ? camp.validUntil.split('T')[0] : '2026-12-31');
    setIsActive(Boolean(camp.active));
    setIsModalOpen(true);
  };

  const validateCampaignMandatoryFields = (): string[] => {
    const missing: string[] = [];

    if (!editingId && !isAutoCode && !campaignId.trim()) {
      missing.push('Campaign ID');
    }
    if (!title.trim()) missing.push('Campaign Title');
    if (!type.trim()) missing.push('Campaign Type');
    if (!discountLabel.trim()) missing.push('Discount Offer Headline');
    if (!validUntil.trim()) missing.push('Validity Window');

    return missing;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const missingFields = validateCampaignMandatoryFields();
    if (missingFields.length > 0) {
      showToast(
        'Missing Mandatory Fields',
        `Please fill in: ${missingFields.join(', ')}`,
        'error'
      );
      return;
    }

    const resolvedType = type.trim() as OfferCampaignItem['type'];

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const userId = String(authUser?.id || 'ADMIN');

      if (editingId) {
        // UPDATE MODE
        const res = await updateOfferCampaignApi({
          campaign_id: editingId,
          campaign_title: title.trim(),
          campaign_type: resolvedType,
          discount_label: discountLabel.trim(),
          valid_until: validUntil,
          is_active: isActive ? 1 : 0,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          modified_by: userId,
          modified_date: nowIso,
        });

        if (!res.success) {
          showToast('Update Failed', res.message || 'Failed to update campaign', 'error');
          return;
        }

        setCampaigns((prev) =>
          prev.map((c) =>
            c.id === editingId
              ? {
                ...c,
                title: title.trim(),
                type: resolvedType,
                discountLabel: discountLabel.trim(),
                validUntil,
                active: isActive,
              }
              : c
          )
        );
        showToast('Campaign Updated', res.message || 'Campaign updated successfully', 'success');
      } else {
        // INSERT MODE
        const res = await insertOfferCampaignApi({
          campaign_id: isAutoCode ? '' : campaignId.trim(),
          campaign_title: title.trim(),
          campaign_type: resolvedType,
          discount_label: discountLabel.trim(),
          valid_until: validUntil,
          is_active: isActive ? 1 : 0,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          created_by: userId,
          created_date: nowIso,
        });

        if (!res.success) {
          showToast('Launch Failed', res.message || 'Failed to create campaign', 'error');
          return;
        }

        showToast('Campaign Launched', res.message || 'Campaign launched successfully', 'success');
      }

      setIsModalOpen(false);
      await loadCampaigns();
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (camp: OfferCampaignItem) => {
    if (togglingId === camp.id) return;
    const nextActive = !camp.active;

    setTogglingId(camp.id);
    try {
      const res = await updateOfferCampaignApi({
        campaign_id: camp.id,
        campaign_title: camp.title,
        campaign_type: camp.type,
        discount_label: camp.discountLabel,
        valid_until: camp.validUntil ? camp.validUntil.split('T')[0] : '2026-12-31',
        is_active: nextActive ? 1 : 0,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        modified_by: String(authUser?.id || 'ADMIN'),
        modified_date: new Date().toISOString(),
      });

      if (!res.success) {
        showToast?.(res.message || 'Failed to update status', 'error');
        return;
      }

      setCampaigns((prev) =>
        prev.map((c) => (c.id === camp.id ? { ...c, active: nextActive } : c))
      );
      showToast?.(
        nextActive ? 'Campaign activated' : 'Campaign paused',
        'success'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (camp: OfferCampaignItem) => {
    if (deletingId === camp.id) return;

    setDeletingId(camp.id);
    try {
      const res = await deleteOfferCampaignApi({
        campaign_id: camp.id,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (!res.success) {
        showToast?.(res.message || 'Failed to delete campaign', 'error');
        return;
      }

      setCampaigns((prev) => prev.filter((c) => c.id !== camp.id));
      showToast?.(res.message || 'Campaign deleted successfully', 'success');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
        <div className="text-xs text-slate-500">
          Manage Flash Sales, Festival Galas, Bank Rebates, and BOGO Merchandising Campaigns.
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={openCreateModal}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Campaign</span>
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={loadCampaigns}
            title="Refresh Campaigns"
            aria-label="Refresh Campaigns"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500 p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
          <span>Loading promotion campaigns...</span>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No promotion campaigns found. Click "New Campaign" to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((camp) => (
            <div
              key={camp.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-pink-50 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 text-[10px] font-bold uppercase">
                      {camp.type}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${camp.active
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                        : 'bg-pink-100 text-slate-500 dark:bg-slate-800'
                        }`}
                    >
                      {camp.active ? 'Live' : 'Paused'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">{camp.id}</span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 pt-1">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  {camp.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400">{camp.discountLabel}</p>
                <p className="text-[11px] text-slate-400">Valid until: {camp.validUntil}</p>
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-3 border-t border-pink-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={deletingId === camp.id}
                  onClick={() => openEditModal(camp)}
                  title="Edit Campaign"
                  aria-label="Edit Campaign"
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-pink-950/40 text-pink-600 dark:text-pink-400 cursor-pointer disabled:opacity-50"
                >
                  <Edit className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={togglingId === camp.id || deletingId === camp.id}
                  onClick={() => handleToggleActive(camp)}
                  title={camp.active ? 'Close / Pause Campaign' : 'Activate Campaign'}
                  aria-label={camp.active ? 'Close / Pause Campaign' : 'Activate Campaign'}
                  className={`p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-50 cursor-pointer ${camp.active
                      ? 'hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                      : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                    }`}
                >
                  {camp.active ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={deletingId === camp.id}
                  onClick={() => handleDelete(camp)}
                  title="Delete Campaign"
                  aria-label="Delete Campaign"
                  className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                {editingId ? 'Edit Promotion Campaign' : 'Create Promotion Campaign'}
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

            <form noValidate onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">
                  Campaign ID{!editingId && !isAutoCode ? ' *' : ''}
                </label>
                <input
                  type="text"
                  required={!editingId && !isAutoCode}
                  disabled={isCampaignIdDisabled}
                  readOnly={isCampaignIdDisabled}
                  value={editingId ? campaignId : isAutoCode ? '' : campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  placeholder={
                    editingId
                      ? ''
                      : isLoadingCodeGen
                        ? 'Checking...'
                        : isAutoCode
                          ? 'Auto-generated'
                          : 'e.g. CAMP001'
                  }
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Campaign Title *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekend Cyber Tech Drop"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Campaign Type *</label>
                <select
                  required
                  disabled={isSaving || (campaignTypesLoading && campaignTypeOptions.length === 0)}
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                >
                  {campaignTypesLoading && campaignTypeOptions.length === 0 ? (
                    <option value="">Loading campaign types...</option>
                  ) : campaignTypeOptions.length === 0 ? (
                    <option value="">No campaign types available</option>
                  ) : (
                    <>
                      {editingId &&
                        type &&
                        !campaignTypeOptions.some(
                          (opt) => opt.value.toLowerCase() === type.toLowerCase()
                        ) && <option value={type}>{type}</option>}
                      {campaignTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">Discount Offer Headline *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={discountLabel}
                  onChange={(e) => setDiscountLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Validity Window *</label>
                <input
                  type="date"
                  required
                  disabled={isSaving}
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>

              {/* Is Active Checkbox */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-pink-50 dark:bg-slate-800/60 border border-pink-200 dark:border-slate-700 cursor-pointer select-none">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white block">
                    Is Active
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Make this promotion campaign live on the storefront immediately
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={isSaving}
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-pink-600 rounded cursor-pointer"
                />
              </label>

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
                    ? editingId
                      ? 'Updating...'
                      : 'Launching...'
                    : editingId
                      ? 'Update Campaign'
                      : 'Launch Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminBannersModule: React.FC = () => {
  const { categoriesList, authUser, showToast } = useShop();

  const [banners, setBanners] = useState<Banner[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearchQuery, setAppliedSearchQuery] = useState('');
  const [hasLoadedBanners, setHasLoadedBanners] = useState(false);
  const [isLoadingBanners, setIsLoadingBanners] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [badge, setBadge] = useState('LIMITED SEASONAL EDITION');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState(
    'Curated luxury arrivals with complimentary insured next-day courier delivery.'
  );
  const [ctaText, setCtaText] = useState('Shop Now');
  const [categoryLink, setCategoryLink] = useState(
    categoriesList[0]?.slug || 'mobiles-tablets'
  );
  const [image, setImage] = useState('');

  useEffect(() => {
    if (!categoryLink && categoriesList[0]?.slug) {
      setCategoryLink(categoriesList[0].slug);
    }
  }, [categoriesList, categoryLink]);

  const loadBanners = useCallback(async () => {
    setIsLoadingBanners(true);
    try {
      const list = await getHeroBannersApi({
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      setBanners(list);
    } finally {
      setIsLoadingBanners(false);
      setHasLoadedBanners(true);
    }
  }, []);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const handleImageFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (base64: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !image || isSaving) return;

    setIsSaving(true);
    try {
      const res = await insertHeroBannerApi({
        banner_id: `BNR-${Date.now()}`,
        badge_text: badge.trim(),
        banner_title: title.trim(),
        banner_subtitle: subtitle.trim(),
        cta_text: ctaText.trim(),
        category_link: categoryLink,
        image_url: image,
        banner_theme: 'dark',
        accent_color: '#DB6F91',
        display_order: banners.length + 1,
        is_active: 1,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        created_by: String(authUser?.id || 'ADMIN'),
      });

      if (!res.success) {
        showToast(res.message || 'Failed to publish banner', 'error');
        return;
      }

      showToast(res.message || 'Hero banner inserted successfully', 'success');
      setIsAddOpen(false);
      setTitle('');
      setImage('');
      await loadBanners();
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async (banner: Banner) => {
    if (deletingId === banner.id) return;

    setDeletingId(banner.id);
    try {
      const res = await deleteHeroBannerApi({
        banner_id: String(banner.id),
        category_link: banner.categoryLink || '',
        image_url: banner.image || '',
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (!res.success) {
        showToast(res.message || 'Failed to remove banner', 'error');
        return;
      }

      showToast(res.message || 'Hero banner deleted successfully', 'success');
      await loadBanners();
    } finally {
      setDeletingId(null);
    }
  };

  const filteredBanners = banners.filter((b) => {
    const q = appliedSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      b.title.toLowerCase().includes(q) ||
      b.badge.toLowerCase().includes(q) ||
      b.categoryLink.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
        <div className="w-full sm:flex-1 sm:max-w-sm flex items-stretch rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setAppliedSearchQuery(searchQuery.trim());
              }
            }}
            placeholder="Search hero banner title, badge, category..."
            className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setAppliedSearchQuery(searchQuery.trim())}
            title="Search Hero Banners"
            aria-label="Search Hero Banners"
            className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setIsAddOpen(true)}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Hero Banner</span>
          </button>
          <button
            type="button"
            disabled={isLoadingBanners || isSaving}
            onClick={loadBanners}
            title="Refresh Hero Banners"
            aria-label="Refresh Hero Banners"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingBanners ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Banners List */}
      {isLoadingBanners && !hasLoadedBanners ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500 p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
          <span>Loading hero banners...</span>
        </div>
      ) : filteredBanners.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          {searchQuery.trim()
            ? 'No matching hero banners found.'
            : 'No hero banners found. Click "Add Hero Banner" to create one.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredBanners.map((b) => (
            <div
              key={b.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="h-44 relative overflow-hidden">
                <ProductImage
                  src={b.image}
                  alt={b.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex flex-col justify-end p-4 text-white">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-pink-300">
                    {b.badge}
                  </span>
                  <h4 className="text-base font-bold leading-snug">{b.title}</h4>
                </div>
              </div>
              <div className="p-4 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="text-slate-600 dark:text-slate-400 line-clamp-1">
                    {b.subtitle}
                  </p>
                  <span className="text-[11px] text-slate-400">
                    CTA: "{b.ctaText}" → /{b.categoryLink}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={deletingId === b.id || isSaving}
                    onClick={() => handleRemove(b)}
                    title="Delete Hero Banner"
                    aria-label="Delete Hero Banner"
                    className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Hero Banner Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-pink-600" />
              Add Hero Banner
            </h3>
            <form onSubmit={handleAdd} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Eyebrow Badge</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Hero Headline</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Signature Swiss Horology Collection"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Subtitle</label>
                <textarea
                  rows={2}
                  required
                  disabled={isSaving}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Button Label</label>
                  <input
                    type="text"
                    required
                    disabled={isSaving}
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Target Category</label>
                  <select
                    disabled={isSaving}
                    value={categoryLink}
                    onChange={(e) => setCategoryLink(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                  >
                    {categoriesList.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">High-Res Banner Image</label>
                {image ? (
                  <div className="relative w-full h-44 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700">
                    <img
                      src={image}
                      alt="Banner preview"
                      className="w-full h-full object-cover block"
                    />
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setImage('')}
                      title="Remove image"
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-28 rounded-xl border-2 border-dashed border-pink-200 dark:border-slate-700 bg-pink-50 dark:bg-slate-800/50 hover:border-pink-500 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-400 mb-1" />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Click to upload image
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      PNG, JPG, WEBP
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isSaving}
                      onChange={(e) => handleImageFileChange(e, setImage)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsAddOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!image || isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Publishing...' : 'Publish Banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};