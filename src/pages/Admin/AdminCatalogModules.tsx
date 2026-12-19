//AdminCatalogModules.tsx
import React, { useCallback, useState, useEffect } from 'react';
import { insertCategoryApi, updateCategoryApi, deleteCategoryApi, getCategoriesCodeNameApi } from "../../services/categoryService";
import { apiRequest } from '../../services/apiClient';
import { useShop } from '../../context/ShopContext';
import { Product, Category, Subcategory, Brand } from '../../types';
import { ProductImage } from '../../components/Common/ProductImage';
import { Plus, Search, Download, Edit, Trash2, Eye, EyeOff, X, RefreshCw, AlertTriangle, CheckCircle2, Layers, Award, Boxes, ChevronLeft, ChevronRight, Upload, } from 'lucide-react';
import {
  AdminProductGalleryTab,
  AdminProductHighlightsTab,
  AdminProductSpecsTab,
  AdminProductColorsTab,
  AdminProductMeasurementsTab,
} from './AdminProductSubModules';
import {
  fetchCountriesMaster,
  fetchStatusMaster,
  fetchUomMaster,
  fetchOurBrandMaster,
  fetchItemGroupMaster,
  CountryOption,
  AttributeOption,
  fetchStockLevelMaster,
} from '../../services/attributeMasterService';
import { INSERT_CONFIG } from '../../config/insertConfig';
import { resolveImageLocation } from "../../services/imageLocationService";
import { fetchInventoryItemStockApi, InventoryStockItem, } from '../../services/inventoryService';
import { searchProductsAdmin } from '../../services/productService';
import {
  fetchCodeGenerationApi,
  CodeGenerationType,
} from '../../services/numberSeriesService';
import { TablePagination } from './TablePagination';

const PRODUCTS_PER_PAGE = 10;

export function resolveProductImageLocation(rawImage: unknown): string {
  return resolveImageLocation(rawImage, "products");
}

