//categoryService.ts
import { Category, Subcategory } from "../types";
import { apiRequest, ApiError } from "./apiClient";

export interface CategoryMasterApiRow {
  Item_Category_Code: string;
  Item_Category_Name: string;
  Item_Category_Image?: {
    type?: string;
    data?: number[];
  } | string | null;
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
    if (
      imageData.startsWith("data:image") ||
      imageData.startsWith("http://") ||
      imageData.startsWith("https://")
    ) {
      return imageData;
    }
    return `data:image/jpeg;base64,${imageData}`;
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

export function mapSubcategoryRow(
  row: SubcategorySearchRow,
  index: number,
  categories: Category[] = []
): Subcategory {
  const catId = String(row.category_id ?? "").trim();
  const matchedCat = categories.find((c) => String(c.id) === catId);

  const rawStatus = String(row.subcategory_status ?? row.status ?? "").trim().toLowerCase();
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

  const displayOrderVal = Number(row.Display_Order ?? row.display_order ?? index + 1) || 1;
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

export async function fetchCategoriesMaster(
  companyCode: string,
  locationCode: string
): Promise<Category[]> {
  const rows = await apiRequest<CategoryMasterApiRow[]>("/getCategoriesMaster", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify({
      company_code: companyCode.trim(),
      location_code: locationCode.trim(),
    }),
  });

  if (!Array.isArray(rows)) return [];

  return rows.map((row, index) => {
    const code = row.Item_Category_Code?.trim() || `CAT-${index + 1}`;
    const name = row.Item_Category_Name?.trim() || code;

    return {
      id: code,
      name,
      slug: toSlug(name, code),
      iconName: "Tag",
      image: bufferToImageSrc(row.Item_Category_Image),
      subcategories: [],
      productCount: 25,
      status: "Active",
    };
  });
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
    subcategory_slug: payload.subcategory_slug?.trim() || toSlug(cleanName, payload.category_id),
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
    const matchedCat = categories.find((c) => String(c.id) === String(body.category_id));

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
      SubcategorySearchRow[] | string | { data?: SubcategorySearchRow[]; recordset?: SubcategorySearchRow[] }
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

export interface CategoryFullApiRow extends CategoryMasterApiRow {
  Item_Category_Description?: string;
  Is_Active?: boolean | number;
  Display_Order?: number;
  product_count?: number;
  category_slug?: string;
  Keyfield?: string;
}

export async function fetchAllCategoriesAdmin(
  companyCode: string,
  locationCode: string
): Promise<Category[]> {
  const res = await apiRequest<{ success: boolean; data: CategoryFullApiRow[] }>("/categoryGetAll", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify({
      company_code: companyCode,
      location_code: locationCode,
    }),
  });

  const rows = res?.data || [];
  return rows
    .sort((a, b) => (Number(a.Display_Order) || 0) - (Number(b.Display_Order) || 0))
    .map((row, index) => {
      const code = row.Item_Category_Code?.trim() || `CAT-${index + 1}`;
      const name = row.Item_Category_Name?.trim() || code;
      const isActive = row.Is_Active === true || row.Is_Active === 1;

      return {
        id: code,
        name,
        slug: row.category_slug?.trim() || toSlug(name, code),
        description: row.Item_Category_Description?.trim() || "",
        displayOrder: Number(row.Display_Order) || 1,
        iconName: "Tag",
        image: bufferToImageSrc(row.Item_Category_Image),
        subcategories: [],
        productCount: Number(row.product_count) || 0,
        status: isActive ? "Active" : "Hidden",
      };
    });
}

export async function insertCategoryApi(payload: {
  Item_Category_Name: string;
  Item_Category_Description: string;
  Item_Category_Image: string;
  Is_Active: number;
  Display_Order: number;
  product_count: number;
  company_code: string;
  location_code: string;
  created_by: string;
}): Promise<void> {
  await apiRequest("/categoryInsert", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function updateCategoryApi(payload: {
  Item_Category_Code: string;
  Item_Category_Name: string;
  Item_Category_Description: string;
  Item_Category_Image: string;
  Is_Active: number;
  Display_Order: number;
  product_count: number;
  company_code: string;
  location_code: string;
  modified_by: string;
}): Promise<void> {
  await apiRequest("/categoryUpdate", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function deleteCategoryApi(payload: {
  Item_Category_Code: string;
  company_code: string;
  location_code: string;
}): Promise<void> {
  await apiRequest("/categoryDelete", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function searchCategoriesAdmin(params: {
  searchName: string;
  companyCode: string;
  locationCode: string;
}): Promise<Category[]> {
  const res = await apiRequest<{ success: boolean; data: CategoryFullApiRow[] }>(
    "/categorySearch",
    {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({
        Item_Category_Name: params.searchName.trim(),
        company_code: params.companyCode,
        location_code: params.locationCode,
      }),
    }
  );

  const rows = res?.data || [];
  return rows.map((row, index) => {
    const code = row.Item_Category_Code?.trim() || `CAT-${index + 1}`;
    const name = row.Item_Category_Name?.trim() || code;
    const isActive = row.Is_Active === true || row.Is_Active === 1;

    return {
      id: code,
      name,
      slug: row.category_slug?.trim() || toSlug(name, code),
      description: row.Item_Category_Description?.trim() || "",
      displayOrder: Number(row.Display_Order) || 1,
      iconName: "Tag",
      image: bufferToImageSrc(row.Item_Category_Image),
      subcategories: [],
      productCount: Number(row.product_count) || 0,
      status: isActive ? "Active" : "Hidden",
    };
  });
}