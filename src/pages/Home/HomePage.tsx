// HomePage.tsx
import React, { useState, useEffect } from 'react';
import { Category, Product } from '../../types';
import { useShop } from '../../context/ShopContext';
import { getCategoriesMasterApi } from '../../services/categoryService';
import {
  fetchBestSellerProducts,
  fetchNewArrivalProducts,
  fetchRecentlyViewedProducts,
} from '../../services/productService';
import { getHeroBannersApi } from '../../services/heroBannerService';
import { ProductCard } from '../../components/Product/ProductCard';
import { CategoryList } from './CategoryList';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Award,
  Zap,
  History,
} from 'lucide-react';
import {
  fetchAuthorizedBrandsApi,
  AuthorizedBrandItem,
} from '../../services/brandService';
import { INSERT_CONFIG } from '../../config/insertConfig';

const ProductCardSkeleton: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
  <div
    className={`rounded-2xl border p-3.5 space-y-3 animate-pulse ${dark
      ? 'bg-white/5 border-white/10'
      : 'bg-white dark:bg-pink-950 border-pink-200 dark:border-pink-900'
      }`}
  >
    <div
      className={`aspect-[4/3] w-full rounded-xl ${dark ? 'bg-white/10' : 'bg-pink-100 dark:bg-slate-800'
        }`}
    />
    <div className="space-y-2">
      <div
        className={`h-3 w-20 rounded ${dark ? 'bg-white/10' : 'bg-pink-100 dark:bg-slate-800'
          }`}
      />
      <div
        className={`h-4 w-5/6 rounded ${dark ? 'bg-white/15' : 'bg-pink-100 dark:bg-slate-800'
          }`}
      />
      <div
        className={`h-4 w-2/3 rounded ${dark ? 'bg-white/10' : 'bg-pink-100 dark:bg-slate-800'
          }`}
      />
    </div>
    <div className="pt-1 flex items-center justify-between gap-2">
      <div
        className={`h-5 w-24 rounded ${dark ? 'bg-white/15' : 'bg-pink-100 dark:bg-slate-800'
          }`}
      />
      <div
        className={`h-8 w-20 rounded-xl ${dark ? 'bg-white/15' : 'bg-pink-100 dark:bg-slate-800'
          }`}
      />
    </div>
  </div>
);

export const HomePage: React.FC = () => {
  const {
    allProducts,
    bannersList,
    storeSettings,
    navigate,
    setSelectedCategorySlug,
    isAuthenticated,
    authUser,
    recentlyViewed,
  } = useShop();

  const [homeCategories, setHomeCategories] = useState<Category[]>([]);
  const [homeCategoriesLoading, setHomeCategoriesLoading] = useState<boolean>(true);
  const [heroBanners, setHeroBanners] = useState<any[]>([]); // replace `any` with your Banner type if exported from ../../types
  const [bannersLoading, setBannersLoading] = useState<boolean>(true);

  const [productsLoading, setProductsLoading] = useState<boolean>(
    !Array.isArray(allProducts) || allProducts.length === 0
  );

  const [authorizedBrands, setAuthorizedBrands] = useState<AuthorizedBrandItem[]>([]);
  const [brandsLoading, setBrandsLoading] = useState<boolean>(true);
  const [currentSlide, setCurrentSlide] = useState(0);

  const [bestSellers, setBestSellers] = useState<Product[]>([]);

  useEffect(() => {
    let isMounted = true;

    const loadAuthorizedBrands = async () => {
      setBrandsLoading(true);
      try {
        const list = await fetchAuthorizedBrandsApi({
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        });
        if (isMounted) {
          setAuthorizedBrands(list);
        }
      } finally {
        if (isMounted) {
          setBrandsLoading(false);
        }
      }
    };

    loadAuthorizedBrands();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadBestSellers = async () => {
      try {
        const list = await fetchBestSellerProducts(
          INSERT_CONFIG.company_code,
          INSERT_CONFIG.location_code
        );
        if (isMounted) {
          setBestSellers(list);
        }
      } catch (err) {
        console.error('Failed to load best sellers:', err);
        if (isMounted) {
          setBestSellers([]);
        }
      }
    };

    loadBestSellers();

    return () => {
      isMounted = false;
    };
  }, []);

  const [newArrivalItems, setNewArrivalItems] = useState<Product[]>([]);

  useEffect(() => {
    let isMounted = true;

    const loadNewArrivals = async () => {
      try {
        const list = await fetchNewArrivalProducts(
          INSERT_CONFIG.company_code,
          INSERT_CONFIG.location_code
        );
        if (isMounted) {
          setNewArrivalItems(list);
        }
      } catch (err) {
        console.error('Failed to load new arrivals:', err);
        if (isMounted) {
          setNewArrivalItems([]);
        }
      }
    };

    loadNewArrivals();

    return () => {
      isMounted = false;
    };
  }, []);

  const [recentViewedItems, setRecentViewedItems] = useState<Product[]>([]);

  useEffect(() => {
    if (!isAuthenticated || !authUser?.id) {
      setRecentViewedItems([]);
      return;
    }

    let isMounted = true;

    const loadRecentlyViewed = async () => {
      try {
        const list = await fetchRecentlyViewedProducts(
          authUser.id,
          INSERT_CONFIG.company_code,
          INSERT_CONFIG.location_code
        );
        if (isMounted) {
          setRecentViewedItems(list.length > 0 ? list : recentlyViewed);
        }
      } catch (err) {
        console.error('Failed to load recently viewed products:', err);
        if (isMounted) {
          setRecentViewedItems(recentlyViewed);
        }
      }
    };

    loadRecentlyViewed();

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, authUser?.id, recentlyViewed]);

  // Sync productsLoading & brandsLoading state with allProducts availability
  useEffect(() => {
    if (Array.isArray(allProducts) && allProducts.length > 0) {
      setProductsLoading(false);
      setBrandsLoading(false);
      return;
    }

    const fallbackTimer = setTimeout(() => {
      setProductsLoading(false);
      setBrandsLoading(false);
    }, 1200);

    return () => clearTimeout(fallbackTimer);
  }, [allProducts]);

  // Check / load hero banners via getHeroBannersApi until resolved
  useEffect(() => {
    let isMounted = true;

    const loadHeroBanners = async () => {
      setBannersLoading(true);
      try {
        const res = await getHeroBannersApi({
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        });

        const rows = Array.isArray(res)
          ? res
          : Array.isArray((res as { data?: unknown[] })?.data)
            ? (res as { data: unknown[] }).data
            : Array.isArray((res as { recordset?: unknown[] })?.recordset)
              ? (res as { recordset: unknown[] }).recordset
              : [];

        if (isMounted) {
          setHeroBanners(rows);
        }
      } catch (err) {
        console.error('Failed to load getHeroBannersApi for HomePage:', err);
        if (isMounted) {
          setHeroBanners([]);
        }
      } finally {
        if (isMounted) {
          setBannersLoading(false);
        }
      }
    };

    loadHeroBanners();

    return () => {
      isMounted = false;
    };
  }, []);

  // Load Home category list (code, name, image, product_count) from getCategoriesMasterApi
  useEffect(() => {
    let isMounted = true;

    const loadHomeCategories = async () => {
      setHomeCategoriesLoading(true);
      try {
        const masterCats = await getCategoriesMasterApi(
          INSERT_CONFIG.company_code,
          INSERT_CONFIG.location_code
        );
        if (isMounted) {
          setHomeCategories(Array.isArray(masterCats) ? masterCats : []);
        }
      } catch (err) {
        console.error('Failed to load getCategoriesMasterApi for HomePage:', err);
        if (isMounted) {
          setHomeCategories([]);
        }
      } finally {
        if (isMounted) {
          setHomeCategoriesLoading(false);
        }
      }
    };

    loadHomeCategories();

    return () => {
      isMounted = false;
    };
  }, []);

  // Keep slide index valid when heroBanners changes
  useEffect(() => {
    if (heroBanners.length === 0) {
      setCurrentSlide(0);
      return;
    }
    if (currentSlide >= heroBanners.length) {
      setCurrentSlide(0);
    }
  }, [heroBanners.length, currentSlide]);

  // Auto rotate banner every 6 seconds
  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroBanners.length]);
  /*
  // Flash Sale Countdown simulation
  const [timeLeft, setTimeLeft] = useState({
    hours: 8,
    minutes: 42,
    seconds: 15,
  });

  useEffect(() => {
    const countdown = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: 59, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        }
        return { hours: 12, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(countdown);
  }, []);
  */

  const featuredRecentlyViewed = isAuthenticated ? recentViewedItems.slice(0, 4) : [];
  const featuredBestSellers = bestSellers.slice(0, 8);
  const newArrivals = newArrivalItems.slice(0, 8);
  // const flashSaleItems = allProducts.filter((p) => p.discount >= 15).slice(0, 4);

  const handleSelectCategory = (cat: Category) => {
    setSelectedCategorySlug(cat.slug);
    navigate('products', { cat: cat.name });
  };

  const handleViewAllProducts = () => {
  setSelectedCategorySlug('');
  navigate('products', { view: 'all' });
};

  const visibleCategoriesCount = homeCategories.filter((c) => c.status !== 'Hidden').length;

  return (
    <div className="space-y-12 pb-16">

      {/* 1. Hero Promotional Carousel Section */}
      {bannersLoading ? (
        <section
          aria-label="Loading banners"
          className="relative overflow-hidden bg-pink-100"
        >
          <div className="relative h-[340px] sm:h-[460px] lg:h-[560px] w-full animate-pulse">
            <div className="absolute inset-0 bg-gradient-to-r from-pink-200 via-pink-100 to-rose-100" />
            <div className="relative z-10 h-full max-w-7xl mx-auto px-6 sm:px-12 flex items-center">
              <div className="max-w-2xl w-full text-left space-y-4">
                <div className="h-6 w-36 rounded-md bg-white/10" />
                <div className="space-y-2.5">
                  <div className="h-9 sm:h-11 lg:h-12 w-11/12 rounded-xl bg-white/15" />
                  <div className="h-9 sm:h-11 lg:h-12 w-3/4 rounded-xl bg-white/15" />
                </div>
                <div className="space-y-2 max-w-xl pt-1">
                  <div className="h-4 w-full rounded bg-white/10" />
                  <div className="h-4 w-4/5 rounded bg-white/10" />
                </div>
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <div className="h-10 w-32 rounded-xl bg-white/15" />
                  <div className="h-10 w-36 rounded-xl bg-white/10" />
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        heroBanners.length > 0 && (
          <section className="relative overflow-hidden bg-pink-100">
            <div className="relative h-[340px] sm:h-[460px] lg:h-[560px] w-full">
              {heroBanners.map((banner, index) => {
                const isActive = index === currentSlide;
                return (
                  <div
                    key={banner.id ?? index}
                    className={`absolute inset-0 transition-opacity duration-1000 ${isActive
                      ? 'opacity-100 z-10'
                      : 'opacity-0 z-0 pointer-events-none'
                      }`}
                  >
                    {banner.image && (
                      <img
                        src={banner.image}
                        alt={banner.title || 'Hero Banner'}
                        className="w-full h-full object-cover object-center"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-pink-950/85 via-pink-900/55 to-pink-800/10" />
                    <div className="absolute inset-0 bg-gradient-to-t from-pink-950/75 via-transparent to-pink-900/10" />

                    <div className="absolute inset-0 max-w-7xl mx-auto px-5 sm:px-12 pb-8 sm:pb-0 flex items-center">
                      <div className="max-w-2xl text-left space-y-2.5 sm:space-y-4">
                        {banner.badge && (
                          <span className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-md bg-pink-100/15 text-pink-100 backdrop-blur-md text-[10px] sm:text-xs font-bold uppercase tracking-widest border border-white/10">
                            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            {banner.badge}
                          </span>
                        )}

                        <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight font-display text-balance">
                          {banner.title}
                        </h1>

                        {banner.subtitle && (
                          <p className="text-xs sm:text-base text-pink-50/90 leading-relaxed max-w-xl">
                            {banner.subtitle}
                          </p>
                        )}

                        <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-2.5 sm:gap-4">
                          <button
                            onClick={() => {
                              setSelectedCategorySlug(banner.categoryLink);
                              navigate('products');
                            }}
                            className="px-4 py-2.5 sm:px-6 sm:py-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-[11px] sm:text-xs uppercase tracking-wider transition-all shadow-lg shadow-pink-600/30 flex items-center gap-2 cursor-pointer group"
                          >
                            <span>{banner.ctaText || 'Shop Now'}</span>
                            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 group-hover:translate-x-1 transition-transform" />
                          </button>

                          <button
                            onClick={() => navigate('offers')}
                            className="px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-[11px] sm:text-xs transition-colors backdrop-blur-md border border-white/20 cursor-pointer"
                          >
                            Explore Gala Offers
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {heroBanners.length > 1 && (
              <div className="absolute bottom-3 right-4 sm:bottom-6 sm:right-6 z-20 flex items-center gap-3">
                <div className="flex gap-2">
                  {heroBanners.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentSlide(i)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${currentSlide === i ? 'w-8 bg-white' : 'w-2 bg-white/40'
                        }`}
                      aria-label={`Slide ${i + 1}`}
                    />
                  ))}
                </div>

                <div className="flex gap-1.5 ml-2">
                  <button
                    onClick={() =>
                      setCurrentSlide(
                        (prev) => (prev - 1 + heroBanners.length) % heroBanners.length
                      )
                    }
                    className="p-2 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-md border border-white/20 cursor-pointer transition-colors"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      setCurrentSlide((prev) => (prev + 1) % heroBanners.length)
                    }
                    className="p-2 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-md border border-white/20 cursor-pointer transition-colors"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
        )
      )}

      {/* 2. Featured Category Story Tiles (Shop by Category) */}
      {(homeCategoriesLoading || visibleCategoriesCount > 0) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          {homeCategoriesLoading ? (
            <div className="space-y-6 animate-pulse">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <div className="h-3 w-28 rounded bg-pink-100 dark:bg-slate-800" />
                  <div className="h-6 w-52 rounded-lg bg-pink-100 dark:bg-slate-800" />
                </div>
                <div className="h-4 w-32 rounded bg-pink-100 dark:bg-slate-800" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-pink-200 dark:border-pink-900 bg-white dark:bg-pink-950 p-3 space-y-3"
                  >
                    <div className="aspect-square w-full rounded-xl bg-pink-100 dark:bg-slate-800" />
                    <div className="space-y-1.5 text-center">
                      <div className="h-3.5 w-3/4 mx-auto rounded bg-pink-100 dark:bg-slate-800" />
                      <div className="h-2.5 w-1/2 mx-auto rounded bg-pink-100 dark:bg-slate-800" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400">
                    Curated Ateliers
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                    Shop by Categories
                  </h2>
                </div>
                <button
                  onClick={handleViewAllProducts}
                  className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All {visibleCategoriesCount} Categories</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <CategoryList
                categories={homeCategories}
                loading={homeCategoriesLoading}
                onSelectCategory={handleSelectCategory}
              />
            </>
          )}
        </section>
      )}

      {/* 3. Flash Sale Deal Strip Section */}
      {/* {productsLoading ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-gradient-to-br from-pink-950 via-pink-900 to-pink-950 rounded-3xl p-6 sm:p-8 border border-pink-800/40 shadow-xl animate-pulse">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="h-5 w-28 rounded bg-white/15" />
                  <div className="h-4 w-16 rounded bg-white/10" />
                </div>
                <div className="h-8 w-72 sm:w-80 rounded-lg bg-white/15" />
                <div className="h-3.5 w-64 rounded bg-white/10" />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-16 w-[56px] rounded-xl bg-white/10 border border-white/10"
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} dark />
              ))}
            </div>
          </div>
        </section>
      ) : (
        flashSaleItems.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="bg-gradient-to-br from-pink-950 via-pink-900 to-pink-950 rounded-3xl p-6 sm:p-8 border border-pink-800/40 text-white shadow-xl relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded bg-rose-600 text-white font-extrabold text-[10px] uppercase tracking-wider flex items-center gap-1">
                      <Zap className="w-3 h-3 fill-current" /> Lightning Deal
                    </span>
                    <span className="text-xs text-pink-200 font-semibold">Ends In:</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
                    Today&apos;s Exclusive Flash Deals
                  </h2>
                  <p className="text-xs text-pink-50/90">
                    Guaranteed lowest prices of the season on limited stock inventory.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex flex-col items-center p-2.5 rounded-xl bg-white/10 backdrop-blur-md min-w-[56px] border border-white/10">
                    <span className="text-2xl font-black tabular-nums text-white">
                      {String(timeLeft.hours).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-pink-50/90 font-semibold">
                      Hours
                    </span>
                  </div>
                  <span className="text-xl font-bold text-slate-400">:</span>
                  <div className="flex flex-col items-center p-2.5 rounded-xl bg-white/10 backdrop-blur-md min-w-[56px] border border-white/10">
                    <span className="text-2xl font-black tabular-nums text-white">
                      {String(timeLeft.minutes).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-pink-50/90 font-semibold">
                      Mins
                    </span>
                  </div>
                  <span className="text-xl font-bold text-slate-400">:</span>
                  <div className="flex flex-col items-center p-2.5 rounded-xl bg-white/10 backdrop-blur-md min-w-[56px] border border-white/10">
                    <span className="text-2xl font-black tabular-nums text-pink-200">
                      {String(timeLeft.seconds).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-pink-50/90 font-semibold">
                      Secs
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {flashSaleItems.map((prod) => (
                  <ProductCard key={`${prod.id}-${prod.image ? '1' : '0'}`} product={prod} />
                ))}
              </div>
            </div>
          </section>
        )
      )} */}

      {/* Recently Viewed Showcase Section (Logged-In Users Only) */}
      {isAuthenticated && featuredRecentlyViewed.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" /> Your Browsing History
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                Recently Viewed Products
              </h2>
            </div>
            <button
              onClick={handleViewAllProducts}
              className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Explore All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {featuredRecentlyViewed.map((prod) => (
              <ProductCard key={`${prod.id}-${prod.image ? '1' : '0'}`} product={prod} />
            ))}
          </div>
        </section>
      )}

      {/* 4. Trending & Best Sellers Showcase Section */}
      {productsLoading ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3 w-28 rounded bg-pink-100 dark:bg-slate-800" />
              <div className="h-6 w-60 rounded-lg bg-pink-100 dark:bg-slate-800" />
            </div>
            <div className="h-4 w-24 rounded bg-pink-100 dark:bg-slate-800" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        </section>
      ) : (
        featuredBestSellers.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" /> Most Desired
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Best Sellers in South Asia
                </h2>
              </div>
              <button
                onClick={handleViewAllProducts}
                className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Explore All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {featuredBestSellers.map((prod) => (
                <ProductCard key={`${prod.id}-${prod.image ? '1' : '0'}`} product={prod} />
              ))}
            </div>
          </section>
        )
      )}

      {/* 5. Luxury Brand Atelier Strip Section */}
      {(brandsLoading || authorizedBrands.length > 0) && (
        <section className="bg-pink-100 dark:bg-pink-950/60 py-12 border-y border-pink-200 dark:border-pink-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            {brandsLoading ? (
              <div className="animate-pulse">
                <div className="text-center max-w-xl mx-auto mb-8 space-y-2.5">
                  <div className="h-3 w-40 mx-auto rounded bg-pink-100 dark:bg-slate-800" />
                  <div className="h-7 w-64 mx-auto rounded-lg bg-pink-100 dark:bg-slate-800" />
                  <div className="h-3.5 w-80 max-w-full mx-auto rounded bg-pink-100 dark:bg-slate-800" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-pink-200 dark:border-slate-700 space-y-2"
                    >
                      <div className="h-4 w-24 mx-auto rounded bg-pink-100 dark:bg-slate-700" />
                      <div className="h-3 w-28 mx-auto rounded bg-pink-100 dark:bg-slate-700" />
                      <div className="h-3 w-14 mx-auto rounded bg-pink-100 dark:bg-slate-700 mt-1" />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="text-center max-w-xl mx-auto mb-8">
                  <span className="text-xs font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400">
                    Authorized Brand Boutiques
                  </span>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-display mt-1">
                    Direct-Sourced Authenticity
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Every creation is backed by original international certificates, manufacturer warranty, and certified provenance.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                  {authorizedBrands.map((brand) => (
                    <div
                      key={brand.id}
                      onClick={() => navigate('products', { q: brand.name })}
                      className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-pink-200 dark:border-slate-700 text-center hover:border-pink-500 hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {brand.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {brand.category}
                      </div>
                      <span className="inline-block mt-2 text-[10px] font-semibold text-pink-600 dark:text-pink-400">
                        {brand.productCount} {brand.productCount === 1 ? 'Item' : 'Items'}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* 6. New Arrivals Grid Section */}
      {productsLoading ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3 w-28 rounded bg-pink-100 dark:bg-slate-800" />
              <div className="h-6 w-64 rounded-lg bg-pink-100 dark:bg-slate-800" />
            </div>
            <div className="h-4 w-32 rounded bg-pink-100 dark:bg-slate-800" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        </section>
      ) : (
        newArrivals.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" /> Latest Releases
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  New Arrivals & Special Editions
                </h2>
              </div>
              <button
                onClick={handleViewAllProducts}
                className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>See New Collection</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {newArrivals.map((prod) => (
                <ProductCard key={`${prod.id}-${prod.image ? '1' : '0'}`} product={prod} />
              ))}
            </div>
          </section>
        )
      )}

    </div>
  );
};