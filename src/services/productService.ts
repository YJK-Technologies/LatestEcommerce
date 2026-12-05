import { apiRequest } from "./apiClient";
import { Product } from "../types";

export interface ProductApiRow {
  Item_code?: string;
  Item_variant?: string;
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
  item_group_code?: string;
  brand_id?: number | string;
  subcategory_id?: number | string;
  in_stock?: boolean | number;
  stock_count?: number;
  is_best_seller?: boolean | number;
  is_new_arrival?: boolean | number;
  is_limited_offer?: boolean | number;
  free_delivery?: boolean | number;
  delivery_estimate?: string;
  product_description?: string;
  tag_name?: string;
  category?: string;
}

function bufferToImageSrc(
  img: { type?: string; data?: number[] } | string | null | undefined
): string {
  if (!img) return "";
  if (typeof img === "string") {
    const trimmed = img.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("data:") || trimmed.startsWith("http")) return trimmed;
    return `data:image/jpeg;base64,${trimmed}`;
  }
  if (Array.isArray(img.data) && img.data.length > 0) {
    let binary = "";
    const bytes = new Uint8Array(img.data);
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `data:image/jpeg;base64,${window.btoa(binary)}`;
  }
  return "";
}

export async function fetchAllProductsAdmin(
  companyCode: string,
  locationCode: string
): Promise<Product[]> {
  const res = await apiRequest<{ success: boolean; data: ProductApiRow[] }>(
    "/productGetAll",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: companyCode,
        location_code: locationCode,
      }),
    }
  );

  const rows = res?.data || [];
  return rows.map((row, index) => {
    const id = String(row.Item_code || `ITEM-${index + 1}`).trim();
    const price = Number(row.Item_std_sales_price) || 0;
    const mrp = Number(row.MRP_Price ?? row.MRP_price) || price;
    const discount = Number(row.discount_Percentage) || 0;
    const stockCount = Number(row.stock_count) || 0;
    const image = bufferToImageSrc(row.item_images);
    const tagStr = String(row.tag_name || "").trim();

    return {
      id,
      title: String(row.Item_name || id).trim(),
      brand: String(row.brand_id ?? row.Item_Our_Brand ?? "").trim(),
      category: String(row.Item_variant ?? "").trim(),
      categoryName: String(row.Item_Category_Name ?? "").trim(),
      subcategory: String(row.subcategory_id ?? "").trim(),
      price,
      originalPrice: mrp,
      discount,
      rating: 4.8,
      reviewsCount: 0,
      inStock: row.in_stock === true || row.in_stock === 1,
      stockCount,
      isBestSeller: row.is_best_seller === true || row.is_best_seller === 1,
      isNewArrival: row.is_new_arrival === true || row.is_new_arrival === 1,
      isLimitedOffer: row.is_limited_offer === true || row.is_limited_offer === 1,
      freeDelivery: row.free_delivery === true || row.free_delivery === 1,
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
  });
}

export async function insertProductApi(payload: {
  company_code: string;
  location_code: string;
  Item_variant: string;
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
  brand_id: number;
  subcategory_id: number;
  in_stock: number;
  stock_count: number;
  is_best_seller: number;
  is_new_arrival: number;
  is_limited_offer: number;
  free_delivery: number;
  delivery_estimate: string;
  product_description: string;
  tag_name: string;
  created_by: string;
}): Promise<void> {
  await apiRequest("/productInsert", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function updateProductApi(payload: {
  company_code: string;
  location_code: string;
  Item_code: string;
  Item_variant: string;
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
  brand_id: number;
  subcategory_id: number;
  in_stock: number;
  stock_count: number;
  is_best_seller: number;
  is_new_arrival: number;
  is_limited_offer: number;
  free_delivery: number;
  delivery_estimate: string;
  product_description: string;
  tag_name: string;
  modified_by: string;
}): Promise<void> {
  await apiRequest("/productUpdate", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function deleteProductApi(payload: {
  Item_code: string;
  company_code: string;
  location_code: string;
  modified_by: string;
}): Promise<void> {
  await apiRequest("/productDelete", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function searchProductsAdmin(params: {
  searchText: string;
  companyCode: string;
  locationCode: string;
}): Promise<Product[]> {
  const res = await apiRequest<{ success: boolean; data: ProductApiRow[] }>(
    "/productSearch",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        Item_name: params.searchText.trim(),
        company_code: params.companyCode,
        location_code: params.locationCode,
      }),
    }
  );

  const rows = res?.data || [];
  return rows.map((row, index) => {
    const id = String(row.Item_code || `ITEM-${index + 1}`).trim();
    const price = Number(row.Item_std_sales_price) || 0;
    const mrp = Number(row.MRP_Price ?? row.MRP_price) || price;
    const discount = Number(row.discount_Percentage) || 0;
    const stockCount = Number(row.stock_count) || 0;
    const image = bufferToImageSrc(row.item_images);
    const tagStr = String(row.tag_name || "").trim();

    return {
      id,
      title: String(row.Item_name || id).trim(),
      brand: String(row.brand_id ?? row.Item_Our_Brand ?? "").trim(),
      category: String(row.Item_variant ?? "").trim(),
      categoryName: String(row.Item_Category_Name ?? "").trim(),
      subcategory: String(row.subcategory_id ?? "").trim(),
      price,
      originalPrice: mrp,
      discount,
      rating: 4.8,
      reviewsCount: 0,
      inStock: row.in_stock === true || row.in_stock === 1,
      stockCount,
      isBestSeller: row.is_best_seller === true || row.is_best_seller === 1,
      isNewArrival: row.is_new_arrival === true || row.is_new_arrival === 1,
      isLimitedOffer: row.is_limited_offer === true || row.is_limited_offer === 1,
      freeDelivery: row.free_delivery === true || row.free_delivery === 1,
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
  });
}

//Item Code Dropdown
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
        label: name ? `${name}` : code,
      });
    }

    itemCodeCache.set(cleanCompany, normalized);
    return normalized;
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