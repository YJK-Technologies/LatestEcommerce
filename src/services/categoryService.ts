//categoryService.ts
import { Category } from "../types";
import { apiRequest } from "./apiClient";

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

export interface SubcategoryApiResponse {
  success?: boolean;
  message?: string;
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
  payload: SubcategoryInsertPayload
): Promise<SubcategoryApiResponse> {
  const cleanName = payload.subcategory_name.trim();
  const body = {
    subcategory_id: payload.subcategory_id ?? null,
    category_id: payload.category_id,
    subcategory_name: cleanName,
    subcategory_slug: payload.subcategory_slug?.trim() || toSlug(cleanName, payload.category_id),
    Display_Order: Number(payload.Display_Order ?? 1),
    Is_Active: payload.Is_Active || 1,
    company_code: payload.company_code,
    location_code: payload.location_code,
    created_by: payload.created_by,
    created_date: payload.created_date || new Date().toISOString(),
  };

  return apiRequest<SubcategoryApiResponse>("/subcategoriesInsert", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(body),
  });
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
  const res = await apiRequest<{ success: boolean; data: CategoryFullApiRow[] }>("/categoryGetAll",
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