export const AdminProductsModule: React.FC = () => {
  const {
    authUser,
    allProducts,
    refreshProducts,
    categoriesList,
    adminAddProduct,
    adminUpdateProduct,
    adminDeleteProduct,
    formatPrice,
    showToast,
  } = useShop();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<
    'product' | 'gallery' | 'highlights' | 'specifications' | 'colors' | 'measurements'
  >('product');

  const PRODUCT_TABS = [
    { id: 'product', label: 'Product' },
    { id: 'gallery', label: 'Product Gallery' },
    { id: 'highlights', label: 'Product Highlights' },
    { id: 'specifications', label: 'Product Specifications' },
    { id: 'colors', label: 'Product Colors' },
    { id: 'measurements', label: 'Product Measurements' },
  ] as const;

  const [catFilter, setCatFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState<string>('All');
  const [page, setPage] = useState(1);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [originalEditProductImage, setOriginalEditProductImage] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  const INITIAL_PRODUCT_FORM = {
    itemCode: '',
    title: '',
    itemWeight: 0,
    baseUom: '',
    secondaryUom: '',
    shortName: '',
    salesRateExTax: 0,
    salesRateIncTax: 0,
    purchasePrice: 0,
    price: 0,
    originalPrice: 0,
    discount: 0,
    localPurchaseTaxType: '',
    otherPurchaseTaxType: '',
    localSalesTaxType: '',
    otherSalesTaxType: '',
    hsnCode: '',
    registerBrand: '',
    ourBrand: '',
    status: '',
    itemGroupCode: '',
    image: '',
    brand: '',
    category: '',
    subcategory: '',
    stockCount: 0,
    inStock: true,
    isBestSeller: false,
    isNewArrival: false,
    isLimitedOffer: false,
    freeDelivery: false,
    deliveryEstimate: '',
    tagName: '',
    description: '',
  };

  const [newProd, setNewProd] = useState(INITIAL_PRODUCT_FORM);
  const [codeGeneration, setCodeGeneration] = useState<CodeGenerationType>('Auto');
  const [isLoadingCodeGen, setIsLoadingCodeGen] = useState<boolean>(true);

  useEffect(() => {
    if (activeTab !== 'product') return;
    let isMounted = true;
    setIsLoadingCodeGen(true);

    fetchCodeGenerationApi(INSERT_CONFIG.company_code, 'Item Brand')
      .then((mode) => {
        if (isMounted) setCodeGeneration(mode);
      })
      .finally(() => {
        if (isMounted) setIsLoadingCodeGen(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activeTab, isAddOpen]);

  const isAutoCode = codeGeneration === 'Auto';
  const isAddCodeDisabled = isAutoCode || isLoadingCodeGen || isCreating;

  const [statusOptions, setStatusOptions] = useState<AttributeOption[]>([]);
  const [uomOptions, setUomOptions] = useState<AttributeOption[]>([]);
  const [ourBrandOptions, setOurBrandOptions] = useState<AttributeOption[]>([]);
  const [itemGroupOptions, setItemGroupOptions] = useState<AttributeOption[]>([]);
  const [stockLevelOptions, setStockLevelOptions] = useState<AttributeOption[]>([]);
  const [productAttrsLoading, setProductAttrsLoading] = useState(false);
  const [productAttrsLoaded, setProductAttrsLoaded] = useState(false);

  type DropdownOption = { value: string; label: string };

  const [productCategoryOptions, setProductCategoryOptions] = useState<DropdownOption[]>([]);
  const [productSubcategoryOptions, setProductSubcategoryOptions] = useState<DropdownOption[]>([]);
  const [productBrandOptions, setProductBrandOptions] = useState<DropdownOption[]>([]);
  const [localPurchaseTaxOptions, setLocalPurchaseTaxOptions] = useState<DropdownOption[]>([]);
  const [otherPurchaseTaxOptions, setOtherPurchaseTaxOptions] = useState<DropdownOption[]>([]);
  const [localSalesTaxOptions, setLocalSalesTaxOptions] = useState<DropdownOption[]>([]);
  const [otherSalesTaxOptions, setOtherSalesTaxOptions] = useState<DropdownOption[]>([]);

  const extractRows = (res: unknown): Record<string, unknown>[] => {
    if (Array.isArray(res)) return res as Record<string, unknown>[];
    if (res && typeof res === 'object') {
      const obj = res as { data?: unknown; recordset?: unknown };
      if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
      if (Array.isArray(obj.recordset)) return obj.recordset as Record<string, unknown>[];
    }
    return [];
  };

  const fetchSubCategoriesCodeName = async (): Promise<DropdownOption[]> => {
    try {
      const res = await apiRequest('/getSubCategoriesCodeName', {
        method: 'POST',
        body: JSON.stringify({
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        }),
      });
      return extractRows(res)
        .map((r) => ({
          value: String(r.subcategory_id ?? r.Subcategory_Code ?? '').trim(),
          label: String(
            r.subcategory_name ?? r.Subcategory_Name ?? r.subcategory_id ?? ''
          ).trim(),
        }))
        .filter((o) => o.value.length > 0);
    } catch (err) {
      console.error('Error in fetchSubCategoriesCodeName:', err);
      return [];
    }
  };

  const fetchBrandNameOptions = async (): Promise<DropdownOption[]> => {
    try {
      const res = await apiRequest('/getBrandName', {
        method: 'POST',
        body: JSON.stringify({
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        }),
      });
      return extractRows(res)
        .map((r) => ({
          value: String(r.brand_id ?? r.brand_name ?? '').trim(),
          label: String(r.brand_name ?? r.brand_id ?? '').trim(),
        }))
        .filter((o) => o.value.length > 0);
    } catch (err) {
      console.error('Error in fetchBrandNameOptions:', err);
      return [];
    }
  };

  const fetchTaxOptions = async (endpoint: string): Promise<DropdownOption[]> => {
    try {
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          company_code: INSERT_CONFIG.company_code,
        }),
      });
      return extractRows(res)
        .map((r) => {
          const val = String(
            r.tax_type ?? r.tax_name_details ?? r.tax_name ?? Object.values(r)[0] ?? ''
          ).trim();
          const lbl = String(
            r.tax_name_details ?? r.tax_name ?? r.tax_type ?? Object.values(r)[0] ?? ''
          ).trim();
          return { value: val, label: lbl || val };
        })
        .filter((o) => o.value.length > 0);
    } catch (err) {
      console.error(`Error in ${endpoint}:`, err);
      return [];
    }
  };

  useEffect(() => {
    if (activeTab !== 'product' || productAttrsLoaded) return;

    let active = true;
    const loadProductAttributes = async () => {
      setProductAttrsLoading(true);
      try {
        const [
          statuses,
          uoms,
          ourBrands,
          itemGroups,
          stockLevels,
          categories,
          subcategories,
          brands,
          localPurTax,
          otherPurTax,
          localSalesTax,
          otherSalesTax,
        ] = await Promise.all([
          fetchStatusMaster(INSERT_CONFIG.company_code),
          fetchUomMaster(INSERT_CONFIG.company_code),
          fetchOurBrandMaster(INSERT_CONFIG.company_code),
          fetchItemGroupMaster(INSERT_CONFIG.company_code),
          fetchStockLevelMaster(INSERT_CONFIG.company_code),
          getCategoriesCodeNameApi(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code),
          fetchSubCategoriesCodeName(),
          fetchBrandNameOptions(),
          fetchTaxOptions('/gettaxitempur'),
          fetchTaxOptions('/getotherpurtax'),
          fetchTaxOptions('/gettaxitemsales'),
          fetchTaxOptions('/getothersalestax'),
        ]);
        if (!active) return;
        setStatusOptions(statuses);
        setUomOptions(uoms);
        setOurBrandOptions(ourBrands);
        setItemGroupOptions(itemGroups);
        setStockLevelOptions(stockLevels);
        setProductCategoryOptions(categories);
        setProductSubcategoryOptions(subcategories);
        setProductBrandOptions(brands);
        setLocalPurchaseTaxOptions(localPurTax);
        setOtherPurchaseTaxOptions(otherPurTax);
        setLocalSalesTaxOptions(localSalesTax);
        setOtherSalesTaxOptions(otherSalesTax);
        setProductAttrsLoaded(true);
      } finally {
        if (active) setProductAttrsLoading(false);
      }
    };

    loadProductAttributes();
    refreshProducts(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code);
    return () => {
      active = false;
    };
  }, [activeTab, productAttrsLoaded]);

  const handleProductImageChange = (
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

  const [searchedProducts, setSearchedProducts] = useState<Product[]>([]);
  const [isSearchingProducts, setIsSearchingProducts] = useState<boolean>(false);

  const runLiveProductSearch = useCallback(
    async (searchText: string, categoryVal: string, stockVal: string = 'All') => {
      setIsSearchingProducts(true);
      try {
        const results = await searchProductsAdmin({
          searchText: searchText.trim(),
          category: categoryVal === 'All' ? '' : categoryVal,
          stockLevel: stockVal === 'All' ? '' : stockVal,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        });
        setSearchedProducts(
          results.map((p) => ({
            ...p,
            image: resolveProductImageLocation(p.image),
          }))
        );
      } catch (err) {
        console.error('Error in live product search:', err);
        setSearchedProducts([]);
      } finally {
        setIsSearchingProducts(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab !== 'product') return;
    runLiveProductSearch(search, catFilter, stockFilter);
  }, [activeTab, catFilter, stockFilter, runLiveProductSearch]);

  const filtered = searchedProducts;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  const validateProductMandatoryFields = (
    fields: {
      itemCode?: string;
      title?: string;
      status?: string;
      registerBrand?: string;
      ourBrand?: string;
      baseUom?: string;
      secondaryUom?: string;
      purchasePrice?: number | string;
      price?: number | string;
      originalPrice?: number | string;
      hsnCode?: string;
      localPurchaseTaxType?: string;
      otherPurchaseTaxType?: string;
      localSalesTaxType?: string;
      otherSalesTaxType?: string;
    },
    isCreate: boolean
  ): string[] => {
    const missing: string[] = [];

    if (isCreate && !isAutoCode && !String(fields.itemCode || '').trim()) {
      missing.push('Item Code');
    }
    if (!String(fields.title || '').trim()) missing.push('Name');
    if (!String(fields.status || '').trim()) missing.push('Status');
    if (!String(fields.registerBrand || '').trim()) missing.push('Register Brand');
    if (!String(fields.ourBrand || '').trim()) missing.push('Our Brand');
    if (!String(fields.baseUom || '').trim()) missing.push('Base UOM');
    if (!String(fields.secondaryUom || '').trim()) missing.push('Secondary UOM');
    if (
      fields.purchasePrice === '' ||
      fields.purchasePrice === null ||
      fields.purchasePrice === undefined ||
      Number(fields.purchasePrice) <= 0
    ) {
      missing.push('Purchase Price');
    }
    if (
      fields.price === '' ||
      fields.price === null ||
      fields.price === undefined ||
      Number(fields.price) <= 0
    ) {
      missing.push('Sales Price (₹)');
    }
    if (
      fields.originalPrice === '' ||
      fields.originalPrice === null ||
      fields.originalPrice === undefined ||
      Number(fields.originalPrice) <= 0
    ) {
      missing.push('MRP Price (₹)');
    }
    if (!String(fields.hsnCode || '').trim()) missing.push('HSN Code');
    if (!String(fields.localPurchaseTaxType || '').trim()) {
      missing.push('Local Purchase Tax Type');
    }
    if (!String(fields.otherPurchaseTaxType || '').trim()) {
      missing.push('Other Purchase Tax Type');
    }
    if (!String(fields.localSalesTaxType || '').trim()) {
      missing.push('Local Sales Tax Type');
    }
    if (!String(fields.otherSalesTaxType || '').trim()) {
      missing.push('Other Sales Tax Type');
    }

    return missing;
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;

    const missingFields = validateProductMandatoryFields(newProd, true);
    if (missingFields.length > 0) {
      showToast(
        'Missing Mandatory Fields',
        `Please fill in: ${missingFields.join(', ')}`,
        'error'
      );
      return;
    }

    const sellingPrice = Number(newProd.price) || 0;
    const mrp = Math.max(Number(newProd.originalPrice) || 0, sellingPrice);
    const rawDiscount = Number(newProd.discount);
    const calcDiscount =
      Number.isFinite(rawDiscount) && rawDiscount >= 0
        ? rawDiscount
        : mrp > 0
          ? Math.round(((mrp - sellingPrice) / mrp) * 100)
          : 0;

    setIsCreating(true);
    try {
      const res = await adminAddProduct({
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        Item_code: isAutoCode ? '' : newProd.itemCode.trim(),
        item_category: newProd.category || '',
        Item_name: newProd.title.trim(),
        Item_wigh: Number(newProd.itemWeight) || 0,
        Item_BaseUOM: newProd.baseUom || '',
        Item_SecondaryUOM: newProd.secondaryUom || '',
        Item_short_name: newProd.shortName || '',
        Item_Last_salesRate_ExTax: Number(newProd.salesRateExTax) || 0,
        Item_Last_salesRate_IncludingTax: Number(newProd.salesRateIncTax) || 0,
        Item_std_purch_price: Number(newProd.purchasePrice) || 0,
        Item_std_sales_price: sellingPrice,
        Item_purch_tax_type: newProd.localPurchaseTaxType || '',
        Item_sales_tax_type: newProd.localSalesTaxType || '',
        hsn: newProd.hsnCode || '',
        Item_Register_Brand: newProd.registerBrand || '',
        Item_Our_Brand: newProd.ourBrand || '',
        status: newProd.status || 'Active',
        item_images: newProd.image || '',
        Item_other_purch_taxtype: newProd.otherPurchaseTaxType || '',
        Item_other_sales_taxtype: newProd.otherSalesTaxType || '',
        MRP_Price: mrp,
        discount_Percentage: calcDiscount,
        item_group_code: newProd.itemGroupCode || '',
        brand_id: Number(newProd.brand) || 0,
        subcategory_id: Number(newProd.subcategory) || 0,
        in_stock: newProd.inStock ? 1 : 0,
        stock_count: Number(newProd.stockCount) || 0,
        is_best_seller: newProd.isBestSeller ? 1 : 0,
        is_new_arrival: newProd.isNewArrival ? 1 : 0,
        is_limited_offer: newProd.isLimitedOffer ? 1 : 0,
        free_delivery: newProd.freeDelivery ? 1 : 0,
        delivery_estimate: newProd.deliveryEstimate || '',
        product_description: newProd.description || '',
        tag_name: newProd.tagName || '',
        created_by: authUser?.id || 'admin',
      });

      if (res.success) {
        setIsAddOpen(false);
        setNewProd(INITIAL_PRODUCT_FORM);
        setPage(1);
        await Promise.all([
          refreshProducts(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code),
          runLiveProductSearch(search, catFilter, stockFilter),
        ]);
      }
    } finally {
      setIsCreating(false);
    }
  };

  const openEditProductModal = (p: Product) => {
    const rawBrand = String(p.brand || '').trim();
    const matchedBrand = productBrandOptions.find(
      (opt) =>
        opt.value === rawBrand ||
        opt.label.toLowerCase() === rawBrand.toLowerCase()
    );
    const resolvedImg = resolveProductImageLocation(p.image);
    setOriginalEditProductImage(resolvedImg);
    setEditingProduct({
      ...p,
      image: resolvedImg,
      brand: matchedBrand ? matchedBrand.value : rawBrand,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || isUpdating) return;

    const missingFields = validateProductMandatoryFields(editingProduct, false);
    if (missingFields.length > 0) {
      showToast(
        'Missing Mandatory Fields',
        `Please fill in: ${missingFields.join(', ')}`,
        'error'
      );
      return;
    }

    const sellingPrice = Number(editingProduct.price) || 0;
    const mrp = Math.max(Number(editingProduct.originalPrice) || 0, sellingPrice);
    const rawDiscount = Number(editingProduct.discount);
    const calcDiscount =
      Number.isFinite(rawDiscount) && rawDiscount >= 0
        ? rawDiscount
        : mrp > 0
          ? Math.round(((mrp - sellingPrice) / mrp) * 100)
          : 0;

    setIsUpdating(true);
    try {
      const res = await adminUpdateProduct({
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        Item_code: editingProduct.id,
        item_category: editingProduct.category || '',
        Item_name: editingProduct.title.trim(),
        Item_wigh: Number(editingProduct.itemWeight) || 0,
        Item_BaseUOM: editingProduct.baseUom || '',
        Item_SecondaryUOM: editingProduct.secondaryUom || '',
        Item_short_name: editingProduct.shortName || '',
        Item_Last_salesRate_ExTax: Number(editingProduct.salesRateExTax) || 0,
        Item_Last_salesRate_IncludingTax: Number(editingProduct.salesRateIncTax) || 0,
        Item_std_purch_price: Number(editingProduct.purchasePrice) || 0,
        Item_std_sales_price: sellingPrice,
        Item_purch_tax_type: editingProduct.localPurchaseTaxType || '',
        Item_sales_tax_type: editingProduct.localSalesTaxType || '',
        hsn: editingProduct.hsnCode || '',
        Item_Register_Brand: editingProduct.registerBrand || '',
        Item_Our_Brand: editingProduct.ourBrand || '',
        status: editingProduct.status || 'Active',
        item_images: editingProduct.image || '',
        old_image_url: originalEditProductImage,
        Item_other_purch_taxtype: editingProduct.otherPurchaseTaxType || '',
        Item_other_sales_taxtype: editingProduct.otherSalesTaxType || '',
        MRP_Price: mrp,
        discount_Percentage: calcDiscount,
        item_group_code: editingProduct.itemGroupCode || '',
        brand_id: Number(editingProduct.brand) || 0,
        subcategory_id: Number(editingProduct.subcategory) || 0,
        in_stock: editingProduct.inStock ? 1 : 0,
        stock_count: Number(editingProduct.stockCount) || 0,
        is_best_seller: editingProduct.isBestSeller ? 1 : 0,
        is_new_arrival: editingProduct.isNewArrival ? 1 : 0,
        is_limited_offer: editingProduct.isLimitedOffer ? 1 : 0,
        free_delivery: editingProduct.freeDelivery ? 1 : 0,
        delivery_estimate: editingProduct.deliveryEstimate || '',
        product_description: editingProduct.description || '',
        tag_name:
          editingProduct.tagName ?? (editingProduct.tags || []).join(', '),
        modified_by: authUser?.id || 'admin',
      });

      if (res.success) {
        setEditingProduct(null);
        setOriginalEditProductImage('');
        await Promise.all([
          refreshProducts(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code),
          runLiveProductSearch(search, catFilter, stockFilter),
        ]);
      }
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (deletingProductId === product.id) return;
    setDeletingProductId(product.id);
    try {
      const res = await adminDeleteProduct({
        Item_code: product.id,
        item_images: resolveProductImageLocation(product.image),
        image_url: resolveProductImageLocation(product.image),
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (res.success) {
        await Promise.all([
          refreshProducts(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code),
          runLiveProductSearch(search, catFilter, stockFilter),
        ]);
      }
    } finally {
      setDeletingProductId(null);
    }
  };

  const exportProductsCsv = () => {
    const header = 'ID,Title,Brand,Category,Price,OriginalPrice,Stock,Rating\n';
    const rows = filtered
      .map(
        (p) =>
          `"${p.id}","${p.title.replace(/"/g, '""')}","${p.brand}","${p.category}",${p.price},${p.originalPrice},${p.stockCount},${p.rating}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yjk_catalog_export.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Catalog Exported', `${filtered.length} products exported to CSV`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Product Section Tabs Bar (Directly below Admin Top Bar) */}
      <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {PRODUCT_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-fit text-center px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${isActive
                ? 'bg-pink-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-pink-100 dark:hover:bg-slate-800'
                }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'gallery' && <AdminProductGalleryTab />}
      {activeTab === 'highlights' && <AdminProductHighlightsTab />}
      {activeTab === 'specifications' && <AdminProductSpecsTab />}
      {activeTab === 'colors' && <AdminProductColorsTab />}
      {activeTab === 'measurements' && <AdminProductMeasurementsTab />}

      {activeTab === 'product' && (
        <>
          {/* Toolbar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="grid grid-cols-2 lg:flex lg:items-center gap-2.5 flex-1">
              <div className="col-span-2 lg:flex-1 lg:min-w-[220px] lg:max-w-sm flex items-stretch rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setPage(1);
                      runLiveProductSearch(search, catFilter, stockFilter);
                    }
                  }}
                  placeholder="Search SKU, product title, brand..."
                  className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    runLiveProductSearch(search, catFilter, stockFilter);
                  }}
                  title="Search"
                  aria-label="Search products"
                  className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>

              <select
                value={catFilter}
                onChange={(e) => {
                  setCatFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full lg:w-auto px-2.5 sm:px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-medium"
              >
                <option value="All">All Categories ({allProducts.length})</option>
                {categoriesList.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                disabled={productAttrsLoading && stockLevelOptions.length === 0}
                value={stockFilter}
                onChange={(e) => {
                  setStockFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full lg:w-auto px-2.5 sm:px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-medium disabled:opacity-60"
              >
                <option value="All">All Stock Levels</option>
                {stockLevelOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 w-full lg:w-auto">
              <button
                type="button"
                onClick={exportProductsCsv}
                className="flex-1 lg:flex-initial justify-center px-3 py-2 rounded-xl border border-pink-200 dark:border-slate-700 text-xs font-semibold hover:bg-pink-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="flex-1 lg:flex-initial justify-center px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Product</span>
              </button>
              <button
                type="button"
                disabled={isSearchingProducts}
                onClick={() => runLiveProductSearch(search, catFilter, stockFilter)}
                title="Refresh Products & Stock"
                aria-label="Refresh Products"
                className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${isSearchingProducts ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Product Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Stock</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
                  {isSearchingProducts && paginated.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-500">
                        Searching products & closing stock...
                      </td>
                    </tr>
                  ) : paginated.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-500">
                        No matching products found in catalog.
                      </td>
                    </tr>
                  ) : (
                    paginated.map((p) => {
                      const displayImage = resolveProductImageLocation(p.image);
                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-pink-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-14 h-14 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700 shrink-0">
                                <ProductImage
                                  src={displayImage}
                                  alt={p.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white line-clamp-1 max-w-xs">
                                  {p.title}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {p.brand} · <span className="font-mono">{p.id}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-md bg-pink-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                              {p.categoryName || p.category || '—'}
                            </span>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {formatPrice(p.price)}
                            </div>
                            {p.discount > 0 && (
                              <div className="text-[10px] text-emerald-600 font-semibold">
                                -{p.discount}% off MRP
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            {p.stockCount <= 0 ? (
                              <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 font-bold text-[11px]">
                                Out of Stock ({p.stockCount})
                              </span>
                            ) : p.stockCount < 10 ? (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 font-bold text-[11px]">
                                Low ({p.stockCount})
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-bold text-[11px]">
                                {p.stockCount} units
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingProduct({ ...p, image: displayImage })}
                                title="Inspect Details"
                                className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProductModal(p)}
                                title="Edit Product"
                                className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-pink-950/40 text-pink-600 cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingProductId === p.id}
                                onClick={() => handleDeleteProduct(p)}
                                title="Delete Product"
                                className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {filtered.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(safePage * PRODUCTS_PER_PAGE, filtered.length)} of {filtered.length} SKUs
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

          {/* Add Product Modal */}
          {isAddOpen && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-2xl border border-pink-200 dark:border-slate-800 p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Add Product
                  </h3>
                  <button
                    type="button"
                    disabled={isCreating}
                    onClick={() => setIsAddOpen(false)}
                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form noValidate onSubmit={handleCreateProduct} className="space-y-4 text-xs">
                  {/* Row 1: Item Code, Name, Short Name, Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">
                        Item Code{!isAutoCode ? ' *' : ''}
                      </label>
                      <input
                        type="text"
                        required={!isAutoCode}
                        disabled={isAddCodeDisabled}
                        readOnly={isAddCodeDisabled}
                        value={isAutoCode ? '' : newProd.itemCode}
                        onChange={(e) => setNewProd({ ...newProd, itemCode: e.target.value })}
                        placeholder={
                          isLoadingCodeGen
                            ? 'Checking...'
                            : isAutoCode
                              ? 'Auto-generated'
                              : 'e.g. ITM001'
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Name *</label>
                      <input
                        type="text"
                        required
                        value={newProd.title}
                        onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
                        placeholder="Product name"
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Short Name</label>
                      <input
                        type="text"
                        value={newProd.shortName}
                        onChange={(e) => setNewProd({ ...newProd, shortName: e.target.value })}
                        placeholder="Short name"
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Status *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.status}
                        onChange={(e) => setNewProd({ ...newProd, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Status'}
                        </option>
                        {statusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 2: Category, Subcategory, Brand, Item Group Code */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Category</label>
                      <select
                        disabled={productAttrsLoading}
                        value={newProd.category}
                        onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Category'}
                        </option>
                        {productCategoryOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Subcategory</label>
                      <select
                        disabled={productAttrsLoading}
                        value={newProd.subcategory}
                        onChange={(e) => setNewProd({ ...newProd, subcategory: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Subcategory'}
                        </option>
                        {productSubcategoryOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Brand</label>
                      <select
                        disabled={productAttrsLoading}
                        value={newProd.brand}
                        onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Brand'}
                        </option>
                        {productBrandOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Item Group Code</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.itemGroupCode}
                        onChange={(e) => setNewProd({ ...newProd, itemGroupCode: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Item Group'}
                        </option>
                        {itemGroupOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 3: Register Brand, Our Brand, Base UOM, Secondary UOM */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Register Brand *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.registerBrand}
                        onChange={(e) => setNewProd({ ...newProd, registerBrand: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Register Brand'}
                        </option>
                        {ourBrandOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Our Brand *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.ourBrand}
                        onChange={(e) => setNewProd({ ...newProd, ourBrand: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Our Brand'}
                        </option>
                        {ourBrandOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Base UOM *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.baseUom}
                        onChange={(e) => setNewProd({ ...newProd, baseUom: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Base UOM'}
                        </option>
                        {uomOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Secondary UOM *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.secondaryUom}
                        onChange={(e) => setNewProd({ ...newProd, secondaryUom: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Secondary UOM'}
                        </option>
                        {uomOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 4: Without Tax, With Tax, Purchase Price, Sales Price */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Without Tax</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={newProd.salesRateExTax}
                        onChange={(e) =>
                          setNewProd({ ...newProd, salesRateExTax: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">With Tax</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={newProd.salesRateIncTax}
                        onChange={(e) =>
                          setNewProd({ ...newProd, salesRateIncTax: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Purchase Price *</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        required
                        value={newProd.purchasePrice}
                        onChange={(e) =>
                          setNewProd({ ...newProd, purchasePrice: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Sales Price (₹) *</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        required
                        value={newProd.price}
                        onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                  </div>

                  {/* Row 5: MRP Price, Discount %, HSN Code, Weight */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">MRP Price (₹) *</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        required
                        value={newProd.originalPrice}
                        onChange={(e) =>
                          setNewProd({ ...newProd, originalPrice: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Discount %</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={newProd.discount}
                        onChange={(e) =>
                          setNewProd({ ...newProd, discount: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">HSN Code *</label>
                      <input
                        type="text"
                        required
                        value={newProd.hsnCode}
                        onChange={(e) => setNewProd({ ...newProd, hsnCode: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Weight</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={newProd.itemWeight}
                        onChange={(e) =>
                          setNewProd({ ...newProd, itemWeight: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                  </div>

                  {/* Row 6: All 4 Tax Types */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Local Purchase Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.localPurchaseTaxType}
                        onChange={(e) =>
                          setNewProd({ ...newProd, localPurchaseTaxType: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {localPurchaseTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Other Purchase Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.otherPurchaseTaxType}
                        onChange={(e) =>
                          setNewProd({ ...newProd, otherPurchaseTaxType: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {otherPurchaseTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Local Sales Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.localSalesTaxType}
                        onChange={(e) =>
                          setNewProd({ ...newProd, localSalesTaxType: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {localSalesTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Other Sales Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={newProd.otherSalesTaxType}
                        onChange={(e) =>
                          setNewProd({ ...newProd, otherSalesTaxType: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {otherSalesTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 7: Delivery Estimate, Tag Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Delivery Estimate</label>
                      <input
                        type="text"
                        value={newProd.deliveryEstimate}
                        onChange={(e) =>
                          setNewProd({ ...newProd, deliveryEstimate: e.target.value })
                        }
                        placeholder="e.g. Tomorrow by 1:00 PM"
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Tag Name</label>
                      <input
                        type="text"
                        value={newProd.tagName}
                        onChange={(e) => setNewProd({ ...newProd, tagName: e.target.value })}
                        placeholder="e.g. Featured, Festive"
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                  </div>

                  {/* Row 8: Flags */}
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newProd.inStock}
                        onChange={(e) => setNewProd({ ...newProd, inStock: e.target.checked })}
                      />
                      <span>In Stock</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newProd.isBestSeller}
                        onChange={(e) =>
                          setNewProd({ ...newProd, isBestSeller: e.target.checked })
                        }
                      />
                      <span>Best Seller</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newProd.isNewArrival}
                        onChange={(e) =>
                          setNewProd({ ...newProd, isNewArrival: e.target.checked })
                        }
                      />
                      <span>New Arrival</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newProd.isLimitedOffer}
                        onChange={(e) =>
                          setNewProd({ ...newProd, isLimitedOffer: e.target.checked })
                        }
                      />
                      <span>Limited Offer</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newProd.freeDelivery}
                        onChange={(e) =>
                          setNewProd({ ...newProd, freeDelivery: e.target.checked })
                        }
                      />
                      <span>Free Delivery</span>
                    </label>
                  </div>

                  {/* Row 9: Description */}
                  <div>
                    <label className="font-semibold block mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={newProd.description}
                      onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                      placeholder="Enter product description..."
                      className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                    />
                  </div>

                  {/* Row 10: Direct Image Upload */}
                  <div>
                    <label className="font-semibold block mb-1">Product Image</label>
                    {newProd.image ? (
                      <div className="relative w-full h-44 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700">
                        <img
                          src={resolveProductImageLocation(newProd.image)}
                          alt="Product preview"
                          className="w-full h-full object-cover block"
                        />
                        <button
                          type="button"
                          onClick={() => setNewProd({ ...newProd, image: '' })}
                          title="Remove image"
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer"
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
                        <span className="text-[10px] text-slate-400 mt-0.5">PNG, JPG, WEBP</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleProductImageChange(e, (base64) =>
                              setNewProd((prev) => ({ ...prev, image: base64 }))
                            )
                          }
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      disabled={isCreating}
                      onClick={() => setIsAddOpen(false)}
                      className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isCreating}
                      className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                    >
                      {isCreating ? 'Saving...' : 'Save Product'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Product Modal */}
          {editingProduct && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-2xl border border-pink-200 dark:border-slate-800 p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Update Product
                  </h3>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => {
                      setEditingProduct(null);
                      setOriginalEditProductImage('');
                    }}
                    className="p-1 text-slate-400 cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form noValidate onSubmit={handleSaveEdit} className="space-y-4 text-xs">
                  {/* Row 1: Item Code (Read-Only), Name, Short Name, Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Item Code</label>
                      <input
                        type="text"
                        disabled
                        readOnly
                        value={editingProduct.id}
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Name *</label>
                      <input
                        type="text"
                        required
                        value={editingProduct.title}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, title: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Short Name</label>
                      <input
                        type="text"
                        value={editingProduct.shortName || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, shortName: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Status *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.status || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, status: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Status'}
                        </option>
                        {statusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 2: Category, Subcategory, Brand, Item Group Code */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Category</label>
                      <select
                        disabled={productAttrsLoading}
                        value={editingProduct.category}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, category: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Category'}
                        </option>
                        {productCategoryOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Subcategory</label>
                      <select
                        disabled={productAttrsLoading}
                        value={editingProduct.subcategory}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, subcategory: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Subcategory'}
                        </option>
                        {productSubcategoryOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Brand</label>
                      <select
                        disabled={productAttrsLoading}
                        value={editingProduct.brand}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, brand: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Brand'}
                        </option>
                        {productBrandOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Item Group Code </label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.itemGroupCode || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, itemGroupCode: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Item Group'}
                        </option>
                        {itemGroupOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 3: Register Brand, Our Brand, Base UOM, Secondary UOM */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Register Brand *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.registerBrand || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, registerBrand: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Register Brand'}
                        </option>
                        {ourBrandOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Our Brand *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.ourBrand || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, ourBrand: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Our Brand'}
                        </option>
                        {ourBrandOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Base UOM *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.baseUom || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, baseUom: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Base UOM'}
                        </option>
                        {uomOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Secondary UOM *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.secondaryUom || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, secondaryUom: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Secondary UOM'}
                        </option>
                        {uomOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 4: Without Tax, With Tax, Purchase Price, Sales Price */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Without Tax</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={editingProduct.salesRateExTax ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            salesRateExTax: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">With Tax</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={editingProduct.salesRateIncTax ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            salesRateIncTax: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Purchase Price *</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        required
                        value={editingProduct.purchasePrice ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            purchasePrice: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Sales Price (₹) *</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        required
                        value={editingProduct.price}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                  </div>

                  {/* Row 5: MRP Price, Discount %, HSN Code, Weight */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">MRP Price (₹) *</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        required
                        value={editingProduct.originalPrice}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            originalPrice: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Discount %</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={editingProduct.discount ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            discount: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">HSN Code *</label>
                      <input
                        type="text"
                        required
                        value={editingProduct.hsnCode || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, hsnCode: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Weight</label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={editingProduct.itemWeight ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            itemWeight: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                  </div>

                  {/* Row 6: All 4 Tax Types */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Local Purchase Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.localPurchaseTaxType || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            localPurchaseTaxType: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {localPurchaseTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Other Purchase Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.otherPurchaseTaxType || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            otherPurchaseTaxType: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {otherPurchaseTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Local Sales Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.localSalesTaxType || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            localSalesTaxType: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {localSalesTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Other Sales Tax Type *</label>
                      <select
                        required
                        disabled={productAttrsLoading}
                        value={editingProduct.otherSalesTaxType || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            otherSalesTaxType: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                      >
                        <option value="">
                          {productAttrsLoading ? 'Loading...' : 'Select Tax Type'}
                        </option>
                        {otherSalesTaxOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 7: Delivery Estimate, Tag Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Delivery Estimate</label>
                      <input
                        type="text"
                        value={editingProduct.deliveryEstimate || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            deliveryEstimate: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Tag Name</label>
                      <input
                        type="text"
                        value={editingProduct.tagName ?? (editingProduct.tags || []).join(', ')}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, tagName: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                      />
                    </div>
                  </div>

                  {/* Row 8: Flags */}
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProduct.inStock}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, inStock: e.target.checked })
                        }
                      />
                      <span>In Stock</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingProduct.isBestSeller)}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, isBestSeller: e.target.checked })
                        }
                      />
                      <span>Best Seller</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingProduct.isNewArrival)}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, isNewArrival: e.target.checked })
                        }
                      />
                      <span>New Arrival</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingProduct.isLimitedOffer)}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            isLimitedOffer: e.target.checked,
                          })
                        }
                      />
                      <span>Limited Offer</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingProduct.freeDelivery)}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, freeDelivery: e.target.checked })
                        }
                      />
                      <span>Free Delivery</span>
                    </label>
                  </div>

                  {/* Row 9: Description */}
                  <div>
                    <label className="font-semibold block mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={editingProduct.description || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, description: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                    />
                  </div>

                  {/* Row 10: Direct Image Upload + X Remove */}
                  <div>
                    <label className="font-semibold block mb-1">Product Image</label>
                    {editingProduct.image ? (
                      <div className="relative w-full h-44 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700">
                        <img
                          src={resolveProductImageLocation(editingProduct.image)}
                          alt={editingProduct.title}
                          className="w-full h-full object-cover block"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingProduct({ ...editingProduct, image: '' })}
                          title="Remove existing image"
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center w-full h-28 rounded-xl border-2 border-dashed border-pink-200 dark:border-slate-700 bg-pink-50 dark:bg-slate-800/50 hover:border-pink-500 cursor-pointer transition-colors">
                        <Upload className="w-5 h-5 text-slate-400 mb-1" />
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Click to upload new image
                        </span>
                        <span className="text-[10px] text-slate-400 mt-0.5">PNG, JPG, WEBP</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleProductImageChange(e, (base64) =>
                              setEditingProduct({ ...editingProduct, image: base64 })
                            )
                          }
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => {
                        setEditingProduct(null);
                        setOriginalEditProductImage('');
                      }}
                      className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                    >
                      {isUpdating ? 'Updating...' : 'Update Product'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* View Product Modal */}
          {viewingProduct && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-pink-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700 shrink-0">
                      <ProductImage
                        src={resolveProductImageLocation(viewingProduct.image)}
                        alt={viewingProduct.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600">
                        {viewingProduct.brand} ·{' '}
                        {viewingProduct.categoryName || viewingProduct.category}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {viewingProduct.title}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingProduct(null)}
                    className="p-1 text-slate-400 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {viewingProduct.description}
                </p>
                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 text-xs">
                  <div>
                    <span className="text-slate-400 block">Selling Price</span>
                    <strong className="text-slate-900 dark:text-white tabular-nums">
                      {formatPrice(viewingProduct.price)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Inventory</span>
                    <strong className="text-slate-900 dark:text-white tabular-nums">
                      {viewingProduct.stockCount} units
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Rating</span>
                    <strong className="text-slate-900 dark:text-white tabular-nums">
                      ★ {viewingProduct.rating} ({viewingProduct.reviewsCount})
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const AdminCategoriesModule: React.FC = () => {
  const { authUser, searchCategories, showToast } = useShop();

  const [search, setSearch] = useState("");
  const [categoriesData, setCategoriesData] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [originalEditImage, setOriginalEditImage] = useState("");
  const [isEditingSaving, setIsEditingSaving] = useState(false);
  const [updatingCatId, setUpdatingCatId] = useState<string | null>(null);
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);

  const [categoryCode, setCategoryCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState(1);
  const [image, setImage] = useState("");

  const [codeGeneration, setCodeGeneration] = useState<CodeGenerationType>("Auto");
  const [isLoadingCodeGen, setIsLoadingCodeGen] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    setIsLoadingCodeGen(true);

    fetchCodeGenerationApi(INSERT_CONFIG.company_code, "Category")
      .then((mode) => {
        if (isMounted) setCodeGeneration(mode);
      })
      .finally(() => {
        if (isMounted) setIsLoadingCodeGen(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isAddOpen]);

  const isAutoCode = codeGeneration === "Auto";
  const isAddCodeDisabled = isAutoCode || isLoadingCodeGen || isSaving;

  const normalizeCategories = (list: Category[]): Category[] =>
    list.map((c) => ({
      ...c,
      image: resolveImageLocation(c.image),
    }));

  const fetchFromCategorySearch = async (term = "") => {
    setIsLoading(true);
    try {
      const results = await searchCategories({
        Item_Category_Name: term.trim(),
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });
      setCategoriesData(Array.isArray(results) ? normalizeCategories(results) : []);
    } catch (err) {
      console.error("Error fetching from categorySearch:", err);
      setCategoriesData([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFromCategorySearch("");
  }, []);

  const handleImageFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (base64: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const validateCategoryMandatoryFields = (
    fields: {
      categoryCode?: string;
      name?: string;
      displayOrder?: number | string;
    },
    isCreate: boolean
  ): string[] => {
    const missing: string[] = [];

    if (isCreate && !isAutoCode && !String(fields.categoryCode || "").trim()) {
      missing.push("Category Code");
    }
    if (!String(fields.name || "").trim()) {
      missing.push("Category Name");
    }
    if (
      fields.displayOrder === "" ||
      fields.displayOrder === null ||
      fields.displayOrder === undefined ||
      Number(fields.displayOrder) <= 0
    ) {
      missing.push("Display Order");
    }

    return missing;
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const missingFields = validateCategoryMandatoryFields(
      { categoryCode, name, displayOrder },
      true
    );
    if (missingFields.length > 0) {
      showToast(
        "Missing Mandatory Fields",
        `Please fill in: ${missingFields.join(", ")}`,
        "error"
      );
      return;
    }

    const cleanName = name.trim();
    const orderNum = Number(displayOrder) || 1;

    setIsSaving(true);
    try {
      const res = await insertCategoryApi({
        Item_Category_Code: isAutoCode ? "" : categoryCode.trim(),
        Item_Category_Name: cleanName,
        Item_Category_Description: description.trim(),
        Item_Category_Image: image,
        Is_Active: 1,
        Display_Order: orderNum,
        product_count: 0,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        created_by: authUser?.id || "admin",
      });

      if (res.success) {
        setIsAddOpen(false);
        setCategoryCode("");
        setName("");
        setDescription("");
        setDisplayOrder(1);
        setImage("");
        await fetchFromCategorySearch(search);
      } else {
        showToast("Save Failed", res.message || "Could not create category", "error");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat || isEditingSaving) return;

    const missingFields = validateCategoryMandatoryFields(
      { name: editingCat.name, displayOrder: editingCat.displayOrder },
      false
    );
    if (missingFields.length > 0) {
      showToast(
        "Missing Mandatory Fields",
        `Please fill in: ${missingFields.join(", ")}`,
        "error"
      );
      return;
    }

    setIsEditingSaving(true);
    try {
      const res = await updateCategoryApi({
        Item_Category_Code: editingCat.id,
        Item_Category_Name: editingCat.name.trim(),
        Item_Category_Description: (editingCat.description || "").trim(),
        Item_Category_Image: editingCat.image || "",
        old_image_url: originalEditImage,
        Is_Active: editingCat.status === "Hidden" ? 0 : 1,
        Display_Order: Number(editingCat.displayOrder) || 1,
        product_count: Number(editingCat.productCount) || 0,
        Keyfield: `${String(editingCat.id).trim()}_${INSERT_CONFIG.company_code.trim()}`,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        modified_by: authUser?.id || "admin",
      });

      if (res.success) {
        setEditingCat(null);
        setOriginalEditImage("");
        await fetchFromCategorySearch(search);
      } else {
        showToast("Update Failed", res.message || "Could not update category", "error");
      }
    } finally {
      setIsEditingSaving(false);
    }
  };

  const handleToggleCatStatus = async (cat: Category) => {
    if (updatingCatId === cat.id) return;
    const nextStatus: Category["status"] =
      cat.status === "Hidden" ? "Active" : "Hidden";

    setUpdatingCatId(cat.id);
    try {
      const currentImg = resolveImageLocation(cat.image);
      const res = await updateCategoryApi({
        Item_Category_Code: cat.id,
        Item_Category_Name: cat.name.trim(),
        Item_Category_Description: (cat.description || "").trim(),
        Item_Category_Image: currentImg,
        old_image_url: currentImg,
        Is_Active: nextStatus === "Hidden" ? 0 : 1,
        Display_Order: Number(cat.displayOrder) || 1,
        product_count: Number(cat.productCount) || 0,
        Keyfield: `${String(cat.id).trim()}_${INSERT_CONFIG.company_code.trim()}`,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        modified_by: authUser?.id || "admin",
      });

      if (res.success) {
        await fetchFromCategorySearch(search);
      }
    } finally {
      setUpdatingCatId(null);
    }
  };

  const handleDeleteCat = async (cat: Category) => {
    if (deletingCatId === cat.id) return;

    setDeletingCatId(cat.id);
    try {
      const res = await deleteCategoryApi({
        Item_Category_Code: cat.id,
        Item_Category_Image: cat.image || "",
        image_url: cat.image || "",
        Keyfield: `${String(cat.id).trim()}_${INSERT_CONFIG.company_code.trim()}`,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (res.success) {
        await fetchFromCategorySearch(search);
      }
    } finally {
      setDeletingCatId(null);
    }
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
              if (e.key === "Enter") {
                e.preventDefault();
                fetchFromCategorySearch(search);
              }
            }}
            placeholder="Search categories..."
            className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => fetchFromCategorySearch(search)}
            title="Search Categories"
            aria-label="Search Categories"
            className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Category</span>
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fetchFromCategorySearch(search)}
            title="Refresh Categories"
            aria-label="Refresh Categories"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 py-10 px-4 text-center text-xs text-slate-500">
          Loading categories...
        </div>
      ) : categoriesData.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 py-10 px-4 text-center text-xs text-slate-500">
          No categories found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {categoriesData.map((cat) => {
            const isHidden = cat.status === "Hidden";
            const displayImage = resolveImageLocation(cat.image);
            return (
              <div
                key={cat.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex gap-4 items-start"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700 shrink-0">
                  <ProductImage
                    src={displayImage}
                    alt={cat.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {cat.name}
                    </h4>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${isHidden
                        ? "bg-pink-100 text-slate-500 dark:bg-slate-800"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                        }`}
                    >
                      {cat.status || "Active"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {cat.productCount} items · {cat.subcategories} subcategories
                  </p>
                  <div className="flex items-center justify-end gap-1.5 mt-3 pt-2 border-t border-pink-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setOriginalEditImage(displayImage);
                        setEditingCat({
                          ...cat,
                          image: displayImage,
                        });
                      }}
                      title="Edit Category"
                      aria-label="Edit Category"
                      className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-pink-950/40 text-pink-600 dark:text-pink-400 cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={updatingCatId === cat.id}
                      onClick={() => handleToggleCatStatus(cat)}
                      title={isHidden ? "Activate Category" : "Hide Category"}
                      aria-label={isHidden ? "Activate Category" : "Hide Category"}
                      className={`p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-50 cursor-pointer ${
                        isHidden
                          ? "hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                          : "hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {isHidden ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={deletingCatId === cat.id}
                      onClick={() => handleDeleteCat(cat)}
                      title="Delete Category"
                      aria-label="Delete Category"
                      className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-pink-600" />
                Add Category
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsAddOpen(false)}
                className="p-1 text-slate-400 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form noValidate onSubmit={handleAdd} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">
                  Category Code{!isAutoCode ? " *" : ""}
                </label>
                <input
                  type="text"
                  required={!isAutoCode}
                  disabled={isAddCodeDisabled}
                  readOnly={isAddCodeDisabled}
                  value={isAutoCode ? "" : categoryCode}
                  onChange={(e) => setCategoryCode(e.target.value)}
                  placeholder={
                    isLoadingCodeGen
                      ? "Checking..."
                      : isAutoCode
                        ? "Auto-generated"
                        : "e.g. CAT001"
                  }
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Smart Home & Robotics"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter category description..."
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Display Order *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  placeholder="e.g. 1"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Category Image</label>
                {image ? (
                  <div className="relative w-full h-44 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700">
                    <img
                      src={resolveImageLocation(image)}
                      alt="Category preview"
                      className="w-full h-full object-cover block"
                    />
                    <button
                      type="button"
                      onClick={() => setImage("")}
                      title="Remove image"
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer"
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
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingCat && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Update Category
              </h3>
              <button
                type="button"
                disabled={isEditingSaving}
                onClick={() => {
                  setEditingCat(null);
                  setOriginalEditImage("");
                }}
                className="p-1 text-slate-400 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form noValidate onSubmit={handleEditSave} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Category Code</label>
                <input
                  type="text"
                  disabled
                  readOnly
                  value={editingCat.id}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={editingCat.name}
                  onChange={(e) =>
                    setEditingCat({ ...editingCat, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editingCat.description || ""}
                  onChange={(e) =>
                    setEditingCat({
                      ...editingCat,
                      description: e.target.value,
                    })
                  }
                  placeholder="Enter category description..."
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Display Order *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editingCat.displayOrder ?? 1}
                  onChange={(e) =>
                    setEditingCat({
                      ...editingCat,
                      displayOrder: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Category Image</label>
                {editingCat.image ? (
                  <div className="relative w-full h-44 rounded-xl overflow-hidden border border-pink-200 dark:border-slate-700">
                    <img
                      src={resolveImageLocation(editingCat.image)}
                      alt={editingCat.name}
                      className="w-full h-full object-cover block"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingCat({ ...editingCat, image: "" })}
                      title="Remove existing image"
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-28 rounded-xl border-2 border-dashed border-pink-200 dark:border-slate-700 bg-pink-50 dark:bg-slate-800/50 hover:border-pink-500 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-400 mb-1" />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Click to upload new image
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      PNG, JPG, WEBP
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleImageFileChange(e, (base64) =>
                          setEditingCat({ ...editingCat, image: base64 })
                        )
                      }
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isEditingSaving}
                  onClick={() => {
                    setEditingCat(null);
                    setOriginalEditImage("");
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditingSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isEditingSaving ? "Updating..." : "Update Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminSubcategoriesModule: React.FC = () => {
  const {
    authUser,
    subcategoriesList,
    subcategoriesLoading,
    refreshSubcategories,
    categoriesList,
    adminAddSubcategory,
    adminUpdateSubcategory,
    adminDeleteSubcategory,
  } = useShop();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditingSaving, setIsEditingSaving] = useState(false);
  const [updatingSubId, setUpdatingSubId] = useState<string | null>(null);
  const [deletingSubId, setDeletingSubId] = useState<string | null>(null);
  const [editingSub, setEditingSub] = useState<Subcategory | null>(null);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categoriesList[0]?.id || '');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);

  const triggerSearch = async (nextSearch = search, nextCat = catFilter) => {
    await refreshSubcategories({
      category_id: nextCat === 'All' ? '' : nextCat,
      subcategory_name: nextSearch.trim(),
      company_code: INSERT_CONFIG.company_code,
      location_code: INSERT_CONFIG.location_code,
    });
  };

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
    triggerSearch(search, catFilter);
  }, [catFilter, categoriesList]);

  const totalPages = Math.max(1, Math.ceil(subcategoriesList.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PRODUCTS_PER_PAGE;
  const paginatedSubcategories = subcategoriesList.slice(
    startIndex,
    startIndex + PRODUCTS_PER_PAGE
  );

  const handleOpenAdd = () => {
    setCategoryId(categoriesList[0]?.id || '');
    setName('');
    setDescription('');
    setDisplayOrder(subcategoriesList.length + 1);
    setIsAddOpen(true);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSaving) return;

    const parentCat = categoriesList.find((c) => c.id === categoryId) || categoriesList[0];
    const cleanName = name.trim();
    const orderNum = Number(displayOrder) || 1;

    setIsSaving(true);
    try {
      const res = await adminAddSubcategory(
        {
          subcategory_id: null,
          category_id: parentCat?.id || '',
          subcategory_name: cleanName,
          Display_Order: orderNum,
          Is_Active: 1,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          created_by: authUser?.id || '',
        },
        {
          categoryName: parentCat?.name || 'Uncategorized',
          description: description.trim(),
        }
      );

      if (res.success) {
        setIsAddOpen(false);
        setName('');
        setDescription('');
        await triggerSearch(search, catFilter);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub || !editingSub.name.trim() || isEditingSaving) return;

    const parentCat = categoriesList.find((c) => c.id === editingSub.categoryId);
    const nextStatus: 'Active' | 'Close' =
      editingSub.status === 'Active' ? 'Active' : 'Close';

    setIsEditingSaving(true);
    try {
      const res = await adminUpdateSubcategory(
        {
          subcategory_id: editingSub.id,
          category_id: editingSub.categoryId,
          subcategory_name: editingSub.name.trim(),
          subcategory_description: (editingSub.description || '').trim(),
          Display_Order: Number(editingSub.displayOrder) || 1,
          subcategory_status: nextStatus,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          modified_by: authUser?.id || '',
        },
        {
          ...editingSub,
          categoryName: parentCat?.name || editingSub.categoryName,
        }
      );

      if (res.success) {
        setEditingSub(null);
        await triggerSearch(search, catFilter);
      }
    } finally {
      setIsEditingSaving(false);
    }
  };

  const handleToggleSubStatus = async (sub: Subcategory) => {
    if (updatingSubId === sub.id) return;
    const nextStatus: 'Active' | 'Close' = sub.status === 'Active' ? 'Close' : 'Active';

    setUpdatingSubId(sub.id);
    try {
      const res = await adminUpdateSubcategory(
        {
          subcategory_id: sub.id,
          category_id: sub.categoryId,
          subcategory_name: sub.name,
          subcategory_description: sub.description || '',
          Display_Order: Number(sub.displayOrder) || 1,
          subcategory_status: nextStatus,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          modified_by: authUser?.id || '',
        },
        sub
      );

      if (res.success) {
        await triggerSearch(search, catFilter);
      }
    } finally {
      setUpdatingSubId(null);
    }
  };

  const handleDeleteSub = async (sub: Subcategory) => {
    if (deletingSubId === sub.id) return;

    setDeletingSubId(sub.id);
    try {
      const res = await adminDeleteSubcategory({
        subcategory_id: sub.id,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (res.success) {
        await triggerSearch(search, catFilter);
      }
    } finally {
      setDeletingSubId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 flex-1">
          <div className="lg:flex-1 lg:min-w-[200px] lg:max-w-sm flex items-stretch rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setCurrentPage(1);
                  triggerSearch(search, catFilter);
                }
              }}
              placeholder="Search subcategories..."
              className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setCurrentPage(1);
                triggerSearch(search, catFilter);
              }}
              title="Search Subcategories"
              aria-label="Search Subcategories"
              className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="w-full lg:w-auto px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-medium"
          >
            <option value="All">All Categories ({subcategoriesList.length})</option>
            {categoriesList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex-1 lg:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Subcategory</span>
          </button>
          <button
            type="button"
            disabled={subcategoriesLoading}
            onClick={() => triggerSearch(search, catFilter)}
            title="Refresh Subcategories"
            aria-label="Refresh Subcategories"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${subcategoriesLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Subcategories Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Subcategory Name</th>
                <th className="py-3 px-4">Parent Category</th>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
              {subcategoriesLoading ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                    Loading subcategories...
                  </td>
                </tr>
              ) : paginatedSubcategories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No subcategories found. Click &quot;Add Subcategory&quot; to create one.
                  </td>
                </tr>
              ) : (
                paginatedSubcategories.map((sub) => (
                  <tr key={sub.id} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      {sub.name}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-pink-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                        {sub.categoryName}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold">{sub.displayOrder}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${sub.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                          }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingSub(sub)}
                          title="Edit Subcategory"
                          aria-label="Edit Subcategory"
                          className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-pink-950/40 text-pink-600 dark:text-pink-400 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={updatingSubId === sub.id}
                          onClick={() => handleToggleSubStatus(sub)}
                          title={sub.status === 'Active' ? 'Close Subcategory' : 'Activate Subcategory'}
                          aria-label={sub.status === 'Active' ? 'Close Subcategory' : 'Activate Subcategory'}
                          className={`p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-50 cursor-pointer ${
                            sub.status === 'Active'
                              ? 'hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                              : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {sub.status === 'Active' ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={deletingSubId === sub.id}
                          onClick={() => handleDeleteSub(sub)}
                          title="Delete Subcategory"
                          aria-label="Delete Subcategory"
                          className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer (10 rows per page) */}
        {subcategoriesList.length > 0 && (
          <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-500">
            <div>
              Showing{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {startIndex + 1}–{Math.min(startIndex + PRODUCTS_PER_PAGE, subcategoriesList.length)}
              </span>{' '}
              of{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {subcategoriesList.length}
              </span>{' '}
              subcategories
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="w-7 h-7 rounded-lg border border-pink-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-pink-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {safePage} <span className="font-normal text-slate-400">/</span> {totalPages}
              </span>

              <button
                type="button"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="w-7 h-7 rounded-lg border border-pink-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-pink-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Subcategory Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-pink-600" />
                Add Subcategory
              </h3>
              <button
                onClick={() => setIsAddOpen(false)}
                disabled={isSaving}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Parent Category</label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                >
                  {categoriesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Subcategory Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Smartphones, Running Shoes"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Display Order</label>
                <input
                  type="number"
                  min={1}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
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
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : 'Save Subcategory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subcategory Modal */}
      {editingSub && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Update Subcategory
              </h3>
              <button
                onClick={() => setEditingSub(null)}
                disabled={isEditingSaving}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSave} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Parent Category</label>
                <select
                  value={editingSub.categoryId}
                  onChange={(e) => setEditingSub({ ...editingSub, categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                >
                  {categoriesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Subcategory Name</label>
                <input
                  type="text"
                  required
                  value={editingSub.name}
                  onChange={(e) => setEditingSub({ ...editingSub, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Display Order</label>
                <input
                  type="number"
                  min={1}
                  value={editingSub.displayOrder}
                  onChange={(e) =>
                    setEditingSub({ ...editingSub, displayOrder: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isEditingSaving}
                  onClick={() => setEditingSub(null)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditingSaving}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {isEditingSaving ? 'Updating...' : 'Update Subcategory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminBrandsModule: React.FC = () => {
  const {
    authUser,
    brandsList,
    brandsLoading,
    refreshBrands,
    categoriesList,
    adminAddBrand,
    adminUpdateBrand,
    adminDeleteBrand,
  } = useShop();

  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categoriesList[0]?.name || 'Mobiles & Tablets');
  const [origin, setOrigin] = useState('');
  const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [featured, setFeatured] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [updatingBrandId, setUpdatingBrandId] = useState<string | null>(null);
  const [deletingBrandId, setDeletingBrandId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadCountries = async () => {
      setCountriesLoading(true);
      try {
        const list = await fetchCountriesMaster(INSERT_CONFIG.company_code);
        if (!active) return;
        setCountryOptions(list);
        if (list.length > 0) {
          setOrigin((prev) =>
            prev && list.some((c) => c.value === prev) ? prev : list[0].value
          );
        } else {
          setOrigin('');
        }
      } finally {
        if (active) {
          setCountriesLoading(false);
        }
      }
    };

    loadCountries();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    refreshBrands(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code, '');
  }, []);

  const totalPages = Math.max(1, Math.ceil(brandsList.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PRODUCTS_PER_PAGE;
  const paginatedBrands = brandsList.slice(startIndex, startIndex + PRODUCTS_PER_PAGE);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !origin || isSaving) return;

    setIsSaving(true);
    try {
      const res = await adminAddBrand({
        brand_name: name.trim(),
        primary_category: category,
        origin_country: origin,
        product_count: 0,
        is_featured: featured ? 1 : 0,
        brand_status: 'Active',
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        created_by: authUser?.id || '',
      });

      if (res.success) {
        setIsAddOpen(false);
        setName('');
        if (countryOptions.length > 0) {
          setOrigin(countryOptions[0].value);
        }
        setCurrentPage(1);
        await refreshBrands(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code, search.trim());
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleBrandStatus = async (brand: Brand) => {
    if (updatingBrandId === brand.id) return;
    const nextStatus: 'Active' | 'Close' = brand.status === 'Active' ? 'Close' : 'Active';

    setUpdatingBrandId(brand.id);
    try {
      const res = await adminUpdateBrand({
        brand_id: brand.id,
        brand_status: nextStatus,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        modified_by: authUser?.id || '',
      });

      if (res.success) {
        await refreshBrands(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code, search.trim());
      }
    } finally {
      setUpdatingBrandId(null);
    }
  };

  const handleDeleteBrand = async (brand: Brand) => {
    if (deletingBrandId === brand.id) return;

    setDeletingBrandId(brand.id);
    try {
      const res = await adminDeleteBrand({
        brand_id: brand.id,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (res.success) {
        await refreshBrands(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code, search.trim());
      }
    } finally {
      setDeletingBrandId(null);
    }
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
                setCurrentPage(1);
                refreshBrands(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code, search.trim());
              }
            }}
            placeholder="Search partner brands..."
            className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setCurrentPage(1);
              refreshBrands(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code, search.trim());
            }}
            title="Search Brands"
            aria-label="Search Brands"
            className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex-1 sm:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Brand</span>
          </button>
          <button
            type="button"
            disabled={brandsLoading}
            onClick={() =>
              refreshBrands(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code, search.trim())
            }
            title="Refresh Brands"
            aria-label="Refresh Brands"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${brandsLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Brand</th>
                <th className="py-3 px-4">Primary Category</th>
                <th className="py-3 px-4">Origin</th>
                <th className="py-3 px-4">Catalog SKUs</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
              {brandsLoading ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                    Loading brands...
                  </td>
                </tr>
              ) : paginatedBrands.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                    No brands found.
                  </td>
                </tr>
              ) : (
                paginatedBrands.map((b) => (
                  <tr key={b.id} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Award className="w-4 h-4 text-pink-500" />
                      <span>{b.name}</span>
                      {b.featured && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold uppercase">
                          Featured
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{b.category}</td>
                    <td className="py-3 px-4 text-slate-500">{b.origin}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold">{b.productCount}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                          }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={updatingBrandId === b.id}
                          onClick={() => handleToggleBrandStatus(b)}
                          title={b.status === 'Active' ? 'Close Brand' : 'Activate Brand'}
                          aria-label={b.status === 'Active' ? 'Close Brand' : 'Activate Brand'}
                          className={`p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 disabled:opacity-50 cursor-pointer ${
                            b.status === 'Active'
                              ? 'hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                              : 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {b.status === 'Active' ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={deletingBrandId === b.id}
                          onClick={() => handleDeleteBrand(b)}
                          title="Delete Brand"
                          aria-label="Delete Brand"
                          className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer (10 rows per page) */}
        {brandsList.length > 0 && (
          <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-500">
            <div>
              Showing{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {startIndex + 1}–{Math.min(startIndex + PRODUCTS_PER_PAGE, brandsList.length)}
              </span>{' '}
              of{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {brandsList.length}
              </span>{' '}
              brands
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="w-7 h-7 rounded-lg border border-pink-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-pink-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {safePage} <span className="font-normal text-slate-400">/</span> {totalPages}
              </span>

              <button
                type="button"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="w-7 h-7 rounded-lg border border-pink-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-pink-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-pink-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Add Brand
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsAddOpen(false)}
                className="p-1 text-slate-400 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Brand Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Leica Camera"
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Primary Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700"
                >
                  {categoriesList.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Origin Country</label>
                <select
                  required
                  disabled={countriesLoading || countryOptions.length === 0}
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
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
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                <span>Feature on Homepage Brand Showcase</span>
              </label>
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
                  disabled={isSaving || countriesLoading || !origin}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : 'Save Brand'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

interface StoreSettingsShape {
  userCompanyCode?: string;
  companyCode?: string;
  company_code?: string;
  userLocationCode?: string;
  locationCode?: string;
  location_code?: string;
}

interface InventoryRowView {
  id: string;
  itemCode: string;
  title: string;
  brand: string;
  category: string;
  warehouse: string;
  price: number;
  stockCount: number;
}

export const AdminInventoryModule: React.FC = () => {
  const {
    allProducts,
    formatPrice,
    storeSettings,
    showToast,
  } = useShop();

  const settings = (storeSettings ?? {}) as StoreSettingsShape;
  const companyCode =
    settings.userCompanyCode ||
    settings.companyCode ||
    settings.company_code ||
    INSERT_CONFIG.company_code;
  const locationCode =
    settings.userLocationCode ||
    settings.locationCode ||
    settings.location_code ||
    INSERT_CONFIG.location_code;

  const [inventoryRows, setInventoryRows] = useState<InventoryRowView[]>([]);
  const [cardStats, setCardStats] = useState({
    totalValuation: 0,
    lowStockCount: 0,
    outStockCount: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [stockFilter, setStockFilter] = useState<string>('All');
  const [stockLevelOptions, setStockLevelOptions] = useState<AttributeOption[]>([]);
  const [stockLevelsLoading, setStockLevelsLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    setPage(1);
  }, [stockFilter]);

  const mapApiItemsToRows = useCallback(
    (apiItems: InventoryStockItem[]): InventoryRowView[] => {
      return apiItems.map((inv) => {
        const matchedProduct = allProducts.find(
          (p) =>
            String(p.id ?? '').trim().toLowerCase() === inv.itemCode.toLowerCase() ||
            String(p.title ?? '').trim().toLowerCase() === inv.itemName.toLowerCase()
        );

        return {
          id: matchedProduct?.id ?? inv.itemCode,
          itemCode: inv.itemCode,
          title: inv.itemName || matchedProduct?.title || inv.itemCode,
          brand: inv.brandName || matchedProduct?.brand || '—',
          category: inv.categoryName || matchedProduct?.category || '—',
          warehouse: inv.warehouse || '—',
          price: inv.mrpPrice > 0 ? inv.mrpPrice : Number(matchedProduct?.price) || 0,
          stockCount: inv.currentStock,
        };
      });
    },
    [allProducts]
  );

  const loadInventoryStock = useCallback(
    async (stockVal: string = 'All', searchText: string = '') => {
      if (!companyCode || !locationCode) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [stockResult, cardsResult] = await Promise.allSettled([
          fetchInventoryItemStockApi(
            companyCode,
            locationCode,
            stockVal === 'All' ? '' : stockVal,
            searchText.trim()
          ),
          apiRequest('/getEcommerceInventoryCards', {
            method: 'POST',
            body: JSON.stringify({
              company_code: companyCode,
              location_code: locationCode,
            }),
          }),
        ]);

        // 1. Update inventory table rows from backend response
        if (stockResult.status === 'fulfilled') {
          setInventoryRows(mapApiItemsToRows(stockResult.value));
        } else {
          console.error('Failed to load inventory stock:', stockResult.reason);
          setInventoryRows([]);
          showToast('Load Failed', 'Could not fetch inventory stock', 'error');
        }

        // 2. Update KPI cards from backend
        if (cardsResult.status === 'fulfilled') {
          const raw = cardsResult.value as unknown;
          const rows = Array.isArray(raw)
            ? raw
            : raw && typeof raw === 'object' && Array.isArray((raw as { data?: unknown[] }).data)
              ? (raw as { data: Record<string, unknown>[] }).data
              : raw && typeof raw === 'object' && Array.isArray((raw as { recordset?: unknown[] }).recordset)
                ? (raw as { recordset: Record<string, unknown>[] }).recordset
                : [];

          const first = (rows[0] ?? {}) as Record<string, unknown>;
          setCardStats({
            totalValuation: Number(first.Total_Warehouse_Valuation) || 0,
            lowStockCount: Number(first.Low_Stock_Alerts) || 0,
            outStockCount: Number(first.Out_of_Stock_SKUs) || 0,
          });
        } else {
          console.error('Failed to load inventory cards:', cardsResult.reason);
          setCardStats({ totalValuation: 0, lowStockCount: 0, outStockCount: 0 });
        }
      } finally {
        setLoading(false);
      }
    },
    [companyCode, locationCode, mapApiItemsToRows, showToast]
  );

  useEffect(() => {
    loadInventoryStock(stockFilter, search);
  }, [stockFilter, loadInventoryStock]);

  useEffect(() => {
    if (!companyCode) return;
    let active = true;
    setStockLevelsLoading(true);

    fetchStockLevelMaster(companyCode)
      .then((list) => {
        if (active) setStockLevelOptions(list);
      })
      .catch((err) => {
        console.error('Failed to load stock level master:', err);
      })
      .finally(() => {
        if (active) setStockLevelsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [companyCode]);

  const visible = inventoryRows;

  const totalPages = Math.max(1, Math.ceil(visible.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = visible.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Warehouse Valuation</span>
            <Boxes className="w-4 h-4 text-pink-600" />
          </div>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {formatPrice(cardStats.totalValuation)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Low Stock Alerts (&lt; 10 units)</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl font-black text-amber-600 mt-1 tabular-nums">
            {cardStats.lowStockCount} SKUs
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Out of Stock SKUs</span>
            <CheckCircle2 className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-black text-rose-600 mt-1 tabular-nums">
            {cardStats.outStockCount} SKUs
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <select
          disabled={stockLevelsLoading && stockLevelOptions.length === 0}
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="w-full lg:w-auto px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-medium cursor-pointer disabled:opacity-60"
        >
          <option value="All">All Stock Levels</option>
          {stockLevelOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2 w-full lg:w-auto">
          <div className="flex-1 lg:w-64 flex items-stretch rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setPage(1);
                  loadInventoryStock(stockFilter, search);
                }
              }}
              placeholder="Filter SKU, item, or brand..."
              className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setPage(1);
                loadInventoryStock(stockFilter, search);
              }}
              title="Search Inventory"
              aria-label="Search Inventory"
              className="shrink-0 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => loadInventoryStock(stockFilter, search)}
            disabled={loading}
            title="Refresh Inventory"
            aria-label="Refresh Inventory"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Warehouse</th>
                <th className="py-3 px-4 text-right">Unit Value</th>
                <th className="py-3 px-4 text-right">Current Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Loading inventory stock...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    All SKUs in this view are adequately stocked.
                  </td>
                </tr>
              ) : (
                paginated.map((p) => (
                  <tr key={p.itemCode} className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      <div className="line-clamp-1 max-w-xs">{p.title}</div>
                      <span className="text-[11px] text-slate-500 font-normal">
                        {p.brand} · <span className="font-mono">{p.itemCode}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{p.category}</td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {p.warehouse}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">
                      {formatPrice(p.price)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-slate-900 dark:text-white">
                      {p.stockCount}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {visible.length === 0 ? 0 : (safePage - 1) * PRODUCTS_PER_PAGE + 1}–
            {Math.min(safePage * PRODUCTS_PER_PAGE, visible.length)} of {visible.length} SKUs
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
    </div>
  );
};
