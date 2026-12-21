// services/productService.ts
import { Product } from "../types";
import { apiRequest, ApiError } from "./apiClient";
import { resolveImageLocation } from "./imageLocationService";
import { fetchWishlistItemsApi } from "./wishlistService";

export function normalizeGalleryImage(rawImage: unknown): string {
  return resolveImageLocation(rawImage, "products");
}

export interface ProductInsertPayload {
  company_code: string;
  location_code: string;
  Item_code?: string;
  item_category: string;
  Item_name: string;
  Item_wigh: number;
  Item_BaseUOM: string;
  Item_SecondaryUOM: string;
  Item_short_name: string;
  Item_Last_salesRate_ExTax: number;
  Item_Last_salesRate_IncludingTax: number;
  Item_std_purch_price: number;
  Item_std_sales_price: number;
  Item_purch_tax_type: string;
  Item_sales_tax_type: string;
  hsn: string;
  Item_Register_Brand: string;
  Item_Our_Brand: string;
  status: string;
  item_images: string;
  Item_other_purch_taxtype: string;
  Item_other_sales_taxtype: string;
  MRP_Price: number;
  discount_Percentage: number;
  item_group_code: string;
  brand_id?: number | string;
  subcategory_id?: number | string;
  in_stock: boolean | number;
  stock_count: number;
  is_best_seller: boolean | number;
  is_new_arrival: boolean | number;
  is_limited_offer: boolean | number;
  free_delivery: boolean | number;
  delivery_estimate: string;
  product_description: string;
  tag_name: string;
  created_by: string;
}

export interface ProductInsertApiResponse {
  success: boolean;
  message?: string;
  item_images?: string;
  data?: {
    id?: string;
    Item_code?: string;
    Item_name?: string;
  } | null;
}

export interface ProductSearchRow {
  Item_code?: string;
  item_category?: string;
  Item_Category_Name?: string;
  Item_name?: string;
  Item_wigh?: number;
  Item_BaseUOM?: string;
  Item_SecondaryUOM?: string;
  Item_short_name?: string;
  Item_Last_salesRate_ExTax?: number;
  Item_Last_salesRate_IncludingTax?: number;
  Item_std_purch_price?: number;
  Item_std_sales_price?: number;
  Item_purch_tax_type?: string;
  Item_sales_tax_type?: string;
  hsn?: string;
  Item_Register_Brand?: string;
  Item_Our_Brand?: string;
  status?: string;
  item_images?: { type?: string; data?: number[] } | string | null;
  Item_other_purch_taxtype?: string;
  Item_other_sales_taxtype?: string;
  MRP_Price?: number;
  MRP_price?: number;
  discount_Percentage?: number;
  discounted_price?: number;
  item_group_code?: string;
  brand_id?: number | string;
  brand_name?: string;
  subcategory_id?: number | string;
  subcategory_name?: string;
  in_stock?: boolean | number;
  stock_count?: number;
  closing_qty?: number;
  stock_qty?: number;
  is_best_seller?: boolean | number;
  is_new_arrival?: boolean | number;
  is_limited_offer?: boolean | number;
  free_delivery?: boolean | number;
  delivery_estimate?: string;
  product_description?: string;
  tag_name?: string;
  rating?: number | string;
  avg_rating?: number | string;
  reviews_count?: number | string;
  reviewsCount?: number | string;
}

type SearchProductsApiResponse =
  | ProductSearchRow[]
  | {
      success?: boolean;
      message?: string;
      data?: ProductSearchRow[];
      recordset?: ProductSearchRow[];
    };

function bufferToImageSrc(
  img: { type?: string; data?: number[] } | string | null | undefined
): string {
  if (!img) return "";

  const normalizeString = (raw: string): string => {
    const trimmed = raw.replace(/\0/g, "").trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("data:") || trimmed.startsWith("http")) return trimmed;
    if (
      /^[a-zA-Z]:[\\/]/.test(trimmed) ||
      trimmed.startsWith("/") ||
      trimmed.includes("\\") ||
      trimmed.includes("/")
    ) {
      return normalizeGalleryImage(trimmed);
    }
    return `data:image/jpeg;base64,${trimmed}`;
  };

  if (typeof img === "string") {
    return normalizeString(img);
  }

  if (Array.isArray(img.data) && img.data.length > 0) {
    const bytes = new Uint8Array(img.data);

    const isPng =
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    const isGif = bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46;
    const isWebp =
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;

    if (isPng || isJpeg || isGif || isWebp) {
      let binary = "";
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const mime = isPng
        ? "image/png"
        : isGif
          ? "image/gif"
          : isWebp
            ? "image/webp"
            : "image/jpeg";
      return `data:${mime};base64,${window.btoa(binary)}`;
    }

    const isUtf16Le = bytes.length >= 2 && bytes[1] === 0;
    const decoded = new TextDecoder(isUtf16Le ? "utf-16le" : "utf-8").decode(bytes);
    return normalizeString(decoded);
  }

  return "";
}

