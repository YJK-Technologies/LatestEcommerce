// WishlistPage.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useShop } from '../../context/ShopContext';
import { ProductImage } from '../../components/Common/ProductImage';
import { INSERT_CONFIG } from '../../config/insertConfig';
import {
  fetchWishlistItemsApi,
  deleteWishlistItemApi,
  RawWishlistItemRow,
} from '../../services/wishlistService';
import { Heart, ShoppingBag, Eye, Star } from 'lucide-react';
import { resolveImageLocation } from '../../services/imageLocationService';

export function resolveProductImageLocation(rawImage: unknown): string {
  return resolveImageLocation(rawImage, 'products');
}

interface WishlistDisplayItem {
  id: string;
  wishlist_id: number;
  title: string;
  brand: string;
  category: string;
  image: string;
  price: number;
  originalPrice: number;
  discount: number;
  rating: number;
  reviewsCount: number;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isLimitedOffer: boolean;
  rawProduct: any;
}

export const WishlistPage: React.FC = () => {
  const {
    wishlist,
    allProducts,
    removeFromWishlist,
    addToCart,
    setQuickViewProduct,
    formatPrice,
    navigate,
    showToast,
    authUser,
  } = useShop();

  const [serverRows, setServerRows] = useState<RawWishlistItemRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoadedServer, setHasLoadedServer] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isMovingAll, setIsMovingAll] = useState(false);

  const actorId = String(authUser?.id || authUser?.email || '').trim();

  const loadWishlistFromServer = useCallback(async () => {
    if (!actorId) {
      setServerRows([]);
      setHasLoadedServer(true);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetchWishlistItemsApi({
        user_id: actorId,
        Type: 'WISHLIST',
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (!res.success) {
        showToast?.('Wishlist Load Failed', res.message || 'Could not fetch wishlist', 'error');
        return;
      }

      setServerRows(res.rows);
    } finally {
      setIsLoading(false);
      setHasLoadedServer(true);
    }
  }, [actorId, showToast]);

  useEffect(() => {
    loadWishlistFromServer();
  }, [loadWishlistFromServer]);

  const displayItems = useMemo<WishlistDisplayItem[]>(() => {
    const productById = new Map<string, any>();
    allProducts.forEach((p) => {
      productById.set(String(p.id).trim(), p);
    });

    if (serverRows.length > 0) {
      return serverRows.map((row: any) => {
        const prodId = String(row.product_id ?? row.Item_code ?? '').trim();
        const matchedProduct = productById.get(prodId);
        const wId = Number(row.wishlist_id ?? row.Wishlist_id ?? 0);

        const resolvedDbImage = row.item_images
          ? resolveProductImageLocation(row.item_images as any)
          : '';

        const price = Number(
          row.added_price ??
            row.Item_std_sales_price ??
            matchedProduct?.price ??
            0
        );
        const originalPrice = Number(
          row.MRP_Price ?? matchedProduct?.originalPrice ?? price
        );
        const discount = Number(
          row.discount_Percentage ??
            matchedProduct?.discount ??
            (originalPrice > price && originalPrice > 0
              ? Math.round(((originalPrice - price) / originalPrice) * 100)
              : 0)
        );

        const mergedProduct = {
          ...(matchedProduct || {}),
          id: prodId,
          wishlist_id: wId,
          title:
            row.Item_name ||
            row.Item_short_name ||
            matchedProduct?.title ||
            prodId,
          brand: row.brand_name || matchedProduct?.brand || 'YJK Luxury',
          category: row.item_category || matchedProduct?.category || 'General',
          image: resolvedDbImage || matchedProduct?.image || '',
          price,
          originalPrice,
          discount,
          rating: Number(matchedProduct?.rating ?? 0),
          reviewsCount: Number(matchedProduct?.reviewsCount ?? 0),
          isBestSeller: Boolean(row.is_best_seller ?? matchedProduct?.isBestSeller),
          isNewArrival: Boolean(row.is_new_arrival ?? matchedProduct?.isNewArrival),
          isLimitedOffer: Boolean(row.is_limited_offer ?? matchedProduct?.isLimitedOffer),
        };

        return {
          id: prodId,
          wishlist_id: wId,
          title: mergedProduct.title,
          brand: mergedProduct.brand,
          category: mergedProduct.category,
          image: mergedProduct.image,
          price,
          originalPrice,
          discount,
          rating: mergedProduct.rating,
          reviewsCount: mergedProduct.reviewsCount,
          isBestSeller: mergedProduct.isBestSeller,
          isNewArrival: mergedProduct.isNewArrival,
          isLimitedOffer: mergedProduct.isLimitedOffer,
          rawProduct: mergedProduct,
        };
      });
    }

    return wishlist.map((p: any) => {
      const prodId = String(p.id).trim();
      const matched = productById.get(prodId);
      const wId = Number(p?.wishlist_id ?? p?.wishlistId ?? matched?.wishlist_id ?? 0);
      const price = Number(p.price ?? matched?.price ?? 0);
      const originalPrice = Number(p.originalPrice ?? matched?.originalPrice ?? price);
      const discount = Number(
        p.discount ??
          matched?.discount ??
          (originalPrice > price && originalPrice > 0
            ? Math.round(((originalPrice - price) / originalPrice) * 100)
            : 0)
      );

      return {
        id: prodId,
        wishlist_id: wId,
        title: p.title || matched?.title || prodId,
        brand: p.brand || matched?.brand || 'YJK Luxury',
        category: p.category || matched?.category || 'General',
        image: p.image || matched?.image || '',
        price,
        originalPrice,
        discount,
        rating: Number(p.rating ?? matched?.rating ?? 0),
        reviewsCount: Number(p.reviewsCount ?? matched?.reviewsCount ?? 0),
        isBestSeller: Boolean(p.isBestSeller ?? matched?.isBestSeller),
        isNewArrival: Boolean(p.isNewArrival ?? matched?.isNewArrival),
        isLimitedOffer: Boolean(p.isLimitedOffer ?? matched?.isLimitedOffer),
        rawProduct: { ...matched, ...p, wishlist_id: wId },
      };
    });
  }, [serverRows, allProducts, wishlist]);

  const deleteFromBackend = async (item: WishlistDisplayItem): Promise<boolean> => {
    const wishlistId = Number(item.wishlist_id);
    const userIdToUse = actorId || 'GUEST';

    if (!Number.isFinite(wishlistId) || wishlistId <= 0) {
      showToast?.(
        'Missing Wishlist ID',
        'Wishlist ID not found for this item.',
        'error'
      );
      return false;
    }

    const res = await deleteWishlistItemApi({
      wishlist_id: wishlistId,
      user_id: userIdToUse,
      Type: 'WISHLIST',
      company_code: INSERT_CONFIG.company_code,
      location_code: INSERT_CONFIG.location_code,
    });

    if (!res.success) {
      showToast?.('Delete Failed', res.message, 'error');
      return false;
    }

    setServerRows((prev) =>
      prev.filter((r) => Number(r.wishlist_id ?? r.Wishlist_id ?? 0) !== wishlistId)
    );
    removeFromWishlist(item.id as any);
    return true;
  };

  const handleDelete = async (e: React.MouseEvent, item: WishlistDisplayItem) => {
    e.stopPropagation();
    if (busyId === item.id) return;
    setBusyId(item.id);
    try {
      const ok = await deleteFromBackend(item);
      if (ok) {
        showToast?.('Removed', `${item.title} removed from wishlist`, 'info');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveToCart = async (e: React.MouseEvent, item: WishlistDisplayItem) => {
    e.stopPropagation();
    if (busyId === item.id) return;
    setBusyId(item.id);
    try {
      const ok = await deleteFromBackend(item);
      if (!ok) return;
      addToCart(item.rawProduct);
      showToast?.('Moved to Cart', `${item.title} moved to your cart`, 'success');
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveAllToCart = async () => {
    if (displayItems.length === 0 || isMovingAll) return;
    setIsMovingAll(true);
    try {
      const snapshot = [...displayItems];
      let movedCount = 0;

      for (const item of snapshot) {
        const ok = await deleteFromBackend(item);
        if (!ok) break;
        addToCart(item.rawProduct);
        movedCount += 1;
      }

      if (movedCount > 0) {
        showToast?.(
          'Items Moved',
          `Moved ${movedCount} item${movedCount > 1 ? 's' : ''} to shopping bag`,
          'success'
        );
      }
    } finally {
      setIsMovingAll(false);
    }
  };

  const handleCardClick = (e: React.MouseEvent, itemId: string) => {
    if ((e.target as HTMLElement).closest('button')) return;
    navigate('product-detail', { id: itemId });
  };

  if (isLoading && !hasLoadedServer) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center text-xs text-slate-500">
        Loading your wishlist items...
      </div>
    );
  }

  if (displayItems.length === 0) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center">
        <div className="w-20 h-20 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center mx-auto mb-4">
          <Heart className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-display">
          Your Wishlist is Empty
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 mb-6">
          Save luxury creations that catch your eye. Track price drops and limited inventory releases here.
        </p>
        <button
          type="button"
          onClick={() => navigate('products')}
          className="px-6 py-3 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
        >
          Explore Signature Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-pink-200 dark:border-slate-800 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-display">
            My Wishlist ({displayItems.length} items)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Items saved for future acquisition. Automatic alerts are active for price decreases.
          </p>
        </div>
        <button
          type="button"
          disabled={isMovingAll || busyId !== null}
          onClick={handleMoveAllToCart}
          className="px-4 py-2.5 rounded-xl border border-pink-600 text-pink-600 dark:text-pink-400 hover:bg-pink-50 dark:hover:bg-pink-950/40 disabled:opacity-50 text-xs font-semibold cursor-pointer"
        >
          {isMovingAll ? 'Moving...' : 'Move All to Cart'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {displayItems.map((item) => {
          const isRowBusy = busyId === item.id || isMovingAll;
          const hasRating = Number(item.reviewsCount) > 0 && Number(item.rating) > 0;

          return (
            <div
              key={`${item.wishlist_id || item.id}`}
              onClick={(e) => handleCardClick(e, item.id)}
              className="group bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 hover:border-pink-500/30 hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer relative"
            >
              <div className="relative h-56 w-full shrink-0 overflow-hidden bg-pink-100 dark:bg-slate-800/50">
                <ProductImage
                  src={item.image}
                  alt={item.title}
                  category={item.category}
                  className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                />

                <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10">
                  {item.isBestSeller && (
                    <span className="bg-slate-950/90 text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider backdrop-blur-xs shadow-xs">
                      Best Seller
                    </span>
                  )}
                  {item.isNewArrival && (
                    <span className="bg-pink-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider shadow-xs">
                      New
                    </span>
                  )}
                  {item.isLimitedOffer && (
                    <span className="bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider shadow-xs">
                      Limited Deal
                    </span>
                  )}
                </div>

                <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5 z-10 transition-opacity duration-200">
                  <button
                    type="button"
                    disabled={isRowBusy}
                    onClick={(e) => handleDelete(e, item)}
                    className="p-2 rounded-xl backdrop-blur-md shadow-md transition-all cursor-pointer disabled:opacity-60 bg-rose-500 text-white hover:bg-rose-600"
                    title="Remove from Wishlist"
                    aria-label="Remove from Wishlist"
                  >
                    <Heart className="w-3.5 h-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuickViewProduct(item.rawProduct);
                    }}
                    className="p-2 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md text-slate-700 dark:text-slate-300 hover:text-pink-600 shadow-md transition-all cursor-pointer opacity-0 group-hover:opacity-100"
                    title="Quick View"
                    aria-label="Quick View"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold uppercase tracking-wider text-slate-400">
                      {item.brand}
                    </span>
                    {hasRating ? (
                      <div className="flex items-center gap-1 text-amber-500 font-bold">
                        <Star className="w-3 h-3 fill-current" />
                        <span>{item.rating}</span>
                        <span className="text-slate-400 font-normal">({item.reviewsCount})</span>
                      </div>
                    ) : (
                      <div
                        className="flex items-center gap-0.5 text-amber-500"
                        aria-label="5 out of 5 stars"
                      >
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-current" />
                        ))}
                      </div>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 min-h-[2.5rem] leading-snug group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                    {item.title}
                  </h3>
                </div>

                <div className="mt-3 pt-3 border-t border-pink-100 dark:border-slate-800">
                  <div className="flex items-baseline gap-2 mb-2">
                    <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {formatPrice(item.price)}
                    </span>
                    {item.originalPrice > item.price && (
                      <span className="text-xs text-slate-400 line-through tabular-nums">
                        {formatPrice(item.originalPrice)}
                      </span>
                    )}
                    {item.discount > 0 && (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 ml-auto">
                        {item.discount}% OFF
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isRowBusy}
                    onClick={(e) => handleMoveToCart(e, item)}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-pink-100 dark:bg-slate-800 hover:bg-pink-600 hover:text-white text-slate-800 dark:text-slate-200 text-xs font-semibold transition-all duration-200 cursor-pointer group-hover:bg-pink-600 group-hover:text-white shadow-xs disabled:opacity-50"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{busyId === item.id ? 'Processing...' : 'Move to Cart'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};