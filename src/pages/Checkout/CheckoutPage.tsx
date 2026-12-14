import React, { useState, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { Address, Coupon } from '../../types';
import { ProductImage } from '../../components/Common/ProductImage';
import {
  MapPin,
  Truck,
  CheckCircle2,
  CreditCard,
  QrCode,
  ShieldCheck,
  ArrowRight,
  Plus,
  Edit2,
  Trash2,
  Lock,
  Loader2,
  ChevronRight,
  Smartphone,
  Banknote,
  Building,
  LogIn,
  UserPlus,
  UserCheck,
  AlertTriangle,
  Tag, 
  X
} from 'lucide-react';
import {
  calculateOrderSummaryApi,
  OrderSummaryCalculation,
} from '../../services/orderService';
import {
  fetchCountriesMaster,
  CountryOption,
} from '../../services/attributeMasterService';
import { fetchSuggestedCouponsApi } from '../../services/couponService';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    buyNowItem,
    cartTotalCount,
    cartSubtotal,
    cartDiscount,
    cartCouponDiscount,
    cartTax,
    cartShipping,
    cartGrandTotal,
    appliedCoupon,
    couponsList,
    categoriesList,
    addresses,
    addressesLoading,
    selectedAddressId,
    setSelectedAddressId,
    addAddress,
    placeOrder,
    formatPrice,
    navigate,
    showToast,
    isAuthenticated,
    authUser,
    storeSettings,
  } = useShop();

  // Multi-step: 1 = Address, 2 = Payment & Review
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // Default Delivery Speed (sent to backend)
  const deliverySpeed: 'Standard' | 'Express' | 'Scheduled' = 'Standard';

  // Payment Method
  const [paymentMethod, setPaymentMethod] = useState<string>('upi');
  const [upiId, setUpiId] = useState('vroy@okhdfcbank');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [isProcessing, setIsProcessing] = useState(false);

  const companyCode =
    (storeSettings as { companyCode?: string; company_code?: string }).companyCode ||
    (storeSettings as { companyCode?: string; company_code?: string }).company_code ||
    'YJKT';
  const locationCode =
    (storeSettings as { locationCode?: string; location_code?: string }).locationCode ||
    (storeSettings as { locationCode?: string; location_code?: string }).location_code ||
    'PON001';

  const isDirectBuyNow = Boolean(buyNowItem);
  const checkoutItems = buyNowItem ? [buyNowItem] : cart;
  const checkoutTotalCount = buyNowItem ? buyNowItem.quantity : cartTotalCount;

  const [couponInput, setCouponInput] = useState(isDirectBuyNow ? '' : appliedCoupon?.code || '');
  const [activeCouponCode, setActiveCouponCode] = useState(
    isDirectBuyNow ? '' : appliedCoupon?.code || ''
  );
  const [directAppliedCoupon, setDirectAppliedCoupon] = useState<Coupon | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [backendSummary, setBackendSummary] = useState<OrderSummaryCalculation | null>(null);

  const [suggestedCoupons, setSuggestedCoupons] = useState<Coupon[]>([]);

  // Helper: check if a coupon applies to the single buyNowItem category
  const isCouponCategoryValidForBuyNow = (coupon: Coupon): boolean => {
    const cCat = String(coupon.category || '').trim().toUpperCase();
    if (!cCat || cCat === 'ALL') return true;
    if (!buyNowItem) return false;

    const prodCat = String(buyNowItem.product.category || '').trim().toUpperCase();
    if (prodCat === cCat) return true;

    const matchedCat = categoriesList.find(
      (cat) =>
        String(cat.id || '').trim().toUpperCase() === cCat ||
        String(cat.name || '').trim().toUpperCase() === cCat
    );
    if (!matchedCat) return false;

    return (
      String(matchedCat.id || '').trim().toUpperCase() === prodCat ||
      String(matchedCat.name || '').trim().toUpperCase() === prodCat
    );
  };

  // Single-item totals for Buy Again (never touches cart)
  const directUnitOriginal = buyNowItem
    ? buyNowItem.product.originalPrice > 0
      ? buyNowItem.product.originalPrice
      : buyNowItem.product.price
    : 0;
  const directSubtotal = buyNowItem ? directUnitOriginal * buyNowItem.quantity : 0;
  const directSellingTotal = buyNowItem ? buyNowItem.product.price * buyNowItem.quantity : 0;
  const directProductDiscount = Math.max(0, directSubtotal - directSellingTotal);

  let directCouponDiscount = 0;
  if (isDirectBuyNow && directAppliedCoupon && directSellingTotal >= (directAppliedCoupon.minSpend || 0)) {
    if (directAppliedCoupon.flatDiscount && directAppliedCoupon.flatDiscount > 0) {
      directCouponDiscount = directAppliedCoupon.flatDiscount;
    } else if (directAppliedCoupon.discountPercent && directAppliedCoupon.discountPercent > 0) {
      const calc = Math.round(((directSellingTotal * directAppliedCoupon.discountPercent) / 100) * 100) / 100;
      directCouponDiscount =
        directAppliedCoupon.maxDiscount && directAppliedCoupon.maxDiscount > 0
          ? Math.min(calc, directAppliedCoupon.maxDiscount)
          : calc;
    }
    directCouponDiscount = Math.min(directCouponDiscount, directSellingTotal);
  }

  const directShipping =
    directSellingTotal === 0 || directSellingTotal > storeSettings.freeShippingThreshold ? 0 : 199;
  const directTaxable = Math.max(0, directSellingTotal - directCouponDiscount);
  const directTax = Math.round(directTaxable * (storeSettings.gstRate / 100) * 100) / 100;
  const directGrandTotal = directTaxable + directTax + directShipping;

  // Validate and apply coupon strictly against buyNowItem
  const applyDirectCoupon = (codeToApply: string, showFeedback = false) => {
    const normalized = codeToApply.trim().toUpperCase();
    if (!normalized) {
      setDirectAppliedCoupon(null);
      setActiveCouponCode('');
      return;
    }

    const found = couponsList.find((c) => c.code.trim().toUpperCase() === normalized);
    const todayStr = new Date().toISOString().slice(0, 10);

    if (!found || found.active === false) {
      setDirectAppliedCoupon(null);
      setActiveCouponCode('');
      if (showFeedback) showToast('Invalid Coupon', 'Invalid or inactive coupon code.', 'error');
      return;
    }

    if (found.expiryDate && found.expiryDate.slice(0, 10) < todayStr) {
      setDirectAppliedCoupon(null);
      setActiveCouponCode('');
      if (showFeedback) showToast('Invalid Coupon', 'This coupon has expired.', 'error');
      return;
    }

    if (!isCouponCategoryValidForBuyNow(found)) {
      setDirectAppliedCoupon(null);
      setActiveCouponCode('');
      if (showFeedback) {
        showToast(
          'Invalid Coupon',
          'This coupon is not applicable to this product category.',
          'error'
        );
      }
      return;
    }

    if (directSellingTotal < (found.minSpend || 0)) {
      setDirectAppliedCoupon(null);
      setActiveCouponCode('');
      if (showFeedback) {
        showToast(
          'Invalid Coupon',
          `Minimum spend of ${found.minSpend} required.`,
          'error'
        );
      }
      return;
    }

    setDirectAppliedCoupon(found);
    setActiveCouponCode(found.code.trim().toUpperCase());
    if (showFeedback) {
      showToast('Coupon Applied', `Coupon ${found.code} applied successfully.`, 'success');
    }
  };

  useEffect(() => {
    // Buy Again mode: filter suggested coupons for ONLY buyNowItem
    if (isDirectBuyNow) {
      const todayStr = new Date().toISOString().slice(0, 10);
      const eligible = couponsList.filter((cp) => {
        if (cp.active === false || cp.showSuggestion === false) return false;
        if (cp.expiryDate && cp.expiryDate.slice(0, 10) < todayStr) return false;
        if (directSellingTotal < (cp.minSpend || 0)) return false;
        return isCouponCategoryValidForBuyNow(cp);
      });
      setSuggestedCoupons(eligible);
      return;
    }

    // Normal Cart Checkout mode (unchanged)
    if (!isAuthenticated || !authUser?.id || cart.length === 0) {
      setSuggestedCoupons([]);
      return;
    }

    let isMounted = true;
    const loadSuggestedCoupons = async () => {
      const list = await fetchSuggestedCouponsApi({
        user_id: authUser.id,
        company_code: companyCode,
        location_code: locationCode,
      });
      if (isMounted) {
        setSuggestedCoupons(list);
      }
    };

    loadSuggestedCoupons();
    return () => {
      isMounted = false;
    };
  }, [
    isDirectBuyNow,
    buyNowItem?.product.id,
    directSellingTotal,
    couponsList,
    isAuthenticated,
    authUser?.id,
    cart.length,
    companyCode,
    locationCode,
  ]);

  const fetchBackendSummary = async (codeToApply: string, showFeedback = false) => {
    if (isDirectBuyNow || !authUser?.id) return;
    setSummaryLoading(true);
    try {
      const res = await calculateOrderSummaryApi({
        user_id: authUser.id,
        coupon_code: codeToApply.trim().toUpperCase(),
        company_code: companyCode,
        location_code: locationCode,
      });

      if (res.success && res.data) {
        setBackendSummary(res.data);
        if (codeToApply.trim()) {
          if (res.data.coupon_valid) {
            setActiveCouponCode(res.data.applied_coupon_code || codeToApply.trim().toUpperCase());
            if (showFeedback) showToast('Coupon Applied', res.data.coupon_message, 'success');
          } else {
            setActiveCouponCode('');
            if (showFeedback) showToast('Invalid Coupon', res.data.coupon_message, 'error');
          }
        } else {
          setActiveCouponCode('');
        }
      }
    } catch (err) {
      console.error('Failed to calculate order summary:', err);
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    if (isDirectBuyNow) {
      setBackendSummary(null);
      return;
    }
    if (isAuthenticated && authUser?.id && cart.length > 0) {
      fetchBackendSummary(activeCouponCode, false);
    }
  }, [isDirectBuyNow, isAuthenticated, authUser?.id, cart.length, companyCode, locationCode]);

  const handleApplyCheckoutCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    if (isDirectBuyNow) {
      applyDirectCoupon(couponInput.trim(), true);
      return;
    }
    await fetchBackendSummary(couponInput.trim(), true);
  };

  const handleRemoveCheckoutCoupon = async () => {
    setCouponInput('');
    setActiveCouponCode('');
    if (isDirectBuyNow) {
      setDirectAppliedCoupon(null);
      showToast('Coupon Removed', 'Coupon discount removed', 'info');
      return;
    }
    await fetchBackendSummary('', false);
    showToast('Coupon Removed', 'Coupon discount removed', 'info');
  };

  const displaySubtotal = isDirectBuyNow
    ? directSubtotal
    : backendSummary
      ? backendSummary.subtotal_amount
      : cartSubtotal;
  const displayProductDiscount = isDirectBuyNow
    ? directProductDiscount
    : backendSummary
      ? backendSummary.product_discount
      : cartDiscount;
  const displayCouponDiscount = isDirectBuyNow
    ? directCouponDiscount
    : backendSummary
      ? backendSummary.coupon_discount
      : cartCouponDiscount;
  const displayTax = isDirectBuyNow
    ? directTax
    : backendSummary
      ? backendSummary.tax_amount
      : cartTax;
  const displayShipping = isDirectBuyNow
    ? directShipping
    : backendSummary
      ? backendSummary.shipping_fee
      : cartShipping;
  const displayGrandTotal = isDirectBuyNow
    ? directGrandTotal
    : backendSummary
      ? backendSummary.total_amount
      : cartGrandTotal;
  const displayGstRate = isDirectBuyNow
    ? storeSettings.gstRate
    : backendSummary
      ? backendSummary.gst_rate
      : storeSettings.gstRate;

  // New Address Form Modal
  const [isNewAddressOpen, setIsNewAddressOpen] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [newAddrName, setNewAddrName] = useState('');
  const [newAddrPhone, setNewAddrPhone] = useState('');
  const [newAddrLine, setNewAddrLine] = useState('');
  const [newAddrLocality, setNewAddrLocality] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('Mumbai');
  const [newAddrState, setNewAddrState] = useState('Maharashtra');
  const [newAddrPincode, setNewAddrPincode] = useState('400026');
  const [newAddrType, setNewAddrType] = useState<'Home' | 'Work'>('Home');

  const [newAddrCountry, setNewAddrCountry] = useState('');
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);

  useEffect(() => {
    let active = true;
    const loadCountries = async () => {
      setCountriesLoading(true);
      try {
        const list = await fetchCountriesMaster(companyCode);
        if (!active) return;
        setCountryOptions(list);
        if (list.length > 0) {
          setNewAddrCountry((prev) =>
            prev && list.some((c) => c.value === prev) ? prev : list[0].value
          );
        } else {
          setNewAddrCountry('');
        }
      } finally {
        if (active) setCountriesLoading(false);
      }
    };

    loadCountries();
    return () => {
      active = false;
    };
  }, [companyCode]);

  const selectedAddress =
    addresses.find((a) => a.id === selectedAddressId) || addresses[0];

  const handleAddNewAddress = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!newAddrName || !newAddrPhone || !newAddrLine) {
    showToast('Incomplete Address', 'Please provide contact and address details', 'error');
    return;
  }

  setIsSavingAddress(true);
  try {
    const saved = await addAddress({
      name: newAddrName,
      phone: newAddrPhone,
      addressLine: newAddrLine,
      locality: newAddrLocality,
      city: newAddrCity,
      state: newAddrState,
      pincode: newAddrPincode,
        country: newAddrCountry,
        type: newAddrType,
        isDefault: false,
      });

    if (saved) {
      setIsNewAddressOpen(false);
      setNewAddrName('');
      setNewAddrPhone('');
      setNewAddrLine('');
      setNewAddrLocality('');
    }
  } finally {
    setIsSavingAddress(false);
  }
};

  const handleFinalOrderPlacement = async () => {
    if (isProcessing) return;
    if (!selectedAddress) {
      showToast('Address Required', 'Please select or add a delivery address before placing your order', 'error');
      setCurrentStep(1);
      return;
    }
    setIsProcessing(true);

    let paymentMethodLabel = 'Instant UPI';
    if (paymentMethod === 'card') paymentMethodLabel = 'HDFC Regalia Visa (•••• 9042)';
    else if (paymentMethod === 'netbanking') paymentMethodLabel = `Net Banking (${selectedBank})`;
    else if (paymentMethod === 'cod') paymentMethodLabel = 'Cash on Delivery (COD)';

    try {
      const order = await placeOrder(deliverySpeed, paymentMethodLabel, {
        subtotal_amount: displaySubtotal,
        product_discount: displayProductDiscount,
        coupon_code: activeCouponCode || null,
        coupon_discount: displayCouponDiscount,
        shipping_fee: displayShipping,
        tax_amount: displayTax,
        total_amount: displayGrandTotal,
      });
      if (order) {
        navigate('order-success', { orderId: order.id });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  if (checkoutItems.length === 0 && !isProcessing) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
          No items currently ready for checkout
        </h2>
        <button
          onClick={() => navigate('products')}
          className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-xs"
        >
          Return to Shopping
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Checkout Progress Stepper */}
      <div className="max-w-2xl mx-auto mb-10">
        <div className="flex items-center justify-between relative">
          <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-200 dark:bg-slate-800 -z-0" />

          {/* Step 1 */}
          <div className="relative z-10 flex flex-col items-center">
            <button
              onClick={() => setCurrentStep(1)}
              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${
                currentStep >= 1
                  ? 'bg-indigo-600 text-white ring-4 ring-indigo-100 dark:ring-indigo-950/60'
                  : 'bg-slate-200 text-slate-500'
              }`}
            >
              1
            </button>
            <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5">
              Destination
            </span>
          </div>

          {/* Step 2 */}
          <div className="relative z-10 flex flex-col items-center">
            <button
              onClick={() => {
                if (!selectedAddress) {
                  showToast('Address Required', 'Please select or add a delivery address first', 'error');
                  return;
                }
                setCurrentStep(2);
              }}
              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${
                currentStep === 2
                  ? 'bg-indigo-600 text-white ring-4 ring-indigo-100 dark:ring-indigo-950/60'
                  : 'bg-slate-200 text-slate-500'
              }`}
            >
              2
            </button>
            <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5">
              Payment & Review
            </span>
          </div>
        </div>
      </div>

      {/* Authentication Status Banner for Guest / Signed-In Users */}
      <div className="mb-6">
        {!isAuthenticated ? (
          <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <LogIn className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {storeSettings.enableGuestCheckout
                    ? 'Checking out as Guest Shopper'
                    : 'Sign In Required to Complete Order'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {storeSettings.enableGuestCheckout
                    ? 'Sign in for 1-click saved addresses, or register as a 1st-time user to unlock YJK10 (10% Off).'
                    : 'Guest checkout is currently disabled by Store Admin. Please sign in or register to continue.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => navigate('auth', { mode: 'signin' })}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                onClick={() => navigate('auth', { mode: 'signup' })}
                className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>1st-Time Sign Up</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="px-4 py-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold">
              <UserCheck className="w-4 h-4" />
              <span>
                Signed in as <strong>{authUser?.name}</strong> ({authUser?.tier})
              </span>
            </div>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-500">
              Verified Priority Checkout
            </span>
          </div>
        )}
      </div>

      {!isAuthenticated && !storeSettings.enableGuestCheckout ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Authentication Required for Checkout
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Store policy requires verified member sign-in before placing an order. Your cart items are safely preserved.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => navigate('auth', { mode: 'signin' })}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
            >
              Sign In to Continue
            </button>
            <button
              onClick={() => navigate('auth', { mode: 'signup' })}
              className="px-6 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Interactive Step Content (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* STEP 1: Address Selection */}
          {currentStep === 1 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-indigo-600" />
                    1. Select Delivery Destination
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Orders will be dispatched with tamper-proof security holograms.
                  </p>
                </div>
                <button
                  onClick={() => setIsNewAddressOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Address</span>
                </button>
              </div>

              {addressesLoading ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Loading your saved delivery destinations...
                </div>
              ) : addresses.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                  No saved addresses found. Click &quot;Add New Address&quot; above to add one.
                </div>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {addresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id;
                  return (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`p-4 rounded-xl border text-left cursor-pointer transition-all relative ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30 ring-2 ring-indigo-600'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {addr.name}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 uppercase">
                          {addr.type}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {addr.addressLine}, {addr.locality}
                      </p>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                        {addr.city}, {addr.state} - {addr.pincode}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">Phone: {addr.phone}</p>

                      {isSelected && (
                        <div className="mt-3 pt-2 border-t border-indigo-200 dark:border-indigo-900/60 flex items-center gap-1 text-[11px] font-bold text-indigo-600">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Selected for Delivery
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              )}

              <div className="pt-4 flex justify-end">
                <button
  disabled={!selectedAddress}
  onClick={() => setCurrentStep(2)}
  className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-md"
>
                  <span>Continue to Payment & Review</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Payment Method & Item Review */}
          {currentStep === 2 && (
            <div className="space-y-6">
              {/* Payment Method Simulator */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
                <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-indigo-600" />
                      2. Select Payment Instrument (Simulated)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Demonstration environment only. No actual financial transaction will be charged.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 cursor-pointer shrink-0"
                  >
                    ← Back to Destination
                  </button>
                </div>
                  

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'upi', label: 'Instant UPI', icon: Smartphone },
                    { id: 'card', label: 'Credit / Debit Card', icon: CreditCard },
                    { id: 'netbanking', label: 'Net Banking', icon: Building },
                    ...(storeSettings.enableCod
                      ? [{ id: 'cod', label: 'Cash on Delivery', icon: Banknote }]
                      : []),
                  ].map((pm) => {
                    const Icon = pm.icon;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`p-3.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                          paymentMethod === pm.id
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 font-bold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="text-xs">{pm.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Sub-form based on selected payment method */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-xs">
                  {paymentMethod === 'upi' && (
                    <div className="space-y-3">
                      <span className="font-bold text-slate-900 dark:text-white block">
                        Pay via UPI Virtual Payment Address (VPA)
                      </span>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="e.g. mobile@okhdfcbank"
                          className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          className="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold rounded-lg"
                        >
                          Verify VPA
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <QrCode className="w-4 h-4 text-indigo-600" />
                        <span>Dynamic merchant QR code will be generated upon authorization.</span>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'card' && (
                    <div className="space-y-3">
                      <span className="font-bold text-slate-900 dark:text-white block">
                        Saved / New Card (Encrypted Tokenization)
                      </span>
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Card Number: •••• •••• •••• 9042"
                          defaultValue="•••• •••• •••• 9042"
                          className="col-span-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2"
                        />
                        <input
                          type="text"
                          placeholder="MM / YY"
                          defaultValue="08/29"
                          className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2"
                        />
                        <input
                          type="password"
                          placeholder="CVV: •••"
                          defaultValue="782"
                          className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2"
                        />
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'netbanking' && (
                    <div className="space-y-3">
                      <span className="font-bold text-slate-900 dark:text-white block">
                        Select Corporate / Retail Banking Portal
                      </span>
                      <select
                        value={selectedBank}
                        onChange={(e) => setSelectedBank(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                      >
                        <option>HDFC Bank Corporate</option>
                        <option>ICICI Bank Retail</option>
                        <option>State Bank of India</option>
                        <option>Axis Bank</option>
                        <option>Kotak Mahindra Bank</option>
                      </select>
                    </div>
                  )}

                  {paymentMethod === 'cod' && (
                    <div className="space-y-2">
                      <span className="font-bold text-slate-900 dark:text-white block">
                        Cash on Delivery Terms
                      </span>
                      <p className="text-slate-600 dark:text-slate-400">
                        Please keep exact cash or UPI QR scan ready at the time of delivery. A verification OTP will be sent to your mobile phone before handover.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Order Items Preview in Checkout */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Reviewing {checkoutTotalCount}{' '}
                    {checkoutTotalCount === 1 ? 'Item' : 'Items'} in Package
                  </h3>
                  {isDirectBuyNow && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                      Direct Reorder · Cart Untouched
                    </span>
                  )}
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {checkoutItems.map((item, idx) => (
                    <div key={idx} className="py-3 flex items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                          <ProductImage src={item.product.image} alt={item.product.title} className="w-full h-full object-cover" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
                            {item.product.title}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            Qty: {item.quantity} · {item.selectedColor || item.selectedStorage || 'Standard'}
                          </span>
                        </div>
                      </div>
                      <span className="font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {formatPrice(item.product.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Sticky Order Summary & Authorize Button (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4 sticky top-28">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Payment Summary
            </h3>

            {/* Coupon Code Input */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-indigo-600" />
                Have a Coupon Code?
              </span>
              {activeCouponCode ? (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs">
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {activeCouponCode}
                  </span>
                  <button
                    type="button"
                    disabled={summaryLoading}
                    onClick={handleRemoveCheckoutCoupon}
                    className="text-rose-600 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCheckoutCoupon} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    disabled={summaryLoading}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={summaryLoading || !couponInput.trim()}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {summaryLoading ? '...' : 'Apply'}
                  </button>
                </form>
              )}

              {/* Suggested Coupons from Backend (Mode CS) */}
              {suggestedCoupons.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block mb-1.5">
                    Suggested Coupons:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedCoupons.map((cp) => (
                        <button
                          key={cp.code}
                          type="button"
                          disabled={summaryLoading}
                          onClick={() => {
                            setCouponInput(cp.code);
                            if (isDirectBuyNow) {
                              applyDirectCoupon(cp.code, true);
                            } else {
                              fetchBackendSummary(cp.code, true);
                            }
                          }}
                          className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-dashed border-indigo-300 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-50 cursor-pointer"
                        >
                          {cp.code}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs divide-y divide-slate-100 dark:divide-slate-800">
              <div className="flex justify-between text-slate-600 dark:text-slate-400 pt-1">
                <span>Items Subtotal</span>
                <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                  {formatPrice(displaySubtotal)}
                </span>
              </div>

              {displayProductDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 pt-2">
                  <span>Product Savings</span>
                  <span className="tabular-nums font-bold">-{formatPrice(displayProductDiscount)}</span>
                </div>
              )}

              {displayCouponDiscount > 0 && (
                <div className="flex justify-between text-indigo-600 pt-2">
                  <span>Coupon ({activeCouponCode})</span>
                  <span className="tabular-nums font-bold">-{formatPrice(displayCouponDiscount)}</span>
                </div>
              )}

              <div className="flex justify-between text-slate-600 dark:text-slate-400 pt-2">
                <span>Taxes & GST ({displayGstRate}%)</span>
                <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                  {formatPrice(displayTax)}
                </span>
              </div>

              <div className="flex justify-between text-slate-600 dark:text-slate-400 pt-2">
                <span>Delivery Charges</span>
                <span className={`font-bold ${displayShipping === 0 ? 'text-emerald-600' : 'text-slate-900 dark:text-white'}`}>
                  {displayShipping === 0 ? 'FREE' : formatPrice(displayShipping)}
                </span>
              </div>

              <div className="flex justify-between text-sm font-black text-slate-900 dark:text-white pt-3">
                <span>Amount Payable</span>
                <span className="tabular-nums text-xl text-indigo-600 dark:text-indigo-400">
                  {formatPrice(displayGrandTotal)}
                </span>
              </div>
            </div>

            {/* Delivery address recap in summary */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 block mb-0.5">
                Delivering to:
              </span>
              <p className="text-slate-600 dark:text-slate-400 line-clamp-1">
                {selectedAddress?.name} · {selectedAddress?.city} ({selectedAddress?.pincode})
              </p>
            </div>

            <button
  onClick={handleFinalOrderPlacement}
  disabled={isProcessing || !selectedAddress}
  className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer"
>
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authorizing Digital Payment...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Authorize & Place Order ({formatPrice(displayGrandTotal)})</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Simulated Payment Gateway · Instant Demo Confirmation</span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Add New Address Modal */}
      {isNewAddressOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display mb-1">
              Add New Address
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter your complete address for accurate delivery routing.
            </p>

            <form onSubmit={handleAddNewAddress} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Contact Name</label>
                  <input
                    type="text"
                    required
                    value={newAddrName}
                    onChange={(e) => setNewAddrName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Mobile Phone</label>
                  <input
                    type="tel"
                    required
                    value={newAddrPhone}
                    onChange={(e) => setNewAddrPhone(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Street Address 1</label>
                <input
                  type="text"
                  required
                  placeholder="Building, flat, street"
                  value={newAddrLine}
                  onChange={(e) => setNewAddrLine(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Street Address 2</label>
                <input
                  type="text"
                  placeholder="Landmark, apartment, floor (optional)"
                  value={newAddrLocality}
                  onChange={(e) => setNewAddrLocality(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Country</label>
                  <select
                    required
                    disabled={countriesLoading || countryOptions.length === 0}
                    value={newAddrCountry}
                    onChange={(e) => setNewAddrCountry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {countriesLoading ? (
                      <option value="">Loading countries...</option>
                    ) : countryOptions.length === 0 ? (
                      <option value="">No countries available</option>
                    ) : (
                      countryOptions.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">State</label>
                  <input
                    type="text"
                    required
                    value={newAddrState}
                    onChange={(e) => setNewAddrState(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={newAddrCity}
                    onChange={(e) => setNewAddrCity(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Pincode</label>
                  <input
                    type="text"
                    required
                    value={newAddrPincode}
                    onChange={(e) => setNewAddrPincode(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>
              </div>

              {/* Address Type Radio Buttons (Saved to office_type) */}
              <div className="flex gap-4 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="addrtype"
                    checked={newAddrType === 'Home'}
                    onChange={() => setNewAddrType('Home')}
                  />
                  <span>Home</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="addrtype"
                    checked={newAddrType === 'Work'}
                    onChange={() => setNewAddrType('Work')}
                  />
                  <span>Office / Work</span>
                </label>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={isSavingAddress}
                  onClick={() => setIsNewAddressOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAddress}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSavingAddress ? 'Saving...' : 'Save & Use Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