export function mapProductRow(row: ProductSearchRow, index = 0): Product {
  const id = String(row.Item_code || `ITEM-${index + 1}`).trim();
  const price = Number(row.discounted_price ?? row.Item_std_sales_price) || 0;
  const mrp = Number(row.MRP_Price ?? row.MRP_price) || price;
  const discount = Number(row.discount_Percentage) || 0;
  const rawStock = row.closing_qty ?? row.stock_qty ?? row.stock_count;
  const stockCount = Number(rawStock) || 0;
  const inStock =
    rawStock !== undefined && rawStock !== null
      ? stockCount > 0
      : Boolean(row.in_stock);
  const image = bufferToImageSrc(row.item_images);
  const tagStr = String(row.tag_name || "").trim();

  return {
    id,
    title: String(row.Item_name || id).trim(),
    brand: String(row.brand_name || row.brand_id || row.Item_Our_Brand || "").trim(),
    category: String(row.item_category ?? "").trim(),
    categoryName: String(row.Item_Category_Name ?? "").trim(),
    subcategory: String(row.subcategory_name ?? "").trim(),
    price,
    originalPrice: mrp,
    discount,
    rating: Number(row.rating ?? row.avg_rating ?? 0) || 0,
    reviewsCount: Number(row.reviews_count ?? row.reviewsCount ?? 0) || 0,
    inStock,
    stockCount,
    isBestSeller: Boolean(row.is_best_seller),
    isNewArrival: Boolean(row.is_new_arrival),
    isLimitedOffer: Boolean(row.is_limited_offer),
    freeDelivery: Boolean(row.free_delivery),
    deliveryEstimate: String(row.delivery_estimate || "").trim(),
    image,
    gallery: image ? [image] : [],
    description: String(row.product_description || "").trim(),
    highlights: [],
    specs: {},
    tags: tagStr ? tagStr.split(",").map((t) => t.trim()).filter(Boolean) : [],
    itemWeight: Number(row.Item_wigh) || 0,
    baseUom: String(row.Item_BaseUOM || "").trim(),
    secondaryUom: String(row.Item_SecondaryUOM || "").trim(),
    shortName: String(row.Item_short_name || "").trim(),
    salesRateExTax: Number(row.Item_Last_salesRate_ExTax) || 0,
    salesRateIncTax: Number(row.Item_Last_salesRate_IncludingTax) || 0,
    purchasePrice: Number(row.Item_std_purch_price) || 0,
    localPurchaseTaxType: String(row.Item_purch_tax_type || "").trim(),
    otherPurchaseTaxType: String(row.Item_other_purch_taxtype || "").trim(),
    localSalesTaxType: String(row.Item_sales_tax_type || "").trim(),
    otherSalesTaxType: String(row.Item_other_sales_taxtype || "").trim(),
    hsnCode: String(row.hsn || "").trim(),
    registerBrand: String(row.Item_Register_Brand || "").trim(),
    ourBrand: String(row.Item_Our_Brand || "").trim(),
    status: String(row.status || "Active").trim(),
    itemGroupCode: String(row.item_group_code || "").trim(),
    tagName: tagStr,
  };
}

const trimStr = (val: unknown): string => String(val ?? "").trim();

export async function insertProductApi(
  payload: Partial<ProductInsertPayload>
): Promise<{ success: boolean; message: string; productId?: string; imageUrl?: string }> {
  const toBit = (val: boolean | number | undefined): number =>
    typeof val === "boolean" ? (val ? 1 : 0) : Number(val) ? 1 : 0;

  const body = {
    company_code: trimStr(payload.company_code),
    location_code: trimStr(payload.location_code),
    Item_code: trimStr(payload.Item_code),
    item_category: trimStr(payload.item_category),
    Item_name: trimStr(payload.Item_name),
    Item_wigh: Number(payload.Item_wigh) || 0,
    Item_BaseUOM: trimStr(payload.Item_BaseUOM),
    Item_SecondaryUOM: trimStr(payload.Item_SecondaryUOM),
    Item_short_name: trimStr(payload.Item_short_name),
    Item_Last_salesRate_ExTax: Number(payload.Item_Last_salesRate_ExTax) || 0,
    Item_Last_salesRate_IncludingTax: Number(payload.Item_Last_salesRate_IncludingTax) || 0,
    Item_std_purch_price: Number(payload.Item_std_purch_price) || 0,
    Item_std_sales_price: Number(payload.Item_std_sales_price) || 0,
    Item_purch_tax_type: trimStr(payload.Item_purch_tax_type),
    Item_sales_tax_type: trimStr(payload.Item_sales_tax_type),
    hsn: trimStr(payload.hsn),
    Item_Register_Brand: trimStr(payload.Item_Register_Brand),
    Item_Our_Brand: trimStr(payload.Item_Our_Brand),
    status: trimStr(payload.status) || "Active",
    item_images: trimStr(payload.item_images),
    Item_other_purch_taxtype: trimStr(payload.Item_other_purch_taxtype),
    Item_other_sales_taxtype: trimStr(payload.Item_other_sales_taxtype),
    MRP_Price: Number(payload.MRP_Price) || 0,
    discount_Percentage: Number(payload.discount_Percentage) || 0,
    item_group_code: trimStr(payload.item_group_code),
    brand_id: Number(payload.brand_id) || 0,
    subcategory_id: Number(payload.subcategory_id) || 0,
    in_stock: toBit(payload.in_stock),
    stock_count: Number(payload.stock_count) || 0,
    is_best_seller: toBit(payload.is_best_seller),
    is_new_arrival: toBit(payload.is_new_arrival),
    is_limited_offer: toBit(payload.is_limited_offer),
    free_delivery: toBit(payload.free_delivery),
    delivery_estimate: trimStr(payload.delivery_estimate),
    product_description: trimStr(payload.product_description),
    tag_name: trimStr(payload.tag_name),
    created_by: trimStr(payload.created_by) || "admin",
  };

  try {
    const res = await apiRequest<ProductInsertApiResponse>("/productInsert", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert product",
      };
    }

    return {
      success: true,
      message: res?.message || "product inserted successfully",
      productId: trimStr(res?.data?.Item_code ?? res?.data?.id) || undefined,
      imageUrl: normalizeGalleryImage(res?.item_images || body.item_images),
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message || "Failed to insert product",
    };
  }
}

export async function searchProductsAdmin(params: {
  searchText: string;
  category?: string;
  stockLevel?: string;
  company_code: string;
  location_code: string;
}): Promise<Product[]> {
  try {
    const res = await apiRequest<SearchProductsApiResponse>("/productSearch", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        Item_name: String(params.searchText ?? "").trim(),
        item_category: String(params.category ?? "").trim(),
        stock_level: params.stockLevel?.trim() || '',
        company_code: String(params.company_code ?? "").trim(),
        location_code: String(params.location_code ?? "").trim(),
      }),
    });

    const rows: ProductSearchRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    const mapped: Product[] = [];
    rows.filter(Boolean).forEach((row, idx) => {
      try {
        mapped.push(mapProductRow(row, idx));
      } catch (rowErr) {
        console.warn(`Skipping malformed product row at index ${idx}:`, rowErr);
      }
    });

    return mapped;
  } catch (err) {
    const apiErr = err as ApiError;
    const message = apiErr?.message?.toLowerCase() || "";
    if (message.includes("not found") || message.includes("404") || message.includes("uri malformed")) {
      return [];
    }
    console.error("Error in searchProductsAdmin:", apiErr?.message || err);
    return [];
  }
}

export interface ProductUpdatePayload {
  company_code: string;
  location_code: string;
  Item_code: string;
  item_category: string;
  Item_name: string;
  Item_wigh: number;
  Item_BaseUOM: string;
  Item_SecondaryUOM: string;
  Item_short_name: string;
  Item_Last_salesRate_ExTax: number;
  Item_Last_salesRate_IncludingTax: number;
  Item_std_purch_price: number;
  Item_std_sales_price: number;
  Item_purch_tax_type: string;
  Item_sales_tax_type: string;
  hsn: string;
  Item_Register_Brand: string;
  Item_Our_Brand: string;
  status: string;
  item_images: string;
  old_image_url?: string;
  Item_other_purch_taxtype: string;
  Item_other_sales_taxtype: string;
  MRP_Price: number;
  discount_Percentage: number;
  item_group_code: string;
  brand_id: number;
  subcategory_id: number;
  in_stock: boolean | number;
  stock_count: number;
  is_best_seller: boolean | number;
  is_new_arrival: boolean | number;
  is_limited_offer: boolean | number;
  free_delivery: boolean | number;
  delivery_estimate: string;
  product_description: string;
  tag_name: string;
  modified_by: string;
}

export interface ProductUpdateApiResponse {
  success: boolean;
  message?: string;
  item_images?: string;
}

export async function updateProductApi(
  payload: ProductUpdatePayload
): Promise<{ success: boolean; message: string; imageUrl?: string }> {
  const toBit = (val: boolean | number): number =>
    typeof val === "boolean" ? (val ? 1 : 0) : Number(val) ? 1 : 0;

  const body = {
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
    Item_code: payload.Item_code.trim(),
    item_category: payload.item_category.trim(),
    Item_name: payload.Item_name.trim(),
    Item_wigh: Number(payload.Item_wigh) || 0,
    Item_BaseUOM: payload.Item_BaseUOM.trim(),
    Item_SecondaryUOM: payload.Item_SecondaryUOM.trim(),
    Item_short_name: payload.Item_short_name.trim(),
    Item_Last_salesRate_ExTax: Number(payload.Item_Last_salesRate_ExTax) || 0,
    Item_Last_salesRate_IncludingTax: Number(payload.Item_Last_salesRate_IncludingTax) || 0,
    Item_std_purch_price: Number(payload.Item_std_purch_price) || 0,
    Item_std_sales_price: Number(payload.Item_std_sales_price) || 0,
    Item_purch_tax_type: payload.Item_purch_tax_type.trim(),
    Item_sales_tax_type: payload.Item_sales_tax_type.trim(),
    hsn: payload.hsn.trim(),
    Item_Register_Brand: payload.Item_Register_Brand.trim(),
    Item_Our_Brand: payload.Item_Our_Brand.trim(),
    status: payload.status.trim() || "Active",
    item_images: payload.item_images,
    old_image_url: trimStr(payload.old_image_url),
    Item_other_purch_taxtype: payload.Item_other_purch_taxtype.trim(),
    Item_other_sales_taxtype: payload.Item_other_sales_taxtype.trim(),
    MRP_Price: Number(payload.MRP_Price) || 0,
    discount_Percentage: Number(payload.discount_Percentage) || 0,
    item_group_code: payload.item_group_code.trim(),
    brand_id: Number(payload.brand_id) || 0,
    subcategory_id: Number(payload.subcategory_id) || 0,
    in_stock: toBit(payload.in_stock),
    stock_count: Number(payload.stock_count) || 0,
    is_best_seller: toBit(payload.is_best_seller),
    is_new_arrival: toBit(payload.is_new_arrival),
    is_limited_offer: toBit(payload.is_limited_offer),
    free_delivery: toBit(payload.free_delivery),
    delivery_estimate: payload.delivery_estimate.trim(),
    product_description: payload.product_description.trim(),
    tag_name: payload.tag_name.trim(),
    modified_by: payload.modified_by.trim(),
  };

  try {
    const res = await apiRequest<ProductUpdateApiResponse>("/productUpdate", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update product",
      };
    }

    return {
      success: true,
      message: res?.message || "product updated successfully",
      imageUrl: normalizeGalleryImage(res?.item_images || body.item_images),
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message || "Failed to update product",
    };
  }
}

export interface ProductDeletePayload {
  Item_code: string;
  item_images?: string;
  image_url?: string;
  company_code: string;
  location_code: string;
}

export interface ProductDeleteApiResponse {
  success: boolean;
  message?: string;
}

export async function deleteProductApi(
  payload: ProductDeletePayload
): Promise<{ success: boolean; message: string }> {
  const body: ProductDeletePayload = {
    Item_code: payload.Item_code.trim(),
    item_images: trimStr(payload.item_images),
    image_url: trimStr(payload.image_url),
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
  };

  try {
    const res = await apiRequest<ProductDeleteApiResponse>("/productDelete", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete product",
      };
    }

    return {
      success: true,
      message: res?.message || "product deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr.message || "Failed to delete product",
    };
  }
}

export interface ItemCodeOption {
  item_code: string;
  item_name: string;
  label: string;
}

interface RawItemCodeRecord {
  Item_code?: string;
  item_code?: string;
  ItemCode?: string;
  Item_name?: string;
  item_name?: string;
  ItemName?: string;
}

const itemCodeCache = new Map<string, ItemCodeOption[]>();
const itemCodeInFlight = new Map<string, Promise<ItemCodeOption[]>>();

export async function fetchItemCodes(
  companyCode: string,
  options?: { forceRefresh?: boolean }
): Promise<ItemCodeOption[]> {
  const cleanCompany = String(companyCode || "").trim();
  if (!cleanCompany) return [];

  if (!options?.forceRefresh && itemCodeCache.has(cleanCompany)) {
    return itemCodeCache.get(cleanCompany)!;
  }

  if (!options?.forceRefresh && itemCodeInFlight.has(cleanCompany)) {
    return itemCodeInFlight.get(cleanCompany)!;
  }

  const requestPromise = (async (): Promise<ItemCodeOption[]> => {
    try {
      const res = await apiRequest<
        RawItemCodeRecord[] | { data?: RawItemCodeRecord[]; recordset?: RawItemCodeRecord[] }
      >("/getItemCode", {
        method: "POST",
        requiresAuth: false,
        body: JSON.stringify({ company_code: cleanCompany }),
      });

      const list = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.recordset)
            ? res.recordset
            : [];

      const seen = new Set<string>();
      const normalized: ItemCodeOption[] = [];

      for (const row of list) {
        const code = String(row.Item_code ?? row.item_code ?? row.ItemCode ?? "").trim();
        if (!code || seen.has(code)) continue;
        seen.add(code);

        const name = String(row.Item_name ?? row.item_name ?? row.ItemName ?? "").trim();
        normalized.push({
          item_code: code,
          item_name: name,
          label: name || code,
        });
      }

      itemCodeCache.set(cleanCompany, normalized);
      return normalized;
    } catch (err) {
      const apiErr = err as ApiError;
      const message = apiErr?.message?.toLowerCase() || "";
      if (message.includes("not found") || message.includes("404")) {
        return [];
      }
      console.error("Error in fetchItemCodes:", apiErr?.message || err);
      return [];
    }
  })();

  itemCodeInFlight.set(cleanCompany, requestPromise);

  try {
    return await requestPromise;
  } finally {
    itemCodeInFlight.delete(cleanCompany);
  }
}

export function clearItemCodesCache(companyCode?: string): void {
  if (companyCode) {
    itemCodeCache.delete(String(companyCode).trim());
  } else {
    itemCodeCache.clear();
  }
}

export async function fetchProductDetailsByCode(
  itemCode: string,
  companyCode: string,
  locationCode: string
): Promise<Product | null> {
  const cleanCode = String(itemCode || "").trim();
  if (!cleanCode) return null;

  try {
    const res = await apiRequest<unknown[][]>("/productStorefrontGetAll", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        Item_code: cleanCode,
        company_code: companyCode.trim(),
        location_code: locationCode.trim(),
      }),
    });

    if (!Array.isArray(res) || !Array.isArray(res[0]) || res[0].length === 0) {
      return null;
    }

    const mainRow = res[0][0] as ProductSearchRow;
    const baseProduct = mapProductRow(mainRow, 0);

    const colorsRows = (res[1] || []) as { color_name?: string; color_hex?: string }[];
    const galleryRows = (res[2] || []) as {
      image_url?: { type?: string; data?: number[] } | string | null;
    }[];
    const highlightRows = (res[3] || []) as {
      highlight_summary?: string;
      highlight_text?: string;
    }[];
    const specRows = (res[4] || []) as { spec_key?: string; spec_value?: string }[];
    const variantRows = (res[5] || []) as {
      variant_type?: string;
      variant_value?: string;
    }[];

    const galleryImages = galleryRows
      .map((g) =>
        typeof g.image_url === "string"
          ? normalizeGalleryImage(g.image_url)
          : bufferToImageSrc(g.image_url)
      )
      .filter(Boolean);

    const fullGallery = baseProduct.image
      ? [baseProduct.image, ...galleryImages.filter((img) => img !== baseProduct.image)]
      : galleryImages;

    const colors = colorsRows
      .filter((c) => c.color_name)
      .map((c) => ({
        name: String(c.color_name).trim(),
        hex: String(c.color_hex || "#000000").trim(),
      }));

    const highlights = highlightRows
      .map((h) => String(h.highlight_text || h.highlight_summary || "").trim())
      .filter(Boolean);

    const specs: Record<string, string> = {};
    for (const s of specRows) {
      const k = String(s.spec_key || "").trim();
      if (k) specs[k] = String(s.spec_value || "").trim();
    }

    const sizes: string[] = [];
    const storage: string[] = [];
    for (const v of variantRows) {
      const type = String(v.variant_type || "").trim().toLowerCase();
      const val = String(v.variant_value || "").trim();
      if (!val) continue;
      if (type.includes("storage") || type.includes("ram") || type.includes("memory")) {
        storage.push(val);
      } else {
        sizes.push(val);
      }
    }

    return {
      ...baseProduct,
      brand: String(mainRow.brand_name || baseProduct.brand || "").trim(),
      categoryName: String(mainRow.Item_Category_Name || baseProduct.categoryName || "").trim(),
      subcategory: String(mainRow.subcategory_name || baseProduct.subcategory || "").trim(),
      image: baseProduct.image || fullGallery[0] || "",
      gallery: fullGallery,
      colors: colors.length > 0 ? colors : undefined,
      highlights,
      specs,
      sizes: sizes.length > 0 ? sizes : undefined,
      storage: storage.length > 0 ? storage : undefined,
    };
  } catch (err) {
    console.error("Error in fetchProductDetailsByCode:", err);
    return null;
  }
}

export async function fetchBestSellerProducts(
  companyCode: string,
  locationCode: string
): Promise<Product[]> {
  try {
    const res = await apiRequest<SearchProductsApiResponse>("/productBestSellersGetAll", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: companyCode.trim(),
        location_code: locationCode.trim(),
      }),
    });

    const rows: ProductSearchRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter(Boolean)
      .map((row, idx) => mapProductRow(row, idx))
      .filter((p) => p.stockCount > 0);
  } catch (err) {
    console.error("Error in fetchBestSellerProducts:", err);
    return [];
  }
}

export async function fetchNewArrivalProducts(
  companyCode: string,
  locationCode: string
): Promise<Product[]> {
  try {
    const res = await apiRequest<SearchProductsApiResponse>("/productNewArrivalsGetAll", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: companyCode.trim(),
        location_code: locationCode.trim(),
      }),
    });

    const rows: ProductSearchRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter(Boolean)
      .map((row, idx) => mapProductRow(row, idx))
      .filter((p) => p.stockCount > 0);
  } catch (err) {
    console.error("Error in fetchNewArrivalProducts:", err);
    return [];
  }
}

export async function fetchRecentlyViewedProducts(
  userId: string,
  companyCode: string,
  locationCode: string
): Promise<Product[]> {
  if (!userId) return [];

  const res = await fetchWishlistItemsApi({
    user_id: userId,
    Type: "RECENTLY_VIEWED",
    company_code: companyCode,
    location_code: locationCode,
  });

  if (!res.success || !Array.isArray(res.rows)) return [];

  return res.rows
    .map((row, idx) => mapProductRow(row as ProductSearchRow, idx))
    .filter((p) => p.stockCount > 0);
}

export async function fetchViewAllProducts(
  companyCode: string,
  locationCode: string
): Promise<Product[]> {
  try {
    const res = await apiRequest<SearchProductsApiResponse>("/View_all_product", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: companyCode.trim(),
        location_code: locationCode.trim(),
      }),
    });

    const rows: ProductSearchRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter(Boolean)
      .map((row, idx) => mapProductRow(row, idx))
      .filter((p) => p.stockCount > 0);
  } catch (err) {
    console.error("Error in fetchViewAllProducts:", err);
    return [];
  }
}