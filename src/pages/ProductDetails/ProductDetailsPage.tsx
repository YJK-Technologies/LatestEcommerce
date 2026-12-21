// ProductDetailsPage.tsx
import React, { useState, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { Product } from '../../types';
import { fetchProductDetailsByCode } from '../../services/productService';
import { ProductImage } from '../../components/Common/ProductImage';
import { ProductCard } from '../../components/Product/ProductCard';
import {
  Star,
  ShieldCheck,
  Truck,
  RotateCcw,
  Heart,
  ShoppingBag,
  Zap,
  SlidersHorizontal,
  Check,
  Copy,
  ChevronRight,
  MapPin,
  MessageSquare,
  ThumbsUp,
  HelpCircle,
  Plus,
} from 'lucide-react';
import { INSERT_CONFIG } from '../../config/insertConfig';
import {
  ProductReviewItem,
  ReviewEligibility,
  RatingSummary,
  EMPTY_RATING_SUMMARY,
  fetchProductReviewsByProductApi,
  insertProductReviewApi,
  fetchProductRatingSummaryApi,
} from '../../services/productReviewService';

export const ProductDetailsPage: React.FC = () => {
  const {
    allProducts,
    routeParams,
    navigate,
    addToCart,
    cart,
    toggleWishlist,
    isInWishlist,
    addToCompare,
    isInCompare,
    addRecentlyViewed,
    storeSettings,
    formatPrice,
    showToast,
    authUser,
    isAuthenticated,
    userProfile,
    startBuyNow,
  } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string }).userCompanyCode ||
    (storeSettings as { companyCode?: string }).companyCode ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string }).userLocationCode ||
    (storeSettings as { locationCode?: string }).locationCode ||
    INSERT_CONFIG.location_code;

  const productId = routeParams.id || allProducts[0]?.id || '';
  const fallbackProduct = allProducts.find((p) => p.id === productId) || allProducts[0];

  const [detailedProduct, setDetailedProduct] = useState<Product | null>(null);
  const [detailsLoading, setDetailsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!productId) return;
    let isMounted = true;

    const loadDetails = async () => {
      setDetailsLoading(true);
      try {
        const fetched = await fetchProductDetailsByCode(productId, companyCode, locationCode);
        if (isMounted) {
          setDetailedProduct(fetched);
        }
      } finally {
        if (isMounted) {
          setDetailsLoading(false);
        }
      }
    };

    loadDetails();
    return () => {
      isMounted = false;
    };
  }, [productId, companyCode, locationCode]);

  const product = detailedProduct || fallbackProduct;

  // Gallery Active Image
  const gallery = product?.gallery && product.gallery.length > 0
    ? product.gallery
    : product?.image
      ? [product.image]
      : [];
  const [activeImage, setActiveImage] = useState(gallery[0] || '');

  // Variant selections
  const [selectedColor, setSelectedColor] = useState<string | undefined>(
    product?.colors?.[0]?.name
  );
  const [selectedStorage, setSelectedStorage] = useState<string | undefined>(
    product?.storage?.[0]
  );
  const [selectedSize, setSelectedSize] = useState<string | undefined>(
    product?.sizes?.[0]
  );

  useEffect(() => {
    if (product?.id) {
      addRecentlyViewed(product);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [product?.id]);

  useEffect(() => {
    if (product) {
      setActiveImage(product.gallery?.[0] || product.image || '');
      setSelectedColor(product.colors?.[0]?.name);
      setSelectedStorage(product.storage?.[0]);
      setSelectedSize(product.sizes?.[0]);
    }
  }, [product]);
  const [quantity, setQuantity] = useState(1);

  // Delivery Pincode checker simulation
  const [pincode, setPincode] = useState('400026');
  const [pincodeChecked, setPincodeChecked] = useState(true);

  // Backend Product Reviews & Eligibility
  const [reviewsList, setReviewsList] = useState<ProductReviewItem[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewEligibility, setReviewEligibility] = useState<ReviewEligibility>({
    has_ordered: false,
    has_reviewed: false,
    can_review: false,
  });

  const [ratingSummary, setRatingSummary] = useState<RatingSummary>(EMPTY_RATING_SUMMARY);

  // Write Review Modal
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewTitle, setNewReviewTitle] = useState('');
  const [newReviewComment, setNewReviewComment] = useState('');

  const loadProductReviews = async () => {
    if (!productId || !companyCode || !locationCode) return;
    setReviewsLoading(true);
    try {
      const [{ reviews, eligibility }, summary] = await Promise.all([
        fetchProductReviewsByProductApi({
          product_id: productId,
          user_id: isAuthenticated && authUser?.id ? authUser.id : '',
          company_code: companyCode,
          location_code: locationCode,
        }),
        fetchProductRatingSummaryApi({
          product_id: productId,
          company_code: companyCode,
          location_code: locationCode,
        }),
      ]);
      setReviewsList(reviews);
      setReviewEligibility(eligibility);
      setRatingSummary(summary);
    } finally {
      setReviewsLoading(false);
    }
  };

  useEffect(() => {
    loadProductReviews();
  }, [productId, isAuthenticated, authUser?.id, companyCode, locationCode]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !authUser?.id || !reviewEligibility.can_review) return;
    if (!newReviewTitle.trim() || !newReviewComment.trim() || isSubmittingReview) return;

    setIsSubmittingReview(true);
    try {
      const nowIso = new Date().toISOString();
      const res = await insertProductReviewApi({
        product_id: productId,
        user_id: authUser.id,
        reviewer_name: userProfile?.name || authUser.name || 'Customer',
        reviewer_avatar: userProfile?.avatar || '',
        rating_score: newReviewRating,
        review_date_display: nowIso,
        review_title: newReviewTitle.trim(),
        review_comment: newReviewComment.trim(),
        verified_purchase: 1,
        helpful_count: 0,
        moderation_status: 'Approved',
        admin_reply: '',
        company_code: companyCode,
        location_code: locationCode,
        created_by: authUser.id,
        created_date: nowIso,
      });

      if (!res.success) {
        showToast('Review Not Submitted', res.message, 'error');
        return;
      }

      setIsReviewModalOpen(false);
      setNewReviewTitle('');
      setNewReviewComment('');
      setNewReviewRating(5);
      showToast('Review Submitted', 'Thank you for sharing your verified review!', 'success');
      await loadProductReviews();
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Backend rating summary from SQL (@mode = 'R')
  const totalReviewsCount = ratingSummary.total_reviews;
  const averageRating = ratingSummary.average_rating;
  const ratingBars = ratingSummary.breakdown;

  const effectiveReviewsCount =
    totalReviewsCount > 0 ? totalReviewsCount : Number(product?.reviewsCount) || 0;
  const effectiveRating =
    averageRating > 0 ? averageRating : Number(product?.rating) || 0;
  const hasRating = effectiveReviewsCount > 0 && effectiveRating > 0;
  const displayRating = hasRating ? effectiveRating : 5;

  const isFavorited = product ? isInWishlist(product.id) : false;
  const isCompared = product ? isInCompare(product.id) : false;

  // Similar Products in same category
  const similarProducts = product
    ? allProducts
      .filter((p) => p.category === product.category && p.id !== product.id)
      .slice(0, 4)
    : [];

  // Bundle: Frequently Bought Together
  const bundleAddon = product
    ? allProducts.find((p) => p.id !== product.id && p.price < 35000)
    : undefined;

  const handleBuyNow = () => {
    if (!product || Number(product.stockCount ?? 0) <= 0) return;
    startBuyNow({
      product,
      quantity,
      selectedColor,
      selectedSize,
      selectedStorage,
    });
  };

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
        {detailsLoading ? 'Loading product details...' : 'Product not found.'}
      </div>
    );
  }

  const isOutOfStock = Number(product.stockCount ?? 0) <= 0;

  const descriptionText = product.description?.trim() || '';
  const filteredHighlights = (Array.isArray(product.highlights) ? product.highlights : [])
    .map((h) => String(h ?? '').trim())
    .filter((h) => h.length > 0);
  const hasHighlightsSection = descriptionText.length > 0 || filteredHighlights.length > 0;

  const specEntries = Object.entries(product.specs ?? {}).filter(
    ([key, val]) => String(key ?? '').trim().length > 0 && String(val ?? '').trim().length > 0
  );
  const hasSpecsSection = specEntries.length > 0;

  const breadcrumbCategory = String(product.categoryName || product.category || '').trim();
  const breadcrumbSubcategory = String(product.subcategory || '').trim();
  const breadcrumbTitle = String(product.title || '').trim();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-6 overflow-x-auto whitespace-nowrap">
        <button
          onClick={() => navigate('home')}
          className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          Home
        </button>

        {breadcrumbCategory && (
          <>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
            <button
              onClick={() => navigate('products', { cat: product.category || breadcrumbCategory })}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {breadcrumbCategory}
            </button>
          </>
        )}

        {breadcrumbSubcategory && (
          <>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
            <span className="text-slate-400 truncate max-w-[200px]">
              {breadcrumbSubcategory}
            </span>
          </>
        )}

        {breadcrumbTitle && (
          <>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
            <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[280px]">
              {breadcrumbTitle}
            </span>
          </>
        )}
      </nav>

      {/* Primary 2-Column Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Left: Gallery (6 cols) */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-pink-50 dark:bg-slate-800/40 border border-pink-200 dark:border-slate-800 relative group shadow-xs">
            <ProductImage
              src={activeImage}
              alt={product.title}
              category={product.category}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />

            {/* Quick Badge overlay */}
            <div className="absolute top-3 left-3 z-10 flex gap-2">
              {product.isBestSeller && (
                <span className="bg-slate-950/90 text-amber-400 text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider backdrop-blur-xs">
                  Best Seller
                </span>
              )}
              {product.isNewArrival && (
                <span className="bg-pink-600 text-white text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  New 2026 Edition
                </span>
              )}
            </div>

            {/* Wishlist Heart Button (Top-Right Corner) */}
            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              title={isFavorited ? 'Remove from Wishlist' : 'Save to Wishlist'}
              aria-label={isFavorited ? 'Remove from Wishlist' : 'Save to Wishlist'}
              className={`absolute top-3 right-3 z-10 p-2.5 rounded-full border shadow-sm backdrop-blur-xs transition-all cursor-pointer ${
                isFavorited
                  ? 'border-rose-200 dark:border-rose-800 bg-rose-50/95 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400'
                  : 'border-pink-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:text-rose-500 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFavorited ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Thumbnails */}
          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {gallery.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(img)}
                  className={`w-20 h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${activeImage === img
                      ? 'border-pink-600 ring-2 ring-pink-600/20 scale-105 shadow-md'
                      : 'border-pink-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                    }`}
                >
                  <ProductImage src={img} alt="Thumb" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Trust Value Badges Strip */}
          {/* <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-pink-50 dark:bg-slate-800/40 border border-pink-200 dark:border-slate-800 text-xs mt-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 font-medium leading-tight">
                100% Brand Certified
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-pink-600 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 font-medium leading-tight">
                Insured Doorstep Air
              </span>
            </div>
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 font-medium leading-tight">
                10-Day Hassle Return
              </span>
            </div>
          </div> */}
        </div>

        {/* Right: Contiguous Purchase Module (6 cols) */}
        <div className="lg:col-span-6 space-y-6">
          {/* Header & Title */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400">
                {product.brand}
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                SKU: {product.id.toUpperCase()}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight font-display">
              {product.title}
            </h1>

            {/* Ratings & Reviews summary */}
            <div className="flex items-center gap-3 mt-3 text-xs">
              <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 px-2.5 py-1 rounded-md font-bold">
                {hasRating ? (
                  <>
                    <Star className="w-4 h-4 fill-current" />
                    <span>{displayRating}</span>
                  </>
                ) : (
                  <div className="flex items-center gap-0.5" aria-label="5 out of 5 stars">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                )}
              </div>
              {hasRating && (
                <a
                  href="#reviews"
                  className="text-slate-500 dark:text-slate-400 hover:text-pink-600 underline font-medium"
                >
                  {effectiveReviewsCount.toLocaleString()} Verified Customer{' '}
                  {effectiveReviewsCount === 1 ? 'Review' : 'Reviews'}
                </a>
              )}
              <span className="text-slate-300 dark:text-slate-700">·</span>
              {isOutOfStock ? (
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  Out of Stock
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> In Stock ({product.stockCount} units available)
                </span>
              )}
            </div>
          </div>

          {/* Pricing Box */}
          <div className="p-4 rounded-2xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-800">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                {formatPrice(product.price)}
              </span>
              {product.originalPrice > product.price && (
                <span className="text-base text-slate-400 line-through tabular-nums">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
              {product.discount > 0 && (
                <span className="text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-md">
                  {product.discount}% Instant Savings
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Inclusive of all applicable GST & customs duties. Complimentary insured transit included.
            </p>
          </div>

          {/* Promotional & Bank Offers Accordion */}
          {/* <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-300">
              <Zap className="w-4 h-4 text-amber-600" />
              <span>Available Privileges & Bank Offers</span>
            </div>
            <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <span className="font-mono bg-white dark:bg-slate-800 border px-1.5 py-0.5 rounded text-[10px] font-bold text-pink-600">
                  FESTIVAL50
                </span>
                <span>Get up to ₹7,500 instant discount on this item at checkout.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono bg-white dark:bg-slate-800 border px-1.5 py-0.5 rounded text-[10px] font-bold text-emerald-600">
                  HDFC BANK
                </span>
                <span>Flat ₹5,000 instant cashback on HDFC Infinia / Regalia credit cards.</span>
              </li>
            </ul>
          </div> */}

          {/* Color Selection */}
          {product.colors && product.colors.length > 0 && (
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-2">
                Selected Finish: <span className="font-semibold text-pink-600 dark:text-pink-400">{selectedColor}</span>
              </span>
              <div className="flex items-center gap-3">
                {product.colors.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => setSelectedColor(c.name)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${selectedColor === c.name
                        ? 'border-pink-600 bg-pink-50 dark:bg-pink-950/40 ring-1 ring-pink-600'
                        : 'border-pink-200 dark:border-slate-700 hover:border-pink-200'
                      }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Storage Selection */}
          {product.storage && product.storage.length > 0 && (
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-2">
                Internal Storage
              </span>
              <div className="flex gap-2">
                {product.storage.map((st) => (
                  <button
                    key={st}
                    onClick={() => setSelectedStorage(st)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${selectedStorage === st
                        ? 'border-pink-600 bg-pink-600 text-white shadow-xs'
                        : 'border-pink-200 dark:border-slate-700 hover:border-pink-200 text-slate-800 dark:text-slate-200'
                      }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selection */}
          {product.sizes && product.sizes.length > 0 && (
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-2">
                Available Sizing
              </span>
              <div className="flex gap-2">
                {product.sizes.map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setSelectedSize(sz)}
                    className={`w-11 h-11 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center ${selectedSize === sz
                        ? 'border-pink-600 bg-pink-600 text-white shadow-xs'
                        : 'border-pink-200 dark:border-slate-700 hover:border-pink-200 text-slate-800 dark:text-slate-200'
                      }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Delivery Pincode Check */}
          {/* <div className="p-4 rounded-xl border border-pink-200 dark:border-slate-800 bg-pink-50 dark:bg-slate-800/30 text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200 block mb-2">
              Delivery Destination & Availability Check
            </span>
            <div className="flex gap-2 max-w-xs">
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Enter 6-digit Pincode"
                className="bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-pink-500 w-36"
              />
              <button
                onClick={() => {
                  setPincodeChecked(true);
                  showToast('Pincode Verified', `Delivery available to ${pincode} via Express Air`, 'success');
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold cursor-pointer"
              >
                Check
              </button>
            </div>
            {pincodeChecked && (
              <p className="text-emerald-600 dark:text-emerald-400 font-medium mt-2 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                <span>Express courier available · Estimated arrival by <strong>{product.deliveryEstimate}</strong></span>
              </p>
            )}
          </div> */}

          {/* Quantity Stepper & Main CTAs */}
          <div className="space-y-3 pt-2">
            {!isOutOfStock && (
              <div className="flex items-center gap-4">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Quantity:
                </span>
                <div className="flex items-center border border-pink-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-pink-100 dark:hover:bg-slate-700 cursor-pointer font-bold"
                  >
                    -
                  </button>
                  <span className="px-4 py-1.5 text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                    {quantity}
                  </span>
                  <button
                    onClick={() =>
                      setQuantity(Math.min(product.stockCount || 1, quantity + 1))
                    }
                    className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-pink-100 dark:hover:bg-slate-700 cursor-pointer font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              {isOutOfStock ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-bold text-xs uppercase tracking-wider cursor-not-allowed select-none"
                >
                  Out of Stock
                </button>
              ) : (
                <>
                  <button
                    onClick={() =>
                      addToCart(product, quantity, selectedColor, selectedSize, selectedStorage)
                    }
                    className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-pink-600/20 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Add to Shopping Bag
                  </button>

                  <button
                    onClick={handleBuyNow}
                    className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-pink-100 font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    Instant Buy Now
                  </button>
                </>
              )}

              
            </div>
          </div>
        </div>
      </div>

      {/* Technical Specifications & Highlights Strip */}
      {(hasHighlightsSection || hasSpecsSection) && (
        <div
          className={`mt-16 pt-12 border-t border-pink-200 dark:border-slate-800 grid grid-cols-1 ${hasHighlightsSection && hasSpecsSection ? 'md:grid-cols-2' : 'md:grid-cols-1'
            } gap-8`}
        >
          {hasHighlightsSection && (
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white font-display mb-4">
                Highlights & Craftsmanship
              </h3>
              {descriptionText.length > 0 && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                  {descriptionText}
                </p>
              )}

              {filteredHighlights.length > 0 && (
                <ul className="space-y-2 text-xs">
                  {filteredHighlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                      <div className="w-1.5 h-1.5 rounded-full bg-pink-600 mt-1.5 shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {hasSpecsSection && (
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white font-display mb-4">
                Technical Specifications
              </h3>
              <div className="rounded-xl border border-pink-200 dark:border-slate-800 overflow-hidden divide-y divide-pink-200 dark:divide-slate-800 text-xs">
                {specEntries.map(([key, val]) => (
                  <div key={key} className="grid grid-cols-3 p-3 bg-white dark:bg-slate-900">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">{key}</span>
                    <span className="col-span-2 font-medium text-slate-900 dark:text-white">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Frequently Bought Together Bundle */}
      {/* {bundleAddon && (
        <div className="mt-16 p-6 rounded-2xl bg-pink-50/50 dark:bg-pink-950/20 border border-pink-200 dark:border-pink-900/40">
          <h3 className="text-base font-bold text-slate-900 dark:text-white font-display mb-3">
            Frequently Bought Together
          </h3>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700">
                <ProductImage src={product.image} alt={product.title} className="w-full h-full object-cover" />
              </div>
              <Plus className="w-4 h-4 text-slate-400" />
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700">
                <ProductImage src={bundleAddon.image} alt={bundleAddon.title} className="w-full h-full object-cover" />
              </div>
              <div className="text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Bundle Package: {product.title.slice(0, 24)}... + {bundleAddon.title.slice(0, 24)}...
                </div>
                <div className="text-slate-500 mt-0.5">
                  Save extra 5% when purchased as a bundle set
                </div>
              </div>
            </div>

            <button
              onClick={async () => {
                await addToCart(product, 1, selectedColor, selectedSize, selectedStorage);
                await addToCart(
                  bundleAddon,
                  1,
                  bundleAddon.colors?.[0]?.name || '',
                  bundleAddon.sizes?.[0] || '',
                  bundleAddon.storage?.[0] || ''
                );
                showToast('Bundle Added', 'Both items added to shopping bag with bundle discount', 'success');
              }}
              className="px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs shrink-0 cursor-pointer shadow-xs"
            >
              Add Both to Bag · {formatPrice(product.price + bundleAddon.price)}
            </button>
          </div>
        </div>
      )} */}

      {/* Customer Reviews & Ratings */}
      <section id="reviews" className="mt-16 pt-12 border-t border-pink-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
              Customer Reviews & Community Feedback
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified experiences from authenticated purchasers.
            </p>
          </div>

          {isAuthenticated && reviewEligibility.can_review ? (
            <button
              type="button"
              onClick={() => setIsReviewModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Write a Customer Review
            </button>
          ) : isAuthenticated && reviewEligibility.has_reviewed ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
              <Check className="w-3.5 h-3.5" />
              You have already reviewed this product
            </span>
          ) : (
            <span className="text-xs text-slate-400 italic">
              Only verified purchasers can write a review
            </span>
          )}
        </div>

        {/* Rating Breakdown meters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-800 mb-8">
          <div className="text-center md:border-r border-pink-200 dark:border-slate-800 pr-6 flex flex-col justify-center">
            <span className="text-5xl font-black text-slate-900 dark:text-white font-display">
              {displayRating}
            </span>
            <div className="flex justify-center gap-1 my-2 text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-5 h-5 ${i < Math.round(displayRating) ? 'fill-current' : 'text-slate-300 dark:text-slate-700'
                    }`}
                />
              ))}
            </div>
            {hasRating && (
              <span className="text-xs text-slate-400">
                Based on {effectiveReviewsCount} verified{' '}
                {effectiveReviewsCount === 1 ? 'review' : 'reviews'}
              </span>
            )}
          </div>

          <div className="col-span-2 space-y-2 text-xs">
            {ratingBars.map((bar) => (
              <div key={bar.stars} className="flex items-center gap-3">
                <span className="w-8 text-slate-500 font-semibold">{bar.stars}★</span>
                <div className="flex-1 h-2 rounded-full bg-pink-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full"
                    style={{ width: `${bar.pct}%` }}
                  />
                </div>
                <span className="w-8 text-slate-400 text-right tabular-nums">{bar.pct}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Review Cards */}
        {reviewsLoading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Loading customer reviews...
          </div>
        ) : reviewsList.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800">
            No customer reviews yet for this product.
          </div>
        ) : (
          <div className="space-y-4">
            {reviewsList.map((rev) => (
              <div
                key={rev.review_id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-800 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {rev.reviewer_name}
                    </span>
                    {rev.verified_purchase && (
                      <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded font-semibold flex items-center gap-1">
                        <Check className="w-3 h-3" /> Verified Purchase
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">{rev.review_date_display}</span>
                </div>

                <div className="flex items-center gap-1 text-amber-400">
                  {[...Array(rev.rating_score)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>

                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  {rev.review_title}
                </h4>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {rev.review_comment}
                </p>

                {rev.admin_reply && (
                  <div className="mt-2 p-3 rounded-xl bg-pink-50/70 dark:bg-pink-950/30 border border-pink-100 dark:border-pink-900/50">
                    <span className="font-bold text-pink-700 dark:text-pink-300">
                      Official Store Reply:
                    </span>{' '}
                    <span className="text-slate-700 dark:text-slate-300">{rev.admin_reply}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Similar Products Recommendation Slider */}
      {/* {similarProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-pink-200 dark:border-slate-800">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display mb-6">
            Similar Masterpieces in {product.categoryName || product.category}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {similarProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )} */}

      {/* Write Review Modal */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-pink-200 dark:border-slate-800 p-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white font-display mb-1">
              Write a Verified Customer Review
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Share details about build quality, performance, and day-to-day use.
            </p>

            <form onSubmit={handleReviewSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                  Overall Rating
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNewReviewRating(star)}
                      className="cursor-pointer p-1"
                    >
                      <Star
                        className={`w-6 h-6 ${star <= newReviewRating
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-300 dark:text-slate-700'
                          }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                  Headline / Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Exceptional titanium finish and audio stage"
                  value={newReviewTitle}
                  onChange={(e) => setNewReviewTitle(e.target.value)}
                  required
                  className="w-full bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-pink-500"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                  Detailed Experience
                </label>
                <textarea
                  rows={4}
                  placeholder="What did you like or dislike? How does it perform?"
                  value={newReviewComment}
                  onChange={(e) => setNewReviewComment(e.target.value)}
                  required
                  className="w-full bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-pink-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold shadow-md cursor-pointer"
                >
                  {isSubmittingReview ? 'Posting...' : 'Post Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};