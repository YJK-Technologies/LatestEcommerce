// categoryService.ts
import { Category, Subcategory } from "../types";
import { apiRequest, ApiError } from "./apiClient";
import { resolveImageLocation } from "./imageLocationService";

export function normalizeCategoryImage(rawImage: unknown): string {
  return resolveImageLocation(rawImage, "categories");
}

export interface CategoryMasterApiRow {
  Item_Category_Code: string;
  Item_Category_Name: string;
  Item_Category_Image?:
    | {
        type?: string;
        data?: number[];
      }
    | string
    | null;
  product_count?: number | string | null;
  subcategory_count?: number | string | null;
}

export interface CategoryFullApiRow extends CategoryMasterApiRow {
  Item_Category_Description?: string;
  Is_Active?: boolean | number;
  Display_Order?: number;
  product_count?: number;
  category_slug?: string;
  Keyfield?: string;
}

export interface CategoryCodeNameRow {
  Item_Category_Code?: string;
  category_code?: string;
  Item_Category_Name?: string;
  category_name?: string;
}

export interface CategoryCodeNameOption {
  value: string;
  label: string;
}

export interface CategoryInsertPayload {
  Item_Category_Code?: string;
  Item_Category_Name: string;
  Item_Category_Description?: string;
  Item_Category_Image?: string;
  Is_Active?: boolean | number;
  Display_Order?: number;
  product_count?: number;
  company_code: string;
  location_code: string;
  created_by: string;
}

export interface CategoryUpdatePayload {
  Item_Category_Code: string;
  Item_Category_Name: string;
  Item_Category_Description?: string;
  Item_Category_Image?: string;
  old_image_url?: string;
  Is_Active?: boolean | number;
  Display_Order?: number;
  product_count?: number;
  Keyfield?: string;
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface CategoryDeletePayload {
  Item_Category_Code: string;
  Item_Category_Image?: string;
  image_url?: string;
  Keyfield?: string;
  company_code: string;
  location_code: string;
}

export interface SubcategoryInsertPayload {
  subcategory_id?: number | null;
  category_id: string;
  subcategory_name: string;
  subcategory_slug?: string;
  Display_Order: number;
  Is_Active: number;
  company_code: string;
  location_code: string;
  created_by: string;
  created_date?: string;
}

export interface SubcategoryUpdatePayload {
  subcategory_id: string | number;
  category_id: string;
  subcategory_name: string;
  subcategory_description?: string;
  Display_Order: number;
  subcategory_status: "Active" | "Close";
  company_code: string;
  location_code: string;
  modified_by: string;
}

export interface SubcategoryDeletePayload {
  subcategory_id: string | number;
  company_code: string;
  location_code: string;
}

export interface SubcategorySearchParams {
  category_id: string;
  subcategory_name: string;
  company_code: string;
  location_code: string;
}

export interface SubcategoryApiResponse {
  success?: boolean;
  message?: string;
  data?: SubcategorySearchRow | SubcategorySearchRow[] | null;
}

export interface SubcategorySearchRow {
  subcategory_id?: string | number;
  category_id?: string | number;
  subcategory_name?: string;
  subcategory_description?: string;
  description?: string;
  Display_Order?: number;
  display_order?: number;
  Is_Active?: boolean | number;
  is_active?: boolean | number;
  subcategory_status?: string;
  status?: string;
}


export function bufferToImageSrc(
  imageData: CategoryMasterApiRow["Item_Category_Image"]
): string {
  if (!imageData) return "";

  if (typeof imageData === "string") {
    return normalizeCategoryImage(imageData);
  }

  const bytes = Array.isArray(imageData.data) ? imageData.data : [];
  if (bytes.length === 0) return "";

  const uint8 = new Uint8Array(bytes);
  let mimeType = "image/jpeg";

  if (uint8[0] === 0x89 && uint8[1] === 0x50 && uint8[2] === 0x4e && uint8[3] === 0x47) {
    mimeType = "image/png";
  } else if (
    uint8[0] === 0x52 &&
    uint8[1] === 0x49 &&
    uint8[2] === 0x46 &&
    uint8[3] === 0x46 &&
    uint8[8] === 0x57 &&
    uint8[9] === 0x45 &&
    uint8[10] === 0x42 &&
    uint8[11] === 0x50
  ) {
    mimeType = "image/webp";
  }

  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < uint8.length; i += chunkSize) {
    binary += String.fromCharCode(...uint8.subarray(i, i + chunkSize));
  }

  return `data:${mimeType};base64,${btoa(binary)}`;
}

function toSlug(name: string, code: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || code.toLowerCase();
}

export function mapCategoryRow(row: CategoryFullApiRow, index: number): Category {
  const code = String(row.Item_Category_Code ?? "").trim() || `CAT-${index + 1}`;
  const name = String(row.Item_Category_Name ?? "").trim() || code;
  const isActive =
    row.Is_Active === undefined
      ? true
      : row.Is_Active === true ||
        row.Is_Active === 1 ||
        String(row.Is_Active).trim() === "1";

  return {
    id: code,
    name,
    slug: String(row.category_slug ?? "").trim() || toSlug(name, code),
    description: String(row.Item_Category_Description ?? "").trim(),
    displayOrder: Number(row.Display_Order) || 1,
    iconName: "Tag",
    image: bufferToImageSrc(row.Item_Category_Image),
    subcategories: Number(row.subcategory_count),
    productCount: Number(row.product_count) || 0,
    status: isActive ? "Active" : "Hidden",
  };
}

export function mapSubcategoryRow(
  row: SubcategorySearchRow,
  index: number,
  categories: Category[] = []
): Subcategory {
  const catId = String(row.category_id ?? "").trim();
  const matchedCat = categories.find((c) => String(c.id) === catId);

  const rawStatus = String(row.subcategory_status ?? row.status ?? "")
    .trim()
    .toLowerCase();
  const rawActive =
    row.Is_Active !== undefined
      ? row.Is_Active
      : row.is_active !== undefined
        ? row.is_active
        : undefined;

  const isClosed =
    rawStatus === "close" ||
    rawStatus === "inactive" ||
    rawActive === false ||
    rawActive === 0 ||
    String(rawActive).trim() === "0";

  const displayOrderVal =
    Number(row.Display_Order ?? row.display_order ?? index + 1) || 1;
  const subName = String(row.subcategory_name ?? "").trim();

  return {
    id: String(row.subcategory_id ?? `sub-${index + 1}`),
    name: subName,
    categoryId: catId,
    categoryName: matchedCat?.name || catId || "Uncategorized",
    description: String(row.subcategory_description ?? row.description ?? "").trim(),
    displayOrder: displayOrderVal,
    status: isClosed ? "Close" : "Active",
  };
}

function safeToSlug(name: string, fallbackCode: string): string {
  try {
    return toSlug(name, fallbackCode);
  } catch {
    return `${name || fallbackCode}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || fallbackCode.toLowerCase();
  }
}

function safeImageSrc(rawImage: unknown): string {
  try {
    return bufferToImageSrc(rawImage);
  } catch {
    return typeof rawImage === "string" ? rawImage.trim() : "";
  }
}

export async function getCategoriesMasterApi(
  companyCode: string,
  locationCode: string
): Promise<Category[]> {
  try {
    const res = await apiRequest<
      | CategoryMasterApiRow[]
      | { data?: CategoryMasterApiRow[]; recordset?: CategoryMasterApiRow[] }
    >("/getCategoriesMaster", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(companyCode ?? "").trim(),
        location_code: String(locationCode ?? "").trim(),
      }),
    });

    const rows: CategoryMasterApiRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    const categories: Category[] = [];
    rows.filter(Boolean).forEach((row, index) => {
      try {
        const code = String(row.Item_Category_Code ?? "").trim() || `CAT-${index + 1}`;
        const name = String(row.Item_Category_Name ?? "").trim() || code;
        const parsedCount = Number(row.product_count);
        const productCount = Number.isFinite(parsedCount) ? parsedCount : 0;

        categories.push({
          id: code,
          name,
          slug: safeToSlug(name, code),
          iconName: "Tag",
          image: safeImageSrc(row.Item_Category_Image),
          subcategories: 0,
          productCount,
          status: "Active",
        });
      } catch (rowErr) {
        console.warn(`Skipping malformed category row at index ${index}:`, rowErr);
      }
    });

    return categories;
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) return [];
    console.error("Error in getCategoriesMasterApi:", apiErr?.message || err);
    return [];
  }
}

export async function getCategoriesCodeNameApi(
  companyCode: string,
  locationCode: string
): Promise<CategoryCodeNameOption[]> {
  try {
    const res = await apiRequest<
      | CategoryCodeNameRow[]
      | { data?: CategoryCodeNameRow[]; recordset?: CategoryCodeNameRow[] }
    >("/getCategoriesCodeName", {
      method: "POST",
      body: JSON.stringify({
        company_code: companyCode.trim(),
        location_code: locationCode.trim(),
      }),
    });

    const rows: CategoryCodeNameRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .map((r) => {
        const value = String(r.Item_Category_Code ?? r.category_code ?? "").trim();
        const label = String(r.Item_Category_Name ?? r.category_name ?? value).trim();
        return { value, label };
      })
      .filter((o) => o.value.length > 0);
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) return [];
    console.error("Error in getCategoriesCodeNameApi:", apiErr?.message || err);
    return [];
  }
}

export async function insertCategoryApi(
  payload: CategoryInsertPayload
): Promise<{ success: boolean; message: string; category?: Category }> {
  const normalizedActive =
    typeof payload.Is_Active === "boolean"
      ? payload.Is_Active
        ? 1
        : 0
      : payload.Is_Active !== undefined
        ? Number(payload.Is_Active)
          ? 1
          : 0
        : 1;

  const cleanName = payload.Item_Category_Name.trim();
  const cleanDescription = (payload.Item_Category_Description || "").trim();
  const displayOrder = Number(payload.Display_Order) || 1;
  const productCount = Number(payload.product_count) || 0;
  const cleanCompany = payload.company_code.trim();
  const cleanLocation = payload.location_code.trim();
  const cleanCreatedBy = payload.created_by.trim();

  const body = {
    Item_Category_Code: payload.Item_Category_Code || "",
    Item_Category_Name: cleanName,
    Item_Category_Description: cleanDescription,
    Item_Category_Image: payload.Item_Category_Image || "",
    Is_Active: normalizedActive,
    Display_Order: displayOrder,
    product_count: productCount,
    company_code: cleanCompany,
    location_code: cleanLocation,
    created_by: cleanCreatedBy,
  };

  try {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      image_url?: string;
    }>("/categoryInsert", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert category",
      };
    }

    const createdCategory: Category = {
      id: `CAT-${Date.now()}`,
      name: cleanName,
      slug: toSlug(cleanName, `CAT-${Date.now()}`),
      description: cleanDescription,
      displayOrder,
      iconName: "Tag",
      image: normalizeCategoryImage(res?.image_url || body.Item_Category_Image),
      subcategories: 0,
      productCount,
      status: normalizedActive === 1 ? "Active" : "Hidden",
    };

    return {
      success: true,
      message: res?.message || "category inserted successfully",
      category: createdCategory,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Failed to insert category",
    };
  }
}

export async function updateCategoryApi(
  payload: CategoryUpdatePayload
): Promise<{ success: boolean; message: string; image_url?: string }> {
  const normalizedActive =
    typeof payload.Is_Active === "boolean"
      ? payload.Is_Active
        ? 1
        : 0
      : payload.Is_Active !== undefined
        ? Number(payload.Is_Active)
          ? 1
          : 0
        : 1;

  const cleanCode = String(payload.Item_Category_Code).trim();
  const cleanCompany = payload.company_code.trim();
  const resolvedKeyfield =
    payload.Keyfield?.trim() || `${cleanCode}${cleanCompany}`;

  const body = {
    Item_Category_Code: cleanCode,
    Item_Category_Name: payload.Item_Category_Name.trim(),
    Item_Category_Description: (payload.Item_Category_Description || "").trim(),
    Item_Category_Image: payload.Item_Category_Image || "",
    old_image_url: (payload.old_image_url || "").trim(),
    Is_Active: normalizedActive,
    Display_Order: Number(payload.Display_Order) || 1,
    product_count: Number(payload.product_count) || 0,
    Keyfield: resolvedKeyfield,
    company_code: cleanCompany,
    location_code: payload.location_code.trim(),
    modified_by: payload.modified_by.trim(),
  };

  try {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      image_url?: string;
    }>("/categoryUpdate", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update category",
      };
    }

    return {
      success: true,
      message: res?.message || "category updated successfully",
      image_url: normalizeCategoryImage(res?.image_url || body.Item_Category_Image),
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Failed to update category",
    };
  }
}

export async function deleteCategoryApi(
  payload: CategoryDeletePayload
): Promise<{ success: boolean; message: string }> {
  const cleanCode = String(payload.Item_Category_Code).trim();
  const cleanCompany = payload.company_code.trim();
  const resolvedKeyfield =
    payload.Keyfield?.trim() || `${cleanCode}_${cleanCompany}`;

  const imageSource = (payload.Item_Category_Image || payload.image_url || "").trim();

  const body = {
    Item_Category_Code: cleanCode,
    Item_Category_Image: imageSource,
    image_url: imageSource,
    Keyfield: resolvedKeyfield,
    company_code: cleanCompany,
    location_code: payload.location_code.trim(),
  };

  try {
    const res = await apiRequest<{ success?: boolean; message?: string }>("/categoryDelete", {
      method: "POST",
      requiresAuth: true,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete category",
      };
    }

    return {
      success: true,
      message: res?.message || "category deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Failed to delete category",
    };
  }
}

export async function searchCategoriesApi(params: {
  Item_Category_Name?: string;
  company_code: string;
  location_code: string;
}): Promise<Category[]> {
  try {
    const res = await apiRequest<
      | CategoryFullApiRow[]
      | {
          success?: boolean;
          data?: CategoryFullApiRow[];
          recordset?: CategoryFullApiRow[];
        }
    >("/categorySearch", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        Item_Category_Name: (params.Item_Category_Name ?? "").trim(),
        company_code: params.company_code.trim(),
        location_code: params.location_code.trim(),
      }),
    });

    const rows: CategoryFullApiRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((r) => r && (r.Item_Category_Code !== undefined || r.Item_Category_Name))
      .map((row, index) => mapCategoryRow(row, index));
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) return [];
    console.error("Error in searchCategoriesApi:", apiErr?.message || err);
    return [];
  }
}

export async function insertSubcategory(
  payload: SubcategoryInsertPayload,
  categories: Category[] = []
): Promise<{ success: boolean; message: string; subcategory?: Subcategory }> {
  const cleanName = payload.subcategory_name.trim();
  const displayOrder = Number(payload.Display_Order ?? 1);
  const isActive = payload.Is_Active ?? 1;

  const body = {
    subcategory_id: payload.subcategory_id ?? null,
    category_id: payload.category_id.trim(),
    subcategory_name: cleanName,
    subcategory_slug:
      payload.subcategory_slug?.trim() || toSlug(cleanName, payload.category_id),
    Display_Order: displayOrder,
    Is_Active: isActive,
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
    created_by: payload.created_by.trim(),
    created_date: payload.created_date || new Date().toISOString(),
  };

  try {
    const res = await apiRequest<SubcategoryApiResponse>("/subcategoriesInsert", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to insert subcategory",
      };
    }

    const rawData = Array.isArray(res?.data) ? res.data[0] : res?.data;
    const matchedCat = categories.find(
      (c) => String(c.id) === String(body.category_id)
    );

    const createdSubcategory: Subcategory = rawData
      ? mapSubcategoryRow(rawData, 0, categories)
      : {
          id: `sub-${Date.now()}`,
          name: cleanName,
          categoryId: body.category_id,
          categoryName: matchedCat?.name || body.category_id || "Uncategorized",
          description: "",
          displayOrder,
          status: isActive === 1 ? "Active" : "Close",
        };

    return {
      success: true,
      message: res?.message || "Subcategory inserted successfully",
      subcategory: createdSubcategory,
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Could not save subcategory to server",
    };
  }
}

export async function updateSubcategoryApi(
  payload: SubcategoryUpdatePayload
): Promise<{ success: boolean; message: string }> {
  const body = {
    subcategory_id: String(payload.subcategory_id).trim(),
    category_id: payload.category_id.trim(),
    subcategory_name: payload.subcategory_name.trim(),
    subcategory_description: (payload.subcategory_description || "").trim(),
    Display_Order: Number(payload.Display_Order ?? 1),
    Is_Active: payload.subcategory_status === "Active" ? 1 : 0,
    subcategory_status: payload.subcategory_status,
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
    modified_by: payload.modified_by.trim(),
  };

  try {
    const res = await apiRequest<SubcategoryApiResponse>("/subcategoriesUpdate", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to update subcategory",
      };
    }

    return {
      success: true,
      message: res?.message || "Subcategory updated successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Failed to update subcategory",
    };
  }
}

export async function deleteSubcategoryApi(
  payload: SubcategoryDeletePayload
): Promise<{ success: boolean; message: string }> {
  const body = {
    subcategory_id: String(payload.subcategory_id).trim(),
    company_code: payload.company_code.trim(),
    location_code: payload.location_code.trim(),
  };

  try {
    const res = await apiRequest<SubcategoryApiResponse>("/subcategoriesDelete", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify(body),
    });

    if (res && res.success === false) {
      return {
        success: false,
        message: res.message || "Failed to delete subcategory",
      };
    }

    return {
      success: true,
      message: res?.message || "Subcategory deleted successfully",
    };
  } catch (err) {
    const apiErr = err as ApiError;
    return {
      success: false,
      message: apiErr?.message || "Failed to delete subcategory",
    };
  }
}

export async function searchSubcategoriesApi(
  params: SubcategorySearchParams,
  categories: Category[] = []
): Promise<Subcategory[]> {
  try {
    const res = await apiRequest<
      | SubcategorySearchRow[]
      | string
      | { data?: SubcategorySearchRow[]; recordset?: SubcategorySearchRow[] }
    >("/searchSubcategories", {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        category_id: params.category_id.trim(),
        subcategory_name: params.subcategory_name.trim(),
        company_code: params.company_code.trim(),
        location_code: params.location_code.trim(),
      }),
    });

    if (typeof res === "string") return [];

    const rows: SubcategorySearchRow[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.recordset)
          ? res.recordset
          : [];

    return rows
      .filter((r) => r && (r.subcategory_id !== undefined || r.subcategory_name))
      .map((row, idx) => mapSubcategoryRow(row, idx, categories));
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) return [];
    console.error("Error in searchSubcategoriesApi:", apiErr?.message || err);
    return [];
  }
}

export interface ProductListingCategoryOption {
  code: string;
  name: string;
  slug: string;
  productCount: number;
}

export async function fetchProductListingCategoriesApi(
  companyCode: string,
  locationCode: string
): Promise<ProductListingCategoryOption[]> {
  try {
    const res = await apiRequest<
      | Record<string, unknown>[]
      | { success?: boolean; data?: Record<string, unknown>[] }
    >('/getProductListingCategories', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        company_code: String(companyCode ?? '').trim(),
        location_code: String(locationCode ?? '').trim(),
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    return rows
      .filter(Boolean)
      .map((row) => ({
        code: String(row.Item_Category_Code ?? '').trim(),
        name: String(row.Item_Category_Name ?? '').trim(),
        slug: String(row.category_slug ?? '').trim(),
        productCount: Number(row.product_count) || 0,
      }))
      .filter((c) => c.code.length > 0 && c.name.length > 0);
  } catch (err) {
    console.error('Error in fetchProductListingCategoriesApi:', err);
    return [];
  }
}

export async function fetchProductsByCategoryApi(params: {
  category_code: string;
  company_code: string;
  location_code: string;
}): Promise<string[]> {
  try {
    const res = await apiRequest<
      | Array<{ Item_code?: string }>
      | { success?: boolean; data?: Array<{ Item_code?: string }> }
    >('/getProductsByCategory', {
      method: 'POST',
      requiresAuth: false,
      body: JSON.stringify({
        category_code: String(params.category_code || '').trim(),
        company_code: String(params.company_code || '').trim(),
        location_code: String(params.location_code || '').trim(),
      }),
    });

    const rows = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
        ? res.data
        : [];

    return rows
      .map((r) => String(r.Item_code ?? '').trim().toLowerCase())
      .filter((code) => code.length > 0);
  } catch (err) {
    console.error('Error fetching products by category:', err);
    return [];
  }
}