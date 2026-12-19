// MyOrdersPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useShop } from '../../context/ShopContext';
import { Order, OrderStatus, CartItem, Address } from '../../types';
import { ProductImage } from '../../components/Common/ProductImage';
import { INSERT_CONFIG } from '../../config/insertConfig';
import {
  fetchOrderStatusMaster,
  OrderStatusOption,
  fetchReturnReasonsMaster,
  ReturnReasonOption,
} from '../../services/attributeMasterService';
import {
  searchOrdersApi,
  fetchOrderTrackingStepsApi,
  OrderTrackingStepRow,
} from '../../services/orderService';
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Search,
  Download,
  X,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { downloadOrderInvoicePdf } from '../../utils/invoicePdf';
import {
  insertReturnRequestApi,
  fetchReturnRequestsApi,
  ReturnRequestRecord,
  getReturnRequestType,
} from '../../services/returnRequestService';

export const MyOrdersPage: React.FC = () => {
  const {
    allProducts,
    addresses,
    storeSettings,
    authUser,
    isAuthenticated,
    cancelOrder,
    returnOrder,
    startBuyNow,
    currency,
    formatPrice,
    navigate,
    showToast,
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

  // Backend filter & list states
  const [orderStatusOptions, setOrderStatusOptions] = useState<OrderStatusOption[]>([]);
  const [displayedOrders, setDisplayedOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);
  const [searchOrderQuery, setSearchOrderQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Cancel confirmation toast state
  const [confirmCancelOrder, setConfirmCancelOrder] = useState<Order | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  // On-demand tracking modal state
  const [selectedTrackingOrder, setSelectedTrackingOrder] = useState<Order | null>(null);
  const [trackingSteps, setTrackingSteps] = useState<OrderTrackingStepRow[]>([]);
  const [trackingLoading, setTrackingLoading] = useState<boolean>(false);

  // Return / Replace request modal state
  const [userReturnRequests, setUserReturnRequests] = useState<ReturnRequestRecord[]>([]);
  const [returnModalOrder, setReturnModalOrder] = useState<Order | null>(null);
  const [returnProductId, setReturnProductId] = useState<string>('');
  const [returnActionType, setReturnActionType] = useState<'Return' | 'Replace'>('Return');
  const [returnReasonOptions, setReturnReasonOptions] = useState<ReturnReasonOption[]>([]);
  const [returnReasonsLoading, setReturnReasonsLoading] = useState<boolean>(false);
  const [returnReasonCategory, setReturnReasonCategory] = useState<string>('');
  const [returnReasonNotes, setReturnReasonNotes] = useState<string>('');
  const [isSubmittingReturn, setIsSubmittingReturn] = useState<boolean>(false);

  const loadUserReturnRequests = useCallback(async () => {
    if (!isAuthenticated || !authUser?.id || !companyCode || !locationCode) {
      setUserReturnRequests([]);
      return;
    }
    try {
      const list = await fetchReturnRequestsApi({
        created_by: authUser.id,
        company_code: companyCode,
        location_code: locationCode,
      });
      setUserReturnRequests(list);
    } catch (err) {
      console.error('Failed to load user return requests:', err);
    }
  }, [isAuthenticated, authUser?.id, companyCode, locationCode]);

  useEffect(() => {
    loadUserReturnRequests();
  }, [loadUserReturnRequests]);

  // 1. Load backend order status dropdown options when My Orders page opens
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

  // 2. Backend live search for current user's orders
  const runMyOrdersSearch = useCallback(
    async (searchText: string, statusVal: string) => {
      if (!isAuthenticated || !authUser?.id || !companyCode || !locationCode) {
        setDisplayedOrders([]);
        return;
      }

      setIsLoadingOrders(true);
      try {
        const res = await searchOrdersApi({
          search_text: searchText.trim(),
          order_status: statusVal === 'All' ? '' : statusVal,
          company_code: companyCode,
          location_code: locationCode,
          user_id: authUser.id,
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
            name: String(h.recipient_name || authUser.name || 'Customer').trim(),
            phone: String(h.recipient_phone || authUser.phone || '').trim(),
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
          };
        });

        setDisplayedOrders(mapped);
      } catch (err) {
        console.error('Error searching customer orders:', err);
      } finally {
        setIsLoadingOrders(false);
      }
    },
    [isAuthenticated, authUser?.id, authUser?.name, authUser?.phone, companyCode, locationCode, allProducts, addresses]
  );

  // Trigger backend search on page open or status dropdown change
  useEffect(() => {
    runMyOrdersSearch(searchOrderQuery, statusFilter);
  }, [statusFilter, runMyOrdersSearch]);

  // 3. Call order tracking API ONLY when user clicks "Track Shipment"
  const handleOpenTracking = async (order: Order) => {
    setSelectedTrackingOrder(order);
    setTrackingSteps([]);
    setTrackingLoading(true);
    try {
      const steps = await fetchOrderTrackingStepsApi({
        order_id: order.id,
        company_code: companyCode,
        location_code: locationCode,
      });
      setTrackingSteps(steps);
    } catch (err) {
      console.error('Failed to fetch order tracking steps:', err);
      showToast('Tracking Error', 'Could not load shipment tracking history', 'error');
    } finally {
      setTrackingLoading(false);
    }
  };

  // 4. Confirm & execute cancellation from the confirmation toast
  const handleConfirmCancelOrder = async () => {
    if (!confirmCancelOrder) return;
    const targetOrderId = confirmCancelOrder.id;
    setCancellingOrderId(targetOrderId);
    try {
      await cancelOrder(targetOrderId);
      setConfirmCancelOrder(null);
      await runMyOrdersSearch(searchOrderQuery, statusFilter);
    } finally {
      setCancellingOrderId(null);
    }
  };

  // 5. Go directly to Checkout with ONLY this product (do not add to cart)
  const handleBuyAgain = (item: CartItem) => {
    startBuyNow({
      product: item.product,
      quantity: item.quantity,
      selectedColor: item.selectedColor,
      selectedSize: item.selectedSize,
      selectedStorage: item.selectedStorage,
    });
  };

  // 6. Generate & download PDF invoice for this specific order_id
  const handleDownloadInvoice = (order: Order) => {
    try {
      downloadOrderInvoicePdf(order, storeSettings, currency);
      showToast(
        'Invoice Downloaded',
        `PDF invoice for ${order.id} saved to downloads`,
        'success'
      );
    } catch (err) {
      console.error('Failed to generate invoice PDF:', err);
      showToast('Invoice Error', 'Could not generate invoice PDF', 'error');
    }
  };

  // 7. Open Return / Replace popup and fetch return reasons from backend attributes
  const openReturnModal = async (order: Order) => {
    const existingForOrder = userReturnRequests.filter(
      (r) => r.order_id.toLowerCase() === order.id.toLowerCase()
    );
    const firstEligibleItem =
      order.items.find(
        (it) =>
          !existingForOrder.some(
            (r) => r.product_id.toLowerCase() === it.product.id.toLowerCase()
          )
      ) || order.items[0];

    setReturnModalOrder(order);
    setReturnProductId(firstEligibleItem?.product.id || '');
    setReturnActionType('Return');
    setReturnReasonNotes('');

    if (returnReasonOptions.length > 0) {
      setReturnReasonCategory(returnReasonOptions[0].value);
      return;
    }

    setReturnReasonCategory('');
    setReturnReasonsLoading(true);
    try {
      const list = await fetchReturnReasonsMaster(companyCode);
      setReturnReasonOptions(list);
      setReturnReasonCategory(list[0]?.value || '');
    } catch (err) {
      console.error('Failed to load return reasons:', err);
      setReturnReasonOptions([]);
    } finally {
      setReturnReasonsLoading(false);
    }
  };

  // 8. Submit Return / Replace request to backend (tbl_return_requests)
  const handleSubmitReturnRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalOrder || !authUser?.id || isSubmittingReturn) return;

    const selectedItem =
      returnModalOrder.items.find((it) => it.product.id === returnProductId) ||
      returnModalOrder.items[0];

    if (!selectedItem) {
      showToast('Select Product', 'Please choose a product to return or replace', 'error');
      return;
    }

    if (!returnReasonCategory.trim()) {
      showToast('Reason Required', 'Please select a return reason', 'error');
      return;
    }

    const trimmedNotes = returnReasonNotes.trim();
    if (returnReasonCategory.trim().toLowerCase() === 'other' && !trimmedNotes) {
      showToast('Reason Required', 'Please enter details for your return reason', 'error');
      return;
    }

    const combinedReason = trimmedNotes
      ? `[${returnActionType}] ${returnReasonCategory} - ${trimmedNotes}`
      : `[${returnActionType}] ${returnReasonCategory}`;

    const computedRefundAmount =
      selectedItem.product.price * selectedItem.quantity > 0
        ? selectedItem.product.price * selectedItem.quantity
        : returnModalOrder.totalAmount;

    const nowIso = new Date().toISOString();

    setIsSubmittingReturn(true);
    try {
      const res = await insertReturnRequestApi({
        return_id: '',
        order_id: returnModalOrder.id,
        order_number: returnModalOrder.orderNumber || returnModalOrder.id,
        customer_name:
          returnModalOrder.deliveryAddress?.name || authUser.name || 'Customer',
        product_id: selectedItem.product.id,
        product_title: selectedItem.product.title,
        return_reason: combinedReason,
        refund_amount: computedRefundAmount,
        requested_date: nowIso,
        return_status: 'Requested',
        company_code: companyCode,
        location_code: locationCode,
        created_by: authUser.id,
        created_date: nowIso,
      });

      if (!res.success) {
        showToast(
          'Request Failed',
          res.message || 'Could not submit return request',
          'error'
        );
        return;
      }

      showToast(
        'Return Request Submitted',
        `Your ${returnActionType.toLowerCase()} request for ${returnModalOrder.id} has been sent for review`,
        'success'
      );
      setReturnModalOrder(null);
      await loadUserReturnRequests();
    } catch (err) {
      console.error('Failed to submit return request:', err);
      showToast(
        'Request Error',
        (err as Error).message || 'Could not submit return request',
        'error'
      );
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const getStatusBadge = (status: Order['status']) => {
    switch (status) {
      case 'Delivered':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-bold text-xs">
            <CheckCircle2 className="w-3.5 h-3.5" /> Delivered
          </span>
        );
      case 'Replaced':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 font-bold text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Replaced
          </span>
        );
      case 'Out for Delivery':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-bold text-xs animate-pulse">
            <Truck className="w-3.5 h-3.5" /> Out for Delivery
          </span>
        );
      case 'Shipped':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 font-bold text-xs">
            <Package className="w-3.5 h-3.5" /> Shipped
          </span>
        );
      case 'Cancelled':
      case 'Returned':
      case 'Refunded':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 font-bold text-xs">
            <XCircle className="w-3.5 h-3.5" /> {status}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-400 font-bold text-xs">
            <Clock className="w-3.5 h-3.5" /> {status}
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Page Title, Live Search Bar & Backend Status Dropdown */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-pink-200 dark:border-slate-800 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-display">
            My Orders & Shipments
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track active shipments, download GST invoices, or manage returns.
          </p>
        </div>

        {/* Search bar + Order Status dropdown side by side */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          <div className="flex-1 sm:w-72 flex items-stretch rounded-xl bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
            <input
              type="text"
              placeholder="Search by order ID, # or product..."
              value={searchOrderQuery}
              onChange={(e) => setSearchOrderQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runMyOrdersSearch(searchOrderQuery, statusFilter);
                }
              }}
              className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => runMyOrdersSearch(searchOrderQuery, statusFilter)}
              title="Search Orders"
              aria-label="Search Orders"
              className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-pink-500 cursor-pointer"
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
        </div>
      </div>

      {/* Order Cards List */}
      {isLoadingOrders && displayedOrders.length === 0 ? (
        <div className="text-center py-16 px-4 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 text-xs text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
          <span>Loading your orders and shipment details...</span>
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="text-center py-16 px-4 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800">
          <Package className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            No matching orders found
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Try changing the status filter or clearing your search query.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('All');
              setSearchOrderQuery('');
              runMyOrdersSearch('', 'All');
            }}
            className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {displayedOrders.map((order) => (
            <div
              key={order.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden shadow-xs"
            >
              {/* Order Header Ribbon */}
              <div className="bg-pink-50 dark:bg-slate-800/50 p-4 border-b border-pink-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex flex-wrap items-center gap-4 sm:gap-8">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                      Order Placed
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {order.date}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                      Total Amount
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {formatPrice(order.totalAmount)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                      Ship To
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[150px] block">
                      {order.deliveryAddress?.name}
                      {order.deliveryAddress?.city ? ` (${order.deliveryAddress.city})` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-200 text-xs">
                    {order.id}
                  </span>
                  {getStatusBadge(order.status)}
                </div>
              </div>

              {/* Items in order */}
              <div className="p-4 sm:p-6 divide-y divide-pink-100 dark:divide-slate-800">
                {order.items.map((item, i) => (
                  <div
                    key={i}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        onClick={() => navigate('product-detail', { id: item.product.id })}
                        className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-pink-100 dark:bg-slate-800 cursor-pointer"
                      >
                        <ProductImage
                          src={item.product.image}
                          alt={item.product.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600 dark:text-pink-400">
                          {item.product.brand}
                        </span>
                        <h4
                          onClick={() => navigate('product-detail', { id: item.product.id })}
                          className="text-sm font-bold text-slate-900 dark:text-white hover:text-pink-600 cursor-pointer transition-colors line-clamp-1"
                        >
                          {item.product.title}
                        </h4>
                        <div className="text-[11px] text-slate-500">
                          Qty: {item.quantity} ·{' '}
                          {item.selectedColor || item.selectedStorage || 'Standard'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                      <span className="font-extrabold text-slate-900 dark:text-white tabular-nums text-sm">
                        {formatPrice(item.product.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBuyAgain(item)}
                        className="px-3 py-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Buy Again
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Card Footer Controls */}
              <div className="bg-pink-50/50 dark:bg-slate-800/30 p-4 border-t border-pink-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="text-slate-500">
                  <span className="font-medium">Estimated: </span>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {order.estimatedDelivery}
                  </strong>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenTracking(order)}
                    className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-semibold cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Track Shipment</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadInvoice(order)}
                    className="px-3 py-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-pink-100 dark:hover:bg-slate-800 cursor-pointer font-medium flex items-center gap-1.5"
                    title="Download PDF Tax Invoice"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Invoice</span>
                  </button>

                  {/* Cancel Order (opens confirmation toast) */}
                  {['Order Placed', 'Confirmed', 'Processing'].includes(order.status) && (
                    <button
                      type="button"
                      disabled={cancellingOrderId === order.id}
                      onClick={() => setConfirmCancelOrder(order)}
                      className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                    >
                      {cancellingOrderId === order.id ? 'Cancelling...' : 'Cancel Order'}
                    </button>
                  )}

                  {/* Return / Replacement status badges & action button */}
                  {(() => {
                    const orderReturns = userReturnRequests.filter(
                      (r) => r.order_id.toLowerCase() === order.id.toLowerCase()
                    );
                    const allItemsRequested =
                      order.items.length > 0 &&
                      order.items.every((it) =>
                        orderReturns.some(
                          (r) => r.product_id.toLowerCase() === it.product.id.toLowerCase()
                        )
                      );

                    if (order.status !== 'Delivered' && orderReturns.length === 0) {
                      return null;
                    }

                    return (
                      <div className="flex flex-wrap items-center gap-2">
                        {orderReturns.map((ret) => {
                          const reqType = getReturnRequestType(ret.return_reason);
                          const isReplace = reqType === 'Replace';
                          return (
                            <span
                              key={ret.return_id}
                              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${
                                isReplace
                                  ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-900/50 text-teal-700 dark:text-teal-400'
                                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50 text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {isReplace ? 'Replacement' : 'Return'}: {ret.return_status}
                            </span>
                          );
                        })}
                        {order.status === 'Delivered' && !allItemsRequested && (
                          <button
                            type="button"
                            onClick={() => openReturnModal(order)}
                            className="px-3 py-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-pink-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Return / Replace</span>
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cancel Order Confirmation Toast */}
      {confirmCancelOrder && (
        <div className="fixed bottom-6 right-6 z-50 w-full max-w-sm bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl shadow-2xl p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Cancel this order?
                </h4>
                <button
                  type="button"
                  disabled={cancellingOrderId === confirmCancelOrder.id}
                  onClick={() => setConfirmCancelOrder(null)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Are you sure you want to cancel{' '}
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {confirmCancelOrder.id}
                </span>
                ? This action cannot be undone.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1 text-xs">
            <button
              type="button"
              disabled={cancellingOrderId === confirmCancelOrder.id}
              onClick={() => setConfirmCancelOrder(null)}
              className="px-3.5 py-1.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              Keep Order
            </button>
            <button
              type="button"
              disabled={cancellingOrderId === confirmCancelOrder.id}
              onClick={handleConfirmCancelOrder}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {cancellingOrderId === confirmCancelOrder.id && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>
                {cancellingOrderId === confirmCancelOrder.id
                  ? 'Cancelling...'
                  : 'Yes, Cancel Order'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Live Order Tracking Timeline Modal (Fetched on click) */}
      {selectedTrackingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl border border-pink-200 dark:border-slate-800 p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-pink-100 dark:border-slate-800 mb-6">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600 block">
                  Airway Tracking
                </span>
                <h3 className="font-bold text-base font-mono text-slate-900 dark:text-white">
                  {selectedTrackingOrder.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTrackingOrder(null)}
                className="p-1 rounded-lg hover:bg-pink-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Status summary banner */}
            <div className="p-4 rounded-xl bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-900/50 mb-6 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                  Current Status
                </span>
                <strong className="text-sm font-bold text-slate-900 dark:text-white">
                  {selectedTrackingOrder.status}
                </strong>
              </div>
              <div className="text-right">
                <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                  Expected Handover
                </span>
                <strong className="text-emerald-600 font-bold">
                  {selectedTrackingOrder.estimatedDelivery}
                </strong>
              </div>
            </div>

            {/* Backend Tracking Timeline */}
            {trackingLoading ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
                <span>Fetching live shipment tracking history...</span>
              </div>
            ) : trackingSteps.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No tracking updates recorded yet for this order.
              </div>
            ) : (
              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-pink-100 dark:before:bg-slate-700">
                {trackingSteps.map((step, idx) => (
                  <div key={step.tracking_step_id || idx} className="relative">
                    <div
                      className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        step.is_completed
                          ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 dark:ring-emerald-950'
                          : 'bg-pink-100 text-slate-500'
                      }`}
                    >
                      {step.is_completed ? '✓' : step.tracking_sequence || idx + 1}
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white">
                          {step.tracking_status}
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                          {step.tracking_date_display}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {step.tracking_description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-8 pt-4 border-t border-pink-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTrackingOrder(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-xs cursor-pointer"
              >
                Close Tracking View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Return / Replace Request Modal */}
      {returnModalOrder && (() => {
        const orderReturns = userReturnRequests.filter(
          (r) => r.order_id.toLowerCase() === returnModalOrder.id.toLowerCase()
        );
        const selectedItem =
          returnModalOrder.items.find((it) => it.product.id === returnProductId) ||
          returnModalOrder.items[0];
        const estimatedRefund = selectedItem
          ? selectedItem.product.price * selectedItem.quantity
          : returnModalOrder.totalAmount;

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-pink-200 dark:border-slate-800 p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-4 border-b border-pink-100 dark:border-slate-800 mb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600 block">
                    Return / Replace Request
                  </span>
                  <h3 className="font-bold text-base font-mono text-slate-900 dark:text-white">
                    {returnModalOrder.id}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={isSubmittingReturn}
                  onClick={() => setReturnModalOrder(null)}
                  className="p-1 rounded-lg hover:bg-pink-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitReturnRequest} className="space-y-4 text-xs">
                {/* Product Selector */}
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                    Select Item from Order *
                  </label>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {returnModalOrder.items.map((item, idx) => {
                      const alreadyRequested = orderReturns.some(
                        (r) => r.product_id.toLowerCase() === item.product.id.toLowerCase()
                      );
                      const isSelected = returnProductId === item.product.id;

                      return (
                        <label
                          key={`${item.product.id}-${idx}`}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all ${
                            alreadyRequested
                              ? 'opacity-50 cursor-not-allowed border-pink-200 dark:border-slate-800 bg-pink-50 dark:bg-slate-800/30'
                              : isSelected
                                ? 'cursor-pointer border-pink-600 bg-pink-50/50 dark:bg-pink-950/30'
                                : 'cursor-pointer border-pink-200 dark:border-slate-700 hover:border-pink-200'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="radio"
                              name="return_product"
                              disabled={alreadyRequested || isSubmittingReturn}
                              checked={isSelected}
                              onChange={() => setReturnProductId(item.product.id)}
                              className="accent-pink-600"
                            />
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-pink-100 dark:bg-slate-800">
                              <ProductImage
                                src={item.product.image}
                                alt={item.product.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">
                                {item.product.title}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Qty: {item.quantity}
                                {alreadyRequested ? ' · Already Requested' : ''}
                              </div>
                            </div>
                          </div>
                          <span className="font-bold tabular-nums shrink-0 text-slate-900 dark:text-white">
                            {formatPrice(item.product.price * item.quantity)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Request Type: Return vs Replace */}
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                    Request Type *
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['Return', 'Replace'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        disabled={isSubmittingReturn}
                        onClick={() => setReturnActionType(type)}
                        className={`py-2.5 rounded-xl border font-bold cursor-pointer transition-all ${
                          returnActionType === type
                            ? 'border-pink-600 bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400'
                            : 'border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {type === 'Return' ? 'Return for Refund' : 'Replace Item'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Return Reason Dropdown (Backend Attributes) */}
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Reason for {returnActionType} *
                  </label>
                  <select
                    required
                    disabled={
                      isSubmittingReturn ||
                      returnReasonsLoading ||
                      returnReasonOptions.length === 0
                    }
                    value={returnReasonCategory}
                    onChange={(e) => setReturnReasonCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-60"
                  >
                    {returnReasonsLoading ? (
                      <option value="">Loading return reasons...</option>
                    ) : returnReasonOptions.length === 0 ? (
                      <option value="">No return reasons configured</option>
                    ) : (
                      returnReasonOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                  {returnReasonOptions.find((o) => o.value === returnReasonCategory)
                    ?.description && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      {
                        returnReasonOptions.find((o) => o.value === returnReasonCategory)
                          ?.description
                      }
                    </p>
                  )}
                </div>

                {/* Additional Details */}
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Additional Details{' '}
                    {returnReasonCategory.trim().toLowerCase() === 'other'
                      ? '*'
                      : '(Optional)'}
                  </label>
                  <textarea
                    rows={3}
                    required={returnReasonCategory.trim().toLowerCase() === 'other'}
                    disabled={isSubmittingReturn}
                    placeholder="Describe the issue briefly to help us process your request faster..."
                    value={returnReasonNotes}
                    onChange={(e) => setReturnReasonNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>

                {/* Refund Summary Strip */}
                <div className="p-3.5 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      {returnActionType === 'Return'
                        ? 'Estimated Refund Amount'
                        : 'Replacement Item Value'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Customer: {returnModalOrder.deliveryAddress?.name || authUser?.name}
                    </span>
                  </div>
                  <span className="text-base font-extrabold tabular-nums text-pink-600 dark:text-pink-400">
                    {formatPrice(estimatedRefund)}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isSubmittingReturn}
                    onClick={() => setReturnModalOrder(null)}
                    className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingReturn || !returnProductId || !returnReasonCategory}
                    className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isSubmittingReturn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {isSubmittingReturn ? 'Submitting...' : `Submit ${returnActionType} Request`}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
};