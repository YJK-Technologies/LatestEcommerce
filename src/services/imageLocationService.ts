import { config } from "../ApiConfig";

export type ImageFolderType =
  | "categories"
  | "products"
  | "product_gallery"
  | "hero_banners"
  | "store_settings";

export function getBackendBaseUrl(): string {
  return String(config.apiBaseUrl || "").trim().replace(/\/+$/, "");
}

export function resolveImageLocation(
  rawImage: unknown,
  folder: ImageFolderType = "products"
): string {
  if (!rawImage) return "";

  if (typeof rawImage === "string") {
    const trimmed = rawImage.trim();
    if (!trimmed) return "";

    if (
      trimmed.startsWith("data:image/") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("blob:")
    ) {
      return trimmed;
    }

    const baseUrl = getBackendBaseUrl();
    const normalizedPath = trimmed.replace(/\\/g, "/");

    // Windows drive path like "D:/yjk_uploads/products/PRD-123.jpg" -> extract filename
    if (/^[a-zA-Z]:\//.test(normalizedPath)) {
      const fileName = normalizedPath.split("/").pop() || "";
      if (!fileName) return "";
      return baseUrl
        ? `${baseUrl}/${folder}/${encodeURIComponent(fileName)}`
        : `/${folder}/${encodeURIComponent(fileName)}`;
    }

    if (normalizedPath.startsWith("/")) {
      return baseUrl ? `${baseUrl}${encodeURI(normalizedPath)}` : encodeURI(normalizedPath);
    }

    if (normalizedPath.includes("/")) {
      return baseUrl
        ? `${baseUrl}/${encodeURI(normalizedPath)}`
        : `/${encodeURI(normalizedPath)}`;
    }

    return baseUrl
      ? `${baseUrl}/${folder}/${encodeURIComponent(normalizedPath)}`
      : `/${folder}/${encodeURIComponent(normalizedPath)}`;
  }

  return "";
}