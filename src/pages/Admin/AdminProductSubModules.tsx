//AdminProductSubModules.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useShop } from '../../context/ShopContext';
import { ProductImage } from '../../components/Common/ProductImage';
import { INSERT_CONFIG } from '../../config/insertConfig';
import { ProductGalleryRow } from '../../services/productGalleryService';
import { Plus, Edit, Trash2, X, Upload, Search } from 'lucide-react';
import {
  ProductSpecRow,
  ItemCodeOption,
  fetchItemCodes,
  fetchProductSpecifications,
  insertProductSpecification,
  updateProductSpecification,
  deleteProductSpecification,
} from '../../services/productSpecService';

/* ============================================================================
   1. PRODUCT GALLERY TAB (Direct Upload + Sort Order CRUD)
============================================================================ */
export const AdminProductGalleryTab: React.FC = () => {
  const {
    allProducts,
    adminAddProductGallery,
    adminUpdateProductGallery,
    adminDeleteProductGallery,
    adminSearchProductGallery,
    authUser,
  } = useShop();

  const [sortOrder, setSortOrder] = useState<number>(1);
  const [galleryId, setGalleryId] = useState<number | null>(null);
  const [galleryRows, setGalleryRows] = useState<ProductGalleryRow[]>([]);
  const [isLoadingGallery, setIsLoadingGallery] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const [productFilter, setProductFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState(allProducts[0]?.id || '');
  const [imageData, setImageData] = useState('');
  const [editIndex, setEditIndex] = useState<number | null>(null);

  const fetchGallery = useCallback(
    async (selectedProdId: string) => {
      setIsLoadingGallery(true);
      try {
        const res = await adminSearchProductGallery(
          {
            product_id: selectedProdId === 'All' ? '' : String(selectedProdId),
            company_code: INSERT_CONFIG.company_code,
            location_code: INSERT_CONFIG.location_code,
          },
          { silent: true }
        );
        if (res.success) {
          setGalleryRows(res.rows);
        }
      } finally {
        setIsLoadingGallery(false);
      }
    },
    [adminSearchProductGallery]
  );

  useEffect(() => {
    fetchGallery(productFilter);
  }, [productFilter, fetchGallery]);

  const productTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    allProducts.forEach((p) => map.set(String(p.id), p.title));
    return map;
  }, [allProducts]);

  const tableRows = useMemo(() => {
    const sorted = [...galleryRows].sort(
      (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
    );

    return sorted
      .filter(
        (r) => productFilter === 'All' || String(r.product_id) === String(productFilter)
      )
      .map((r, idx) => {
        const prodIdStr = String(r.product_id);
        const computedSort = Number(r.sort_order) || idx + 1;
        const rowKey = `${prodIdStr}-${r.gallery_id}-${idx}`;
        return {
          rowKey,
          galleryId: r.gallery_id,
          productId: prodIdStr,
          productTitle: productTitleMap.get(prodIdStr) || prodIdStr,
          imageUrl: r.image_url,
          sortOrder: computedSort,
          index: idx,
          raw: r,
        };
      });
  }, [galleryRows, productFilter, productTitleMap]);

  const totalImagesCount = useMemo(() => {
    if (productFilter === 'All') return galleryRows.length;
    return galleryRows.filter((r) => String(r.product_id) === String(productFilter)).length;
  }, [galleryRows, productFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') setImageData(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const openAdd = () => {
    const targetProdId =
      productFilter !== 'All' ? productFilter : allProducts[0]?.id || '';
    const existingCount = galleryRows.filter(
      (r) => String(r.product_id) === String(targetProdId)
    ).length;

    setSelectedProductId(String(targetProdId));
    setImageData('');
    setGalleryId(null);
    setSortOrder(existingCount + 1);
    setEditIndex(null);
    setIsModalOpen(true);
  };

  const openEdit = (row: (typeof tableRows)[number]) => {
    setSelectedProductId(row.productId);
    setImageData(row.imageUrl);
    setGalleryId(row.galleryId);
    setSortOrder(row.sortOrder);
    setEditIndex(row.index);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageData || isSaving) return;

    const prod = allProducts.find((p) => String(p.id) === String(selectedProductId));
    if (!prod) return;

    setIsSaving(true);
    try {
      if (editIndex !== null && galleryId !== null) {
        const res = await adminUpdateProductGallery({
          gallery_id: galleryId,
          product_id: String(selectedProductId),
          index: editIndex,
          image_url: imageData,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          modified_by: authUser?.id || '',
        });

        if (res.success) {
          setIsModalOpen(false);
          setImageData('');
          setGalleryId(null);
          setEditIndex(null);
          await fetchGallery(productFilter);
        }
        return;
      }

      const existingCount = galleryRows.filter(
        (r) => String(r.product_id) === String(selectedProductId)
      ).length;

      const res = await adminAddProductGallery({
        product_id: String(selectedProductId),
        image_url: imageData,
        sort_order: Number(sortOrder) || existingCount + 1,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
        created_by: authUser?.id || '',
      });

      if (res.success) {
        setIsModalOpen(false);
        setImageData('');
        setGalleryId(null);
        setEditIndex(null);
        await fetchGallery(productFilter);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (row: (typeof tableRows)[number]) => {
    if (deletingKey === row.rowKey) return;

    setDeletingKey(row.rowKey);
    try {
      const res = await adminDeleteProductGallery({
        gallery_id: row.galleryId,
        product_id: row.productId,
        index: row.index,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (res.success) {
        await fetchGallery(productFilter);
      }
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          disabled={isLoadingGallery || isSaving}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium max-w-sm disabled:opacity-60"
        >
          <option value="All">All Products ({totalImagesCount} images)</option>
          {allProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={openAdd}
          disabled={isSaving}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Gallery Image</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Preview</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Sort Order</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {isLoadingGallery ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    Loading gallery images...
                  </td>
                </tr>
              ) : tableRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    No gallery images found.
                  </td>
                </tr>
              ) : (
                tableRows.map((row) => (
                  <tr
                    key={row.rowKey}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-3 px-4">
                      <div className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                        <ProductImage
                          src={row.imageUrl}
                          alt={row.productTitle}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      <div>{row.productTitle}</div>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {row.productId}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold">#{row.sortOrder}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={deletingKey === row.rowKey || isSaving}
                          onClick={() => openEdit(row)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 text-indigo-600 disabled:opacity-50 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingKey === row.rowKey || isSaving}
                          onClick={() => handleDelete(row)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 text-rose-600 disabled:opacity-50 cursor-pointer"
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
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editIndex !== null ? 'Edit Gallery Image' : 'Add Gallery Image'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Product</label>
                <select
                  disabled={editIndex !== null || isSaving}
                  value={selectedProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedProductId(nextId);
                    if (editIndex === null) {
                      const existingCount = galleryRows.filter(
                        (r) => String(r.product_id) === String(nextId)
                      ).length;
                      setSortOrder(existingCount + 1);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                >
                  {allProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {editIndex === null && (
                <div>
                  <label className="font-semibold block mb-1">Sort Order</label>
                  <input
                    type="number"
                    min={1}
                    disabled={isSaving}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              )}

              <div>
                <label className="font-semibold block mb-1">Gallery Image</label>
                {imageData ? (
                  <div className="relative w-full h-44 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={imageData} alt="Preview" className="w-full h-full object-cover block" />
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setImageData('')}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-36 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-indigo-500 cursor-pointer">
                    <Upload className="w-5 h-5 text-slate-400 mb-1" />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Click to upload image
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isSaving}
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!imageData || isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : 'Save Image'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   2. PRODUCT HIGHLIGHTS TAB
============================================================================ */
export const AdminProductHighlightsTab: React.FC = () => {
  const { allProducts, adminUpdateProduct } = useShop();
  const [productFilter, setProductFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState(allProducts[0]?.id || '');
  const [highlightText, setHighlightText] = useState('');
  const [editIndex, setEditIndex] = useState<number | null>(null);

  const rows = allProducts.flatMap((p) =>
    (p.highlights || []).map((text, idx) => ({
      productId: p.id,
      productTitle: p.title,
      text,
      index: idx,
    }))
  );

  const filtered = rows.filter((r) => {
    if (productFilter !== 'All' && r.productId !== productFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return r.text.toLowerCase().includes(q) || r.productTitle.toLowerCase().includes(q);
    }
    return true;
  });

  const openAdd = () => {
    setSelectedProductId(productFilter !== 'All' ? productFilter : allProducts[0]?.id || '');
    setHighlightText('');
    setEditIndex(null);
    setIsModalOpen(true);
  };

  const openEdit = (productId: string, index: number, text: string) => {
    setSelectedProductId(productId);
    setHighlightText(text);
    setEditIndex(index);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!highlightText.trim()) return;
    const prod = allProducts.find((p) => p.id === selectedProductId);
    if (!prod) return;

    const next = [...(prod.highlights || [])];
    if (editIndex !== null) {
      next[editIndex] = highlightText.trim();
    } else {
      next.push(highlightText.trim());
    }
    adminUpdateProduct({ ...prod, highlights: next });
    setIsModalOpen(false);
  };

  const handleDelete = (productId: string, index: number) => {
    const prod = allProducts.find((p) => p.id === productId);
    if (!prod) return;
    adminUpdateProduct({
      ...prod,
      highlights: (prod.highlights || []).filter((_, i) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search highlights..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
          </div>
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium max-w-xs"
          >
            <option value="All">All Products ({rows.length})</option>
            {allProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={openAdd}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Highlight</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Highlight Point</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-slate-500">
                    No highlights found.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={`${row.productId}-${row.index}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white max-w-xs truncate">
                      {row.productTitle}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{row.text}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(row.productId, row.index, row.text)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(row.productId, row.index)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 text-rose-600 cursor-pointer"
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
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editIndex !== null ? 'Edit Highlight' : 'Add Product Highlight'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Product</label>
                <select
                  disabled={editIndex !== null}
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                >
                  {allProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Highlight Text</label>
                <input
                  type="text"
                  required
                  value={highlightText}
                  onChange={(e) => setHighlightText(e.target.value)}
                  placeholder="e.g. Aerospace-grade titanium chassis"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer"
                >
                  Save Highlight
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
3. PRODUCT SPECIFICATIONS TAB
============================================================================ */
export const AdminProductSpecsTab: React.FC = () => {
  const { authUser, showToast } = useShop();

  const [itemOptions, setItemOptions] = useState<ItemCodeOption[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);

  const [specRows, setSpecRows] = useState<ProductSpecRow[]>([]);
  const [isLoadingSpecs, setIsLoadingSpecs] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [productFilter, setProductFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState('');
  const [specId, setSpecId] = useState<number | null>(null);
  const [specKey, setSpecKey] = useState('');
  const [specValue, setSpecValue] = useState('');
  const [sortOrder, setSortOrder] = useState<number>(1);

  // 1. Load Item_code & Item_name from /getItemCode
  useEffect(() => {
    let active = true;
    const loadItems = async () => {
      setIsLoadingItems(true);
      try {
        const items = await fetchItemCodes(INSERT_CONFIG.company_code);
        if (!active) return;
        setItemOptions(items);
        if (items.length > 0) {
          setSelectedProductId((prev) => prev || items[0].item_code);
        }
      } catch (err: any) {
        if (active) {
          showToast?.(err.message || 'Failed to load products', 'error');
        }
      } finally {
        if (active) setIsLoadingItems(false);
      }
    };

    loadItems();
    return () => {
      active = false;
    };
  }, [showToast]);

  // 2. Load specifications
  const loadSpecifications = useCallback(
    async (selectedProdId: string, searchText = '') => {
      setIsLoadingSpecs(true);
      try {
        const res = await fetchProductSpecifications({
          product_id: selectedProdId === 'All' ? '' : String(selectedProdId),
          spec_key: searchText.trim(),
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
        });
        if (res.success) {
          setSpecRows(res.rows || []);
        }
      } catch (err: any) {
        showToast?.(err.message || 'Failed to load specifications', 'error');
      } finally {
        setIsLoadingSpecs(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSpecifications(productFilter, search);
    }, 250);
    return () => clearTimeout(timer);
  }, [productFilter, search, loadSpecifications]);

  // Map Item_code -> "Item_code - Item_name" for table display
  const itemLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    itemOptions.forEach((item) => map.set(item.item_code, item.label));
    return map;
  }, [itemOptions]);

  const filtered = useMemo(() => {
    return [...specRows]
      .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
      .map((r, idx) => {
        const prodIdStr = String(r.product_id).trim();
        return {
          specId: Number(r.spec_id),
          productId: prodIdStr,
          productTitle: itemLabelMap.get(prodIdStr) || prodIdStr,
          key: r.spec_key,
          value: r.spec_value,
          sortOrder: Number(r.sort_order) || idx + 1,
        };
      });
  }, [specRows, itemLabelMap]);

  const openAdd = () => {
    const targetProdId =
      productFilter !== 'All' ? productFilter : itemOptions[0]?.item_code || '';
    const existingCount = specRows.filter(
      (r) => String(r.product_id).trim() === String(targetProdId)
    ).length;

    setSelectedProductId(String(targetProdId));
    setSpecId(null);
    setSpecKey('');
    setSpecValue('');
    setSortOrder(existingCount + 1);
    setIsModalOpen(true);
  };

  const openEdit = (row: (typeof filtered)[number]) => {
    setSelectedProductId(row.productId);
    setSpecId(row.specId);
    setSpecKey(row.key);
    setSpecValue(row.value);
    setSortOrder(row.sortOrder);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !specKey.trim() || !specValue.trim() || isSaving) return;

    setIsSaving(true);
    try {
      if (specId !== null) {
        const res = await updateProductSpecification({
          spec_id: specId,
          product_id: String(selectedProductId), // Saves Item_code
          spec_key: specKey.trim(),
          spec_value: specValue.trim(),
          sort_order: Number(sortOrder) || 1,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          modified_by: String(authUser?.id || 'ADMIN'),
        });

        if (res.success) {
          showToast?.(res.message || 'Specification updated', 'success');
          setIsModalOpen(false);
          setSpecId(null);
          await loadSpecifications(productFilter, search);
        }
      } else {
        const res = await insertProductSpecification({
          product_id: String(selectedProductId), // Saves Item_code
          spec_key: specKey.trim(),
          spec_value: specValue.trim(),
          sort_order: Number(sortOrder) || 1,
          company_code: INSERT_CONFIG.company_code,
          location_code: INSERT_CONFIG.location_code,
          created_by: String(authUser?.id || 'ADMIN'),
        });

        if (res.success) {
          showToast?.(res.message || 'Specification saved', 'success');
          setIsModalOpen(false);
          await loadSpecifications(productFilter, search);
        }
      }
    } catch (err: any) {
      showToast?.(err.message || 'Failed to save specification', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (row: (typeof filtered)[number]) => {
    if (deletingId === row.specId) return;

    setDeletingId(row.specId);
    try {
      const res = await deleteProductSpecification({
        spec_id: row.specId,
        product_id: row.productId,
        company_code: INSERT_CONFIG.company_code,
        location_code: INSERT_CONFIG.location_code,
      });

      if (res.success) {
        showToast?.(res.message || 'Specification deleted', 'success');
        await loadSpecifications(productFilter);
      }
    } catch (err: any) {
      showToast?.(err.message || 'Failed to delete specification', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search specs..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
          </div>
          {/* Top Filter Dropdown */}
          <select
            value={productFilter}
            disabled={isLoadingSpecs || isLoadingItems || isSaving}
            onChange={(e) => setProductFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium max-w-xs disabled:opacity-60"
          >
            <option value="All">All Products ({specRows.length})</option>
            {itemOptions.map((item) => (
              <option key={item.item_code} value={item.item_code}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openAdd}
          disabled={isSaving}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Specification</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Specification Name</th>
                <th className="py-3 px-4">Value</th>
                <th className="py-3 px-4">Sort Order</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {isLoadingSpecs ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Loading specifications...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No specifications found.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr
                    key={row.specId}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white max-w-xs truncate">
                      {row.productTitle}
                    </td>
                    <td className="py-3 px-4 font-semibold text-indigo-600 dark:text-indigo-400">
                      {row.key}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{row.value}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold">#{row.sortOrder}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === row.specId || isSaving}
                          onClick={() => openEdit(row)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 text-indigo-600 disabled:opacity-50 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === row.specId || isSaving}
                          onClick={() => handleDelete(row)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 text-rose-600 disabled:opacity-50 cursor-pointer"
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
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {specId !== null ? 'Edit Specification' : 'Add Specification'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
             {/* Modal Product Dropdown */}
              <div>
                <label className="font-semibold block mb-1">Product</label>
                <select
                  required
                  disabled={specId !== null || isLoadingItems || isSaving}
                  value={selectedProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedProductId(nextId);
                    if (specId === null) {
                      const existingCount = specRows.filter(
                        (r) => String(r.product_id).trim() === String(nextId)
                      ).length;
                      setSortOrder(existingCount + 1);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                >
                  {isLoadingItems ? (
                    <option value="">Loading items...</option>
                  ) : itemOptions.length === 0 ? (
                    <option value="">No items found</option>
                  ) : (
                    itemOptions.map((item) => (
                      <option key={item.item_code} value={item.item_code}>
                        {item.label}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Specification Key</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={specKey}
                  onChange={(e) => setSpecKey(e.target.value)}
                  placeholder="e.g. Processor, Warranty, Material"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Specification Value</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={specValue}
                  onChange={(e) => setSpecValue(e.target.value)}
                  placeholder="e.g. Apple A18 Pro, 2 Years"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Sort Order</label>
                <input
                  type="number"
                  min={1}
                  required
                  disabled={isSaving}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : 'Save Specification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   4. PRODUCT COLORS TAB
============================================================================ */
export const AdminProductColorsTab: React.FC = () => {
  const { allProducts, adminUpdateProduct } = useShop();
  const [productFilter, setProductFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState(allProducts[0]?.id || '');
  const [colorName, setColorName] = useState('');
  const [colorHex, setColorHex] = useState('#1e293b');
  const [editIndex, setEditIndex] = useState<number | null>(null);

  const rows = allProducts.flatMap((p) =>
    (p.colors || []).map((c, idx) => ({
      productId: p.id,
      productTitle: p.title,
      name: c.name,
      hex: c.hex,
      index: idx,
    }))
  );

  const filtered = rows.filter(
    (r) => productFilter === 'All' || r.productId === productFilter
  );

  const openAdd = () => {
    setSelectedProductId(productFilter !== 'All' ? productFilter : allProducts[0]?.id || '');
    setColorName('');
    setColorHex('#1e293b');
    setEditIndex(null);
    setIsModalOpen(true);
  };

  const openEdit = (productId: string, index: number, name: string, hex: string) => {
    setSelectedProductId(productId);
    setColorName(name);
    setColorHex(hex);
    setEditIndex(index);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!colorName.trim()) return;
    const prod = allProducts.find((p) => p.id === selectedProductId);
    if (!prod) return;

    const next = [...(prod.colors || [])];
    const entry = { name: colorName.trim(), hex: colorHex };
    if (editIndex !== null) {
      next[editIndex] = entry;
    } else {
      next.push(entry);
    }
    adminUpdateProduct({ ...prod, colors: next });
    setIsModalOpen(false);
  };

  const handleDelete = (productId: string, index: number) => {
    const prod = allProducts.find((p) => p.id === productId);
    if (!prod) return;
    adminUpdateProduct({
      ...prod,
      colors: (prod.colors || []).filter((_, i) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium max-w-sm"
        >
          <option value="All">All Products ({rows.length} colors)</option>
          {allProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>

        <button
          onClick={openAdd}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Color Variant</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Color Swatch</th>
                <th className="py-3 px-4">Hex Code</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    No color variants found.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={`${row.productId}-${row.index}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white max-w-xs truncate">
                      {row.productTitle}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 shrink-0"
                          style={{ backgroundColor: row.hex }}
                        />
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {row.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500 uppercase">{row.hex}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(row.productId, row.index, row.name, row.hex)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(row.productId, row.index)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 text-rose-600 cursor-pointer"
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
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editIndex !== null ? 'Edit Color Variant' : 'Add Color Variant'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Product</label>
                <select
                  disabled={editIndex !== null}
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                >
                  {allProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Color Name</label>
                <input
                  type="text"
                  required
                  value={colorName}
                  onChange={(e) => setColorName(e.target.value)}
                  placeholder="e.g. Desert Titanium, Midnight Black"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Color Hex</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                  <input
                    type="text"
                    required
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer"
                >
                  Save Color
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   5. PRODUCT MEASUREMENTS TAB (Sizes / Storage / Dimensions)
============================================================================ */
export const AdminProductMeasurementsTab: React.FC = () => {
  const { allProducts, adminUpdateProduct } = useShop();
  const [productFilter, setProductFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState(allProducts[0]?.id || '');
  const [measureType, setMeasureType] = useState<'sizes' | 'storage'>('sizes');
  const [measureValue, setMeasureValue] = useState('');
  const [editIndex, setEditIndex] = useState<number | null>(null);

  const rows = allProducts.flatMap((p) => [
    ...(p.sizes || []).map((val, idx) => ({
      productId: p.id,
      productTitle: p.title,
      type: 'sizes' as const,
      label: 'Size / Dimension',
      value: val,
      index: idx,
    })),
    ...(p.storage || []).map((val, idx) => ({
      productId: p.id,
      productTitle: p.title,
      type: 'storage' as const,
      label: 'Storage / Capacity',
      value: val,
      index: idx,
    })),
  ]);

  const filtered = rows.filter(
    (r) => productFilter === 'All' || r.productId === productFilter
  );

  const openAdd = () => {
    setSelectedProductId(productFilter !== 'All' ? productFilter : allProducts[0]?.id || '');
    setMeasureType('sizes');
    setMeasureValue('');
    setEditIndex(null);
    setIsModalOpen(true);
  };

  const openEdit = (
    productId: string,
    type: 'sizes' | 'storage',
    index: number,
    value: string
  ) => {
    setSelectedProductId(productId);
    setMeasureType(type);
    setMeasureValue(value);
    setEditIndex(index);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!measureValue.trim()) return;
    const prod = allProducts.find((p) => p.id === selectedProductId);
    if (!prod) return;

    const currentArr = [...(prod[measureType] || [])];
    if (editIndex !== null) {
      currentArr[editIndex] = measureValue.trim();
    } else {
      currentArr.push(measureValue.trim());
    }
    adminUpdateProduct({ ...prod, [measureType]: currentArr });
    setIsModalOpen(false);
  };

  const handleDelete = (productId: string, type: 'sizes' | 'storage', index: number) => {
    const prod = allProducts.find((p) => p.id === productId);
    if (!prod) return;
    adminUpdateProduct({
      ...prod,
      [type]: (prod[type] || []).filter((_, i) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium max-w-sm"
        >
          <option value="All">All Products ({rows.length} measurements)</option>
          {allProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>

        <button
          onClick={openAdd}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Measurement</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Measurement Type</th>
                <th className="py-3 px-4">Value</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    No measurements found.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={`${row.productId}-${row.type}-${row.index}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white max-w-xs truncate">
                      {row.productTitle}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                        {row.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      {row.value}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(row.productId, row.type, row.index, row.value)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(row.productId, row.type, row.index)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 text-rose-600 cursor-pointer"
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
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editIndex !== null ? 'Edit Measurement' : 'Add Product Measurement'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Product</label>
                <select
                  disabled={editIndex !== null}
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                >
                  {allProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Measurement Type</label>
                <select
                  disabled={editIndex !== null}
                  value={measureType}
                  onChange={(e) => setMeasureType(e.target.value as 'sizes' | 'storage')}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                >
                  <option value="sizes">Size / Dimension (e.g. S, M, L, 42mm)</option>
                  <option value="storage">Storage / Capacity (e.g. 256GB, 1TB)</option>
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Value</label>
                <input
                  type="text"
                  required
                  value={measureValue}
                  onChange={(e) => setMeasureValue(e.target.value)}
                  placeholder="e.g. XL, 512GB, 120cm x 60cm"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer"
                >
                  Save Measurement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};