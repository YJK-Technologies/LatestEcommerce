// ProductListingPage.tsx
import React, { useState, useMemo, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { ProductCard } from '../../components/Product/ProductCard';
import {fetchBrandNameListApi,fetchProductsByBrandApi,BrandNameOption,} from '../../services/brandService';
import { INSERT_CONFIG } from '../../config/insertConfig';
import {Grid,List,SlidersHorizontal,X,Star,RotateCcw,Search,Check,} from 'lucide-react';
import {fetchProductListingCategoriesApi,ProductListingCategoryOption,} from '../../services/categoryService';
import {fetchProductRatingsSummaryAllApi,ProductRatingMapItem,} from '../../services/productReviewService';
import {fetchInventoryToggleFilterApi,fetchProductPriceFilterApi,InventoryToggleItem,} from '../../services/inventoryService';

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

  // Brand options from /getBrandName (brand_id + brand_name)
  const [brandOptions, setBrandOptions] = useState<BrandNameOption[]>([]);

  // Backend Category Filter options (code, name, slug, productCount)
  const [filterCategories, setFilterCategories] = useState<ProductListingCategoryOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadFilterCategories = async () => {
      setCategoriesLoading(true);
      try {
        const list = await fetchProductListingCategoriesApi(
          INSERT_CONFIG.company_code,
          INSERT_CONFIG.location_code
        );
        if (active) {
          setFilterCategories(list);
        }
      } finally {
        if (active) {
          setCategoriesLoading(false);
        }
      }
    };

    loadFilterCategories();
    return () => {
      active = false;
    };
  }, []);

  const totalCategoryProductsCount = useMemo(
    () =>
      filterCategories.length > 0
        ? filterCategories.reduce((sum, c) => sum + c.productCount, 0)
        : allProducts.length,
    [filterCategories, allProducts.length]
  );

  // Backend average ratings per product from /product_reviewsRatingFilter
  const [productRatingsMap, setProductRatingsMap] = useState<
    Record<string, ProductRatingMapItem>
  >({});

  useEffect(() => {
    let active = true;
    const loadProductRatings = async () => {
      const map = await fetchProductRatingsSummaryAllApi({
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      if (active) {
        setProductRatingsMap(map);
      }
    };

    loadProductRatings();
    return () => {
      active = false;
    };
  }, []);

  const getProductSqlRating = (productId: string): number => {
    const key = String(productId || '').trim().toLowerCase();
    return productRatingsMap[key]?.average_rating ?? 0;
  };

  // Backend In Stock & Free Express Delivery map (/getInventoryToggleFilter)
  const [inventoryToggleMap, setInventoryToggleMap] = useState<
    Record<string, InventoryToggleItem>
  >({});

  useEffect(() => {
    let active = true;
    const loadInventoryToggles = async () => {
      const map = await fetchInventoryToggleFilterApi({
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      if (active) {
        setInventoryToggleMap(map);
      }
    };

    loadInventoryToggles();
    return () => {
      active = false;
    };
  }, []);

  const [brandsLoading, setBrandsLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadBrandNames = async () => {
      setBrandsLoading(true);
      try {
        const list = await fetchBrandNameListApi({
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        });
        if (active) {
          setBrandOptions(list);
        }
      } catch (err) {
        console.error('Error fetching brand names:', err);
        if (active) {
          setBrandOptions([]);
        }
      } finally {
        if (active) {
          setBrandsLoading(false);
        }
      }
    };

    loadBrandNames();
    return () => {
      active = false;
    };
  }, []);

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

  // Stores brand_id values
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);

  const [brandMatchedItemCodes, setBrandMatchedItemCodes] = useState<string[] | null>(null);
  const [brandFilterLoading, setBrandFilterLoading] = useState<boolean>(false);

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
          const uniqueCodes = Array.from(new Set(results.flat()));
          setBrandMatchedItemCodes(uniqueCodes);
        }
      } finally {
        if (active) {
          setBrandFilterLoading(false);
        }
      }
    };

    loadBrandProducts();
    return () => {
      active = false;
    };
  }, [selectedBrands]);

  const [productMrpMap, setProductMrpMap] = useState<Record<string, number>>({});
  const [dbMaxMrp, setDbMaxMrp] = useState<number>(1000);
  const [maxPrice, setMaxPrice] = useState<number>(1000);
  const [priceInput, setPriceInput] = useState<string>('');

  useEffect(() => {
    let active = true;
    const loadPriceFilter = async () => {
      const { mrpMap, maxMrp } = await fetchProductPriceFilterApi({
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      if (active) {
        setProductMrpMap(mrpMap);
        setDbMaxMrp(maxMrp);
        setMaxPrice(maxMrp);
      }
    };

    loadPriceFilter();
    return () => {
      active = false;
    };
  }, []);

  const [minRating, setMinRating] = useState<number>(0);
  const [minDiscount, setMinDiscount] = useState<number>(0);
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [onlyFreeDelivery, setOnlyFreeDelivery] = useState<boolean>(false);

  // Update selectedCategory if routeParams changed
  useEffect(() => {
    if (routeParams.cat) {
      setSelectedCategory(routeParams.cat);
    }
  }, [routeParams.cat]);

  const getProductBrandId = (product: unknown): string => {
    const p = product as {
      brand_id?: string | number;
      brandId?: string | number;
      brand?: string;
    };
    return String(p.brand_id ?? p.brandId ?? p.brand ?? '').trim();
  };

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
    setMaxPrice(350000);
    setMinRating(0);
    setMinDiscount(0);
    setOnlyInStock(false);
    setOnlyFreeDelivery(false);
    setSearchQuery('');
    setMaxPrice(dbMaxMrp);
    setPriceInput('');
  };

  // Filter and Sort Pipeline
  const filteredProducts = useMemo(() => {
    return allProducts.filter((product) => {
      // Category filter (matches category name, code, or slug)
      if (selectedCategory !== 'All') {
        const matchedCat = filterCategories.find(
          (c) =>
            c.name.toLowerCase() === selectedCategory.toLowerCase() ||
            c.code.toLowerCase() === selectedCategory.toLowerCase() ||
            c.slug.toLowerCase() === selectedCategory.toLowerCase()
        );
        const prodCat = String(product.category || '').trim().toLowerCase();
        const prodCatName = String(product.categoryName || '').trim().toLowerCase();
        const targetName = (matchedCat?.name || selectedCategory).toLowerCase();
        const targetCode = (matchedCat?.code || '').toLowerCase();
        const targetSlug = (matchedCat?.slug || '').toLowerCase();

        const isMatch =
          prodCat === targetName ||
          prodCatName === targetName ||
          (targetCode && prodCat === targetCode) ||
          (targetSlug && prodCat === targetSlug);

        if (!isMatch) {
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
        const prodCode = String(product.id || '').trim().toLowerCase();
        if (!brandMatchedItemCodes.includes(prodCode)) {
          return false;
        }
      }

      // Price filter backed by SQL (tbl_item_brand_info.MRP_Price)
      const prodKey = String(product.id || '').trim().toLowerCase();
      const itemMrp = productMrpMap[prodKey] ?? product.originalPrice ?? product.price;
      if (itemMrp > maxPrice) {
        return false;
      }

      // Rating filter backed by SQL (/product_reviewsRatingFilter)
      if (minRating > 0) {
        const sqlAvgRating = getProductSqlRating(product.id);
        if (sqlAvgRating < minRating) {
          return false;
        }
      }

      // Discount filter
      if (minDiscount > 0 && product.discount < minDiscount) {
        return false;
      }

      // In Stock filter backed by SQL (tbl_inventory_summary closing_qty > 0)
      if (onlyInStock) {
        const key = String(product.id || '').trim().toLowerCase();
        const inv = inventoryToggleMap[key];
        if (!inv?.in_stock) {
          return false;
        }
      }

      // Free Delivery filter backed by SQL (tbl_item_add_info free_delivery = 1)
      if (onlyFreeDelivery) {
        const key = String(product.id || '').trim().toLowerCase();
        const inv = inventoryToggleMap[key];
        if (!inv?.free_delivery) {
          return false;
        }
      }

      return true;
    });
  }, [
    allProducts,
    selectedCategory,
    filterCategories,
    routeParams.q,
    routeParams.sub,
    searchQuery,
    selectedBrands,
    brandMatchedItemCodes,
    productRatingsMap,
    productMrpMap,
    maxPrice,
    minRating,
    minDiscount,
    onlyInStock,
    onlyFreeDelivery,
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
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-indigo-600" /> Filters
          {activeFiltersCount > 0 && (
            <span className="bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full text-[10px] font-bold">
              {activeFiltersCount}
            </span>
          )}
        </span>
        {activeFiltersCount > 0 && (
          <button
            onClick={handleClearFilters}
            className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer font-semibold"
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
            }}
            className={`w-full text-left px-2 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between ${
              selectedCategory === 'All'
                ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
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
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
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
            <span className="text-indigo-600 dark:text-indigo-400 font-bold">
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
            className="w-full accent-indigo-600 cursor-pointer"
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
                className="w-full pl-6 pr-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 tabular-nums"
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
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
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
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 font-bold'
                  : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{star}★ & above</span>
              </span>
              {minRating === star && <Check className="w-3.5 h-3.5 text-indigo-600" />}
            </button>
          ))}
        </div>
      </div>

      {/* Discount Percentage */}
      {/* <div>
        <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-2">
          Discount Percentage
        </h4>
        <div className="space-y-1">
          {[10, 15, 20].map((disc) => (
            <button
              key={disc}
              onClick={() => setMinDiscount(minDiscount === disc ? 0 : disc)}
              className={`w-full flex items-center justify-between px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                minDiscount === disc
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-bold'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{disc}% or more</span>
              {minDiscount === disc && <Check className="w-3.5 h-3.5 text-emerald-600" />}
            </button>
          ))}
        </div>
      </div> */}

      {/* Toggles: In Stock & Free Delivery */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <label className="flex items-center justify-between cursor-pointer">
          <span>In Stock Only</span>
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span>Free Express Delivery</span>
          <input
            type="checkbox"
            checked={onlyFreeDelivery}
            onChange={(e) => setOnlyFreeDelivery(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header bar: Title, Query breadcrumbs, View toggle, Sort */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Store</span>
            <span>/</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {selectedCategory}
            </span>
            {searchQuery && (
              <>
                <span>/</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                  &quot;{searchQuery}&quot;
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white font-display mt-1">
            {selectedCategory === 'All' ? 'Catalog Directory' : selectedCategory}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing <strong className="text-slate-900 dark:text-white">{sortedProducts.length}</strong> authenticated items
          </p>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-3">
          {/* Mobile Filter Button */}
          <button
            onClick={() => setIsMobileFilterOpen(true)}
            className="lg:hidden flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            <span>Filters ({activeFiltersCount})</span>
          </button>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 hidden sm:inline">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-600/30 cursor-pointer"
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
          <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800 p-0.5">
            <button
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
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sticky top-28 shadow-xs">
            {FilterContent}
          </div>
        </div>

        {/* Product Cards Grid / List */}
        <div className="lg:col-span-3">
          {sortedProducts.length === 0 ? (
            /* Empty State */
            <div className="text-center py-16 px-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400">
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
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors cursor-pointer shadow-xs"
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm h-full p-6 overflow-y-auto flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-4">
                <span className="font-bold text-base text-slate-900 dark:text-white">
                  Filter Catalog
                </span>
                <button
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {FilterContent}
            </div>

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 mt-6">
              <button
                onClick={() => setIsMobileFilterOpen(false)}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md cursor-pointer"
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