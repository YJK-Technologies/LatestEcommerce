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
import { Heart, ShoppingBag, Trash2, Star } from 'lucide-react';
import { resolveImageLocation } from "../../services/imageLocationService";

export function resolveProductImageLocation(rawImage: unknown): string {
  return resolveImageLocation(rawImage, "products");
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
  rating: number;
  reviewsCount: number;
  rawProduct: any;
}

export const WishlistPage: React.FC = () => {
  const {
    wishlist,
    allProducts,
    removeFromWishlist,
    addToCart,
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
      return serverRows.map((row) => {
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
          rating: Number(matchedProduct?.rating ?? 4.8),
          reviewsCount: Number(matchedProduct?.reviewsCount ?? 0),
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
          rating: mergedProduct.rating,
          reviewsCount: mergedProduct.reviewsCount,
          rawProduct: mergedProduct,
        };
      });
    }

    return wishlist.map((p: any) => {
      const prodId = String(p.id).trim();
      const matched = productById.get(prodId);
      const wId = Number(p?.wishlist_id ?? p?.wishlistId ?? matched?.wishlist_id ?? 0);
      return {
        id: prodId,
        wishlist_id: wId,
        title: p.title || matched?.title || prodId,
        brand: p.brand || matched?.brand || 'YJK Luxury',
        category: p.category || matched?.category || 'General',
        image: p.image || matched?.image || '',
        price: Number(p.price ?? matched?.price ?? 0),
        originalPrice: Number(p.originalPrice ?? matched?.originalPrice ?? p.price ?? 0),
        rating: Number(p.rating ?? matched?.rating ?? 4.8),
        reviewsCount: Number(p.reviewsCount ?? matched?.reviewsCount ?? 0),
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

  const handleDelete = async (item: WishlistDisplayItem) => {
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

  const handleMoveToCart = async (item: WishlistDisplayItem) => {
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
          className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
        >
          Explore Signature Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 mb-8">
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
          className="px-4 py-2.5 rounded-xl border border-indigo-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-50 text-xs font-semibold cursor-pointer"
        >
          {isMovingAll ? 'Moving...' : 'Move All to Cart'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {displayItems.map((item) => {
          const isRowBusy = busyId === item.id || isMovingAll;
          return (
            <div
              key={`${item.wishlist_id || item.id}`}
              className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col justify-between"
            >
              <div className="relative h-56 w-full shrink-0 overflow-hidden bg-slate-50 dark:bg-slate-800">
                <ProductImage
                  src={item.image}
                  alt={item.title}
                  category={item.category}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <button
                  type="button"
                  disabled={isRowBusy}
                  onClick={() => handleDelete(item)}
                  className="absolute top-2.5 right-2.5 p-2 rounded-xl bg-white/90 dark:bg-slate-900/90 text-rose-500 hover:bg-rose-50 disabled:opacity-50 shadow-md cursor-pointer transition-colors"
                  title="Remove from Wishlist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {item.brand}
                  </span>
                  <h3
                    onClick={() => navigate('product-detail', { id: item.id })}
                    className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 mt-0.5 hover:text-indigo-600 cursor-pointer"
                  >
                    {item.title}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-1.5 text-xs text-amber-500 font-bold">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>{item.rating}</span>
                    {item.reviewsCount > 0 && (
                      <span className="text-slate-400 font-normal">({item.reviewsCount})</span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {formatPrice(item.price)}
                    </span>
                    {item.originalPrice > item.price && (
                      <span className="text-xs text-slate-400 line-through tabular-nums">
                        {formatPrice(item.originalPrice)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isRowBusy}
                    onClick={() => handleMoveToCart(item)}
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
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