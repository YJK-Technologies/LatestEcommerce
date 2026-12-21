// ProductListingPage.tsx
import React, { useState, useMemo, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { ProductCard } from '../../components/Product/ProductCard';
import {
  fetchBrandNameListApi,
  fetchProductsByBrandApi,
  BrandNameOption,
} from '../../services/brandService';
import { INSERT_CONFIG } from '../../config/insertConfig';
import {
  Grid,
  List,
  SlidersHorizontal,
  X,
  Star,
  RotateCcw,
  Search,
  Check,
} from 'lucide-react';
import {
  fetchProductListingCategoriesApi,
  ProductListingCategoryOption,
  fetchProductsByCategoryApi,
} from '../../services/categoryService';
import {
  fetchProductRatingsSummaryAllApi,
  ProductRatingMapItem,
} from '../../services/productReviewService';
import {
  fetchInventoryToggleFilterApi,
  fetchProductPriceFilterApi,
} from '../../services/inventoryService';
import { Product } from '../../types';
import { fetchViewAllProducts } from '../../services/productService';

export const ProductListingPage: React.FC = () => {
  const {
    allProducts,
    categoriesList,
    routeParams,
    searchQuery,
    setSearchQuery,
    selectedCategorySlug,
    setSelectedCategorySlug,
    formatPrice,
  } = useShop();

  // View Mode: Grid or List
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState<
    'recommended' | 'price-asc' | 'price-desc' | 'rating' | 'discount' | 'newest'
  >('recommended');

  // Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    if (routeParams.cat) return routeParams.cat;
    if (selectedCategorySlug) {
      const match = categoriesList.find((c) => c.slug === selectedCategorySlug);
      return match ? match.name : 'All';
    }
    return 'All';
  });
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [dbMaxMrp, setDbMaxMrp] = useState<number>(1000);
  const [maxPrice, setMaxPrice] = useState<number>(1000);
  const [priceInput, setPriceInput] = useState<string>('');
  const [minRating, setMinRating] = useState<number>(0);
  const [minDiscount, setMinDiscount] = useState<number>(0);
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [onlyFreeDelivery, setOnlyFreeDelivery] = useState<boolean>(false);

  // Backend Sidebar Options
  const [brandOptions, setBrandOptions] = useState<BrandNameOption[]>([]);
  const [brandsLoading, setBrandsLoading] = useState<boolean>(false);
  const [filterCategories, setFilterCategories] = useState<ProductListingCategoryOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(false);

  // Backend Matched Item Codes (live per-filter SQL results)
  const [categoryMatchedItemCodes, setCategoryMatchedItemCodes] = useState<string[] | null>(null);
  const [categoryFilterLoading, setCategoryFilterLoading] = useState<boolean>(false);
  const [brandMatchedItemCodes, setBrandMatchedItemCodes] = useState<string[] | null>(null);
  const [brandFilterLoading, setBrandFilterLoading] = useState<boolean>(false);
  const [priceMatchedItemCodes, setPriceMatchedItemCodes] = useState<string[] | null>(null);
  const [productRatingsMap, setProductRatingsMap] = useState<Record<string, ProductRatingMapItem>>({});
  const [ratingMatchedItemCodes, setRatingMatchedItemCodes] = useState<string[] | null>(null);
  const [toggleMatchedItemCodes, setToggleMatchedItemCodes] = useState<string[] | null>(null);
  const [viewAllProducts, setViewAllProducts] = useState<Product[] | null>(null);
  const [viewAllLoading, setViewAllLoading] = useState<boolean>(false);

  const isViewAllMode = routeParams.view === 'all';

  // Load View All Products (/View_all_product) when navigated from HomePage buttons
  useEffect(() => {
    if (!isViewAllMode) {
      setViewAllProducts(null);
      return;
    }

    let active = true;
    const loadViewAll = async () => {
      setViewAllLoading(true);
      try {
        const list = await fetchViewAllProducts(
          INSERT_CONFIG.company_code,
          INSERT_CONFIG.location_code
        );
        if (active) {
          setViewAllProducts(list);
        }
      } catch (err) {
        console.error('Error loading view all products:', err);
        if (active) {
          setViewAllProducts([]);
        }
      } finally {
        if (active) {
          setViewAllLoading(false);
        }
      }
    };

    loadViewAll();
    return () => {
      active = false;
    };
  }, [isViewAllMode]);

  // Load Category Options
  useEffect(() => {
    let active = true;
    const loadFilterCategories = async () => {
      setCategoriesLoading(true);
      try {
        const list = await fetchProductListingCategoriesApi(
          INSERT_CONFIG.company_code,
          INSERT_CONFIG.location_code
        );
        if (active) setFilterCategories(list);
      } finally {
        if (active) setCategoriesLoading(false);
      }
    };
    loadFilterCategories();
    return () => { active = false; };
  }, []);

  const totalCategoryProductsCount = useMemo(
    () =>
      filterCategories.length > 0
        ? filterCategories.reduce((sum, c) => sum + c.productCount, 0)
        : allProducts.length,
    [filterCategories, allProducts.length]
  );

  // Load Brand Options
  useEffect(() => {
    let active = true;
    const loadBrandNames = async () => {
      setBrandsLoading(true);
      try {
        const list = await fetchBrandNameListApi({
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        });
        if (active) setBrandOptions(list);
      } catch (err) {
        console.error('Error fetching brand names:', err);
        if (active) setBrandOptions([]);
      } finally {
        if (active) setBrandsLoading(false);
      }
    };
    loadBrandNames();
    return () => { active = false; };
  }, []);

  // Load Initial Max MRP Ceiling
  useEffect(() => {
    let active = true;
    fetchProductPriceFilterApi({
      max_price: 0,
      company_code: INSERT_CONFIG.company_code,
      location_code: INSERT_CONFIG.location_code,
    }).then(({ maxMrp }) => {
      if (active) {
        setDbMaxMrp(maxMrp);
        setMaxPrice(maxMrp);
      }
    });
    return () => { active = false; };
  }, []);

  // 1. Live Category Filter (/getProductsByCategory)
  const loadProductsByCategoryCode = async (categoryCode: string) => {
    if (!categoryCode) {
      setCategoryMatchedItemCodes(null);
      return;
    }
    setCategoryFilterLoading(true);
    try {
      const codes = await fetchProductsByCategoryApi({
        category_code: categoryCode,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      setCategoryMatchedItemCodes(codes);
    } finally {
      setCategoryFilterLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCategory === 'All') {
      setCategoryMatchedItemCodes(null);
      return;
    }
    const matched = filterCategories.find(
      (c) =>
        c.name.toLowerCase() === selectedCategory.toLowerCase() ||
        c.code.toLowerCase() === selectedCategory.toLowerCase() ||
        c.slug.toLowerCase() === selectedCategory.toLowerCase()
    );
    if (matched?.code) {
      loadProductsByCategoryCode(matched.code);
    }
  }, [selectedCategory, filterCategories]);

  // 2. Live Brand Filter (/getProductsByBrand)
  useEffect(() => {
    if (selectedBrands.length === 0) {
      setBrandMatchedItemCodes(null);
      return;
    }

    let active = true;
    const loadBrandProducts = async () => {
      setBrandFilterLoading(true);
      try {
        const results = await Promise.all(
          selectedBrands.map((brandId) =>
            fetchProductsByBrandApi({
              brand_id: brandId,
              company_code: INSERT_CONFIG.company_code,
              location_code: INSERT_CONFIG.location_code,
            })
          )
        );
        if (active) {
          setBrandMatchedItemCodes(Array.from(new Set(results.flat())));
        }
      } finally {
        if (active) setBrandFilterLoading(false);
      }
    };

    loadBrandProducts();
    return () => { active = false; };
  }, [selectedBrands]);

  // 3. Live Price Range Filter (/getProductPriceFilter with 250ms debounce)
  useEffect(() => {
    if (maxPrice >= dbMaxMrp) {
      setPriceMatchedItemCodes(null);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      const { matchedCodes } = await fetchProductPriceFilterApi({
        max_price: maxPrice,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      if (active) setPriceMatchedItemCodes(matchedCodes);
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [maxPrice, dbMaxMrp]);

  // 4. Live Customer Rating Filter (/product_reviewsRatingFilter)
  useEffect(() => {
    let active = true;
    const loadRatingFilter = async () => {
      const map = await fetchProductRatingsSummaryAllApi({
        min_rating: minRating,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      if (active) {
        setProductRatingsMap(map);
        setRatingMatchedItemCodes(minRating > 0 ? Object.keys(map) : null);
      }
    };
    loadRatingFilter();
    return () => { active = false; };
  }, [minRating]);

  const getProductSqlRating = (productId: string): number => {
    const key = String(productId || '').trim().toLowerCase();
    return productRatingsMap[key]?.average_rating ?? 0;
  };

  // 5. Live In Stock & Free Delivery Filter (/getInventoryToggleFilter)
  useEffect(() => {
    if (!onlyInStock && !onlyFreeDelivery) {
      setToggleMatchedItemCodes(null);
      return;
    }

    let active = true;
    const loadToggleFilter = async () => {
      const codes = await fetchInventoryToggleFilterApi({
        only_in_stock: onlyInStock,
        only_free_delivery: onlyFreeDelivery,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      if (active) setToggleMatchedItemCodes(codes);
    };
    loadToggleFilter();
    return () => { active = false; };
  }, [onlyInStock, onlyFreeDelivery]);

  // Update selectedCategory if routeParams changed
  useEffect(() => {
    if (routeParams.cat) {
      setSelectedCategory(routeParams.cat);
    }
  }, [routeParams.cat]);

  const handleBrandToggle = (brandId: string) => {
    const normalizedId = String(brandId).trim();
    setSelectedBrands((prev) =>
      prev.includes(normalizedId)
        ? prev.filter((id) => id !== normalizedId)
        : [...prev, normalizedId]
    );
  };

  const handleClearFilters = () => {
    setSelectedCategory('All');
    setSelectedCategorySlug(null);
    setSelectedBrands([]);
    setMinRating(0);
    setMinDiscount(0);
    setOnlyInStock(false);
    setOnlyFreeDelivery(false);
    setSearchQuery('');
    setMaxPrice(dbMaxMrp);
    setPriceInput('');
    setCategoryMatchedItemCodes(null);
    setBrandMatchedItemCodes(null);
    setPriceMatchedItemCodes(null);
    setRatingMatchedItemCodes(null);
    setToggleMatchedItemCodes(null);
  };

  // Filter Pipeline (intersects live SQL results)
  const sourceProducts = useMemo(
    () => (isViewAllMode && viewAllProducts !== null ? viewAllProducts : allProducts),
    [isViewAllMode, viewAllProducts, allProducts]
  );

  // Filter Pipeline (intersects live SQL results)
  const filteredProducts = useMemo(() => {
    return sourceProducts.filter((product) => {
      const prodCode = String(product.id || '').trim().toLowerCase();

      // Category filter backed by SQL (/getProductsByCategory)
      if (selectedCategory !== 'All' && categoryMatchedItemCodes !== null) {
        if (!categoryMatchedItemCodes.includes(prodCode)) {
          return false;
        }
      }

      // Search query filter
      const q = (routeParams.q || searchQuery).trim().toLowerCase();
      if (q) {
        const matchesTitle = product.title.toLowerCase().includes(q);
        const matchesBrand = product.brand.toLowerCase().includes(q);
        const matchesCat = product.category.toLowerCase().includes(q);
        const matchesTag = product.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesBrand && !matchesCat && !matchesTag) {
          return false;
        }
      }

      // Subcategory filter from routeParams
      if (routeParams.sub && product.subcategory !== routeParams.sub) {
        return false;
      }

      // Brand filter backed by SQL (/getProductsByBrand)
      if (selectedBrands.length > 0 && brandMatchedItemCodes !== null) {
        if (!brandMatchedItemCodes.includes(prodCode)) {
          return false;
        }
      }

      // Price filter backed by SQL (/getProductPriceFilter)
      if (priceMatchedItemCodes !== null && !priceMatchedItemCodes.includes(prodCode)) {
        return false;
      }

      // Rating filter backed by SQL (/product_reviewsRatingFilter)
      if (ratingMatchedItemCodes !== null && !ratingMatchedItemCodes.includes(prodCode)) {
        return false;
      }

      // Discount filter
      if (minDiscount > 0 && product.discount < minDiscount) {
        return false;
      }

      // In Stock & Free Delivery backed by SQL (/getInventoryToggleFilter)
      if (toggleMatchedItemCodes !== null && !toggleMatchedItemCodes.includes(prodCode)) {
        return false;
      }

      return true;
    });
  }, [
    sourceProducts,
    selectedCategory,
    categoryMatchedItemCodes,
    routeParams.q,
    routeParams.sub,
    searchQuery,
    selectedBrands,
    brandMatchedItemCodes,
    priceMatchedItemCodes,
    ratingMatchedItemCodes,
    toggleMatchedItemCodes,
    minDiscount,
  ]);

  // Sorting
  const sortedProducts = useMemo(() => {
    const list = [...filteredProducts];
    switch (sortBy) {
      case 'price-asc':
        return list.sort((a, b) => a.price - b.price);
      case 'price-desc':
        return list.sort((a, b) => b.price - a.price);
      case 'rating':
        return list.sort(
          (a, b) => getProductSqlRating(b.id) - getProductSqlRating(a.id)
        );
      case 'discount':
        return list.sort((a, b) => b.discount - a.discount);
      case 'newest':
        return list.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
      case 'recommended':
      default:
        return list.sort((a, b) => (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0));
    }
  }, [filteredProducts, sortBy, productRatingsMap]);

  const activeFiltersCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    selectedBrands.length +
    (maxPrice < dbMaxMrp ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (minDiscount > 0 ? 1 : 0) +
    (onlyInStock ? 1 : 0) +
    (onlyFreeDelivery ? 1 : 0) +
    (searchQuery ? 1 : 0);

  // Render Filter Sidebar Content
  const FilterContent = (
    <div className="space-y-6 text-xs text-slate-700 dark:text-slate-300">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-pink-200 dark:border-slate-800">
        <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-pink-600" /> Filters
          {activeFiltersCount > 0 && (
            <span className="bg-pink-100 dark:bg-pink-900/60 text-pink-700 dark:text-pink-300 px-2 py-0.5 rounded-full text-[10px] font-bold">
              {activeFiltersCount}
            </span>
          )}
        </span>
        {activeFiltersCount > 0 && (
          <button
            onClick={handleClearFilters}
            className="text-[11px] text-pink-600 dark:text-pink-400 hover:underline flex items-center gap-1 cursor-pointer font-semibold"
          >
            <RotateCcw className="w-3 h-3" /> Reset All
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div>
        <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-2">
          Category
        </h4>
        <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
          <button
            onClick={() => {
              setSelectedCategory('All');
              setSelectedCategorySlug(null);
              setCategoryMatchedItemCodes(null);
            }}
            className={`w-full text-left px-2 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between ${
              selectedCategory === 'All'
                ? 'bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400 font-bold'
                : 'hover:bg-pink-100 dark:hover:bg-slate-800'
            }`}
          >
            <span>All Categories</span>
            <span className="text-slate-400 text-[10px]">{totalCategoryProductsCount}</span>
          </button>

          {categoriesLoading ? (
            <p className="text-[11px] text-slate-400 px-2 py-1">Loading categories...</p>
          ) : (
            filterCategories.map((c) => (
              <button
                key={c.code}
                onClick={() => {
                  setSelectedCategory(c.name);
                  setSelectedCategorySlug(c.slug);
                }}
                className={`w-full text-left px-2 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between ${
                  selectedCategory.toLowerCase() === c.name.toLowerCase() ||
                  selectedCategory.toLowerCase() === c.code.toLowerCase()
                    ? 'bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400 font-bold'
                    : 'hover:bg-pink-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate pr-1">{c.name}</span>
                <span className="text-slate-400 text-[10px] shrink-0">{c.productCount}</span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Interactive Price Range Slider (MRP_Price) */}
      <div>
        <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-2">
          Price Range (MRP)
        </h4>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-400">
            <span>{formatPrice(0)}</span>
            <span className="text-pink-600 dark:text-pink-400 font-bold">
              Up to {formatPrice(maxPrice)}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={dbMaxMrp}
            step={10}
            value={Math.min(maxPrice, dbMaxMrp)}
            onChange={(e) => {
              const val = Number(e.target.value);
              setMaxPrice(val);
              setPriceInput(String(val));
            }}
            className="w-full accent-pink-600 cursor-pointer"
          />

          {/* Custom Max Price Input */}
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Enter Max Price
            </label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-xs">
                ₹
              </span>
              <input
                type="number"
                min={0}
                max={dbMaxMrp}
                value={priceInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setPriceInput(raw);
                  if (raw.trim() === '') {
                    setMaxPrice(dbMaxMrp);
                    return;
                  }
                  const parsed = Number(raw);
                  if (!Number.isNaN(parsed) && parsed >= 0) {
                    setMaxPrice(parsed);
                  }
                }}
                placeholder={`Up to ${dbMaxMrp}`}
                className="w-full pl-6 pr-2.5 py-1.5 rounded-lg border border-pink-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-pink-500 tabular-nums"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Brand Checkboxes (displays brand_name, passes brand_id) */}
      <div>
        <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-2">
          Brand Atelier
        </h4>
        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
          {brandsLoading ? (
            <p className="text-[11px] text-slate-400">Loading brands...</p>
          ) : brandOptions.length === 0 ? (
            <p className="text-[11px] text-slate-400">No brands available</p>
          ) : (
            brandOptions.map((brand) => {
              const isChecked = selectedBrands.includes(brand.id);
              return (
                <label
                  key={brand.id}
                  className="flex items-center gap-2 cursor-pointer hover:text-slate-900 dark:hover:text-white"
                >
                  <input
                    type="checkbox"
                    value={brand.id}
                    checked={isChecked}
                    onChange={() => handleBrandToggle(brand.id)}
                    className="rounded border-pink-200 text-pink-600 focus:ring-pink-500 cursor-pointer"
                  />
                  <span className="truncate">{brand.name}</span>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* Minimum Rating */}
      <div>
        <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-2">
          Customer Rating
        </h4>
        <div className="space-y-1.5">
          {[4.5, 4.0, 3.5].map((star) => (
            <button
              key={star}
              onClick={() => setMinRating(minRating === star ? 0 : star)}
              className={`w-full flex items-center justify-between px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
                minRating === star
                  ? 'border-pink-600 bg-pink-50 dark:bg-pink-950/40 text-pink-600 font-bold'
                  : 'border-transparent hover:bg-pink-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{star}★ & above</span>
              </span>
              {minRating === star && <Check className="w-3.5 h-3.5 text-pink-600" />}
            </button>
          ))}
        </div>
      </div>

      {/* Toggles: In Stock & Free Delivery */}
      <div className="pt-2 border-t border-pink-200 dark:border-slate-800 space-y-2">
        <label className="flex items-center justify-between cursor-pointer">
          <span>In Stock Only</span>
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
            className="rounded border-pink-200 text-pink-600 focus:ring-pink-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span>Free Express Delivery</span>
          <input
            type="checkbox"
            checked={onlyFreeDelivery}
            onChange={(e) => setOnlyFreeDelivery(e.target.checked)}
            className="rounded border-pink-200 text-pink-600 focus:ring-pink-500 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 pb-24 lg:pb-8 overflow-x-hidden">
      {/* Header bar: Title, Query breadcrumbs, View toggle, Sort */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 sm:pb-6 border-b border-pink-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span>Store</span>
              <span>/</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200 break-words">
                {selectedCategory}
              </span>
              {searchQuery && (
                <>
                  <span>/</span>
                  <span className="text-pink-600 dark:text-pink-400 font-semibold break-all">
                    &quot;{searchQuery}&quot;
                  </span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white font-display mt-1 break-words">
              {selectedCategory === 'All' ? 'Catalog Directory' : selectedCategory}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing <strong className="text-slate-900 dark:text-white">{sortedProducts.length}</strong> authenticated items
            </p>
          </div>

          {/* Mobile-Only Filter Button (Top-Right Empty Space) */}
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            className="md:hidden shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl border border-pink-200 dark:border-slate-700 text-xs font-semibold hover:bg-pink-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-pink-600 shrink-0" />
            <span>Filters ({activeFiltersCount})</span>
          </button>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-2 sm:gap-3 w-full md:w-auto min-w-0">
          {/* Tablet Filter Button (md to lg) */}
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            className="hidden md:flex lg:hidden shrink-0 whitespace-nowrap items-center gap-1.5 px-3 py-2 rounded-xl border border-pink-200 dark:border-slate-700 text-xs font-semibold hover:bg-pink-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-pink-600 shrink-0" />
            <span>Filters ({activeFiltersCount})</span>
          </button>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 text-xs flex-1 md:flex-initial min-w-0">
            <span className="text-slate-400 hidden lg:inline shrink-0">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full md:w-auto min-w-0 truncate bg-white dark:bg-slate-800 border border-pink-200 dark:border-slate-700 rounded-xl px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-600/30 cursor-pointer"
            >
              <option value="recommended">Recommended & Best Sellers</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Customer Rating</option>
              <option value="discount">Biggest Discount %</option>
              <option value="newest">Newest First</option>
            </select>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center shrink-0 border border-pink-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar Filters + Products */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 mt-6">
        {/* Desktop Filter Sidebar */}
        <div className="hidden lg:block lg:col-span-1">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-5 sticky top-28 shadow-xs">
            {FilterContent}
          </div>
        </div>

        {/* Product Cards Grid / List */}
        <div className="lg:col-span-3">
          {viewAllLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 animate-pulse">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-pink-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                >
                  <div className="aspect-[4/3] w-full rounded-xl bg-pink-100 dark:bg-slate-800" />
                  <div className="h-4 w-3/4 rounded bg-pink-100 dark:bg-slate-800" />
                  <div className="h-4 w-1/2 rounded bg-pink-100 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          ) : sortedProducts.length === 0 ? (
            /* Empty State */
            <div className="text-center py-16 px-4 bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800">
              <div className="w-16 h-16 rounded-full bg-pink-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                No products match your criteria
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 mb-6">
                Try widening your price range, clearing brand selections, or searching for alternative keywords.
              </p>
              <button
                onClick={handleClearFilters}
                className="px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-semibold text-xs transition-colors cursor-pointer shadow-xs"
              >
                Reset All Filters
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {sortedProducts.map((product) => (
                <ProductCard key={product.id} product={product} viewMode="grid" />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {sortedProducts.map((product) => (
                <ProductCard key={product.id} product={product} viewMode="list" />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {isMobileFilterOpen && (
        <div
          onClick={() => setIsMobileFilterOpen(false)}
          className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 w-[88vw] max-w-sm h-[100dvh] p-5 sm:p-6 overflow-y-auto flex flex-col justify-between shadow-2xl"
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-pink-200 dark:border-slate-800 mb-4">
                <span className="font-bold text-base text-slate-900 dark:text-white">
                  Filter Catalog
                </span>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-pink-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {FilterContent}
            </div>

            <div className="pt-6 border-t border-pink-200 dark:border-slate-800 mt-6 pb-2">
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="w-full py-3 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs shadow-md cursor-pointer"
              >
                Apply Filters ({sortedProducts.length} Results)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};