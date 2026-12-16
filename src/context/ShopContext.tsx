// ShopContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import {Product,Category,Subcategory,Brand,CartItem,Address,Order,OrderStatus,Coupon,NotificationItem,UserProfile,
RegisteredUser,Review,ReturnRequest,PaymentTransaction,DeliveryCarrier,OfferCampaign,StoreSettings,} from '../types';
import { BannerSlide } from '../data/banners';
import {initialRegisteredUsers,initialAdminReviews,initialReturnRequests,initialTransactions,initialOfferCampaigns,defaultStoreSettings,} from '../data/adminMockData';
// Category & Subcategory Services
import {getCategoriesMasterApi,insertCategoryApi,updateCategoryApi,deleteCategoryApi,searchCategoriesApi,searchSubcategoriesApi,insertSubcategory,
  updateSubcategoryApi,deleteSubcategoryApi,CategoryInsertPayload,CategoryUpdatePayload,CategoryDeletePayload,SubcategorySearchParams,SubcategoryInsertPayload,
  SubcategoryUpdatePayload,SubcategoryDeletePayload,} from '../services/categoryService';
// User Register Screen
import {loginUserByEmail,registerUserApi,logoutUserApi,RegisterUserPayload,} from '../services/authService';
// Brand Screen
import {insertBrandApi,searchBrandsApi,updateBrandApi,deleteBrandApi,BrandInsertPayload,BrandUpdatePayload,BrandDeletePayload,} from '../services/brandService';
// Hero Banner Screen (Get, Insert & Delete only)
import {getHeroBannersApi,insertHeroBannerApi,deleteHeroBannerApi,InsertHeroBannerPayload,DeleteHeroBannerPayload,} from '../services/heroBannerService';
// Product Gallery Screen
import {
  insertProductGalleryApi,
  updateProductGalleryApi,
  deleteProductGalleryApi,
  searchProductGalleryApi,
  ProductGalleryInsertPayload,
  ProductGalleryUpdatePayload,
  ProductGalleryDeletePayload,
  ProductGalleryRow,
  ProductGallerySearchPayload,
} from '../services/productGalleryService';
// User Recent Search
import {RecentSearchItem,fetchUserRecentSearches,insertUserRecentSearch,deleteUserRecentSearch,} from '../services/recentSearchService';
// Product Screen
import {insertProductApi,updateProductApi,deleteProductApi,searchProductsAdmin,ProductInsertPayload,ProductUpdatePayload,ProductDeletePayload,fetchRecentlyViewedProducts,} from '../services/productService';
// Product Highlight Screen
import {insertProductHighlightApi,updateProductHighlightApi,deleteProductHighlightApi,searchProductHighlightsApi,ProductHighlightInsertPayload,
  ProductHighlightUpdatePayload,ProductHighlightDeletePayload,ProductHighlightSearchPayload,ProductHighlightRow,} from '../services/productHighlightsService';
// Product Color Screen
import {insertProductColorApi,updateProductColorApi,deleteProductColorApi,searchProductColorsApi,ProductColorInsertPayload,
  ProductColorUpdatePayload,ProductColorDeletePayload,ProductColorSearchPayload,ProductColorRow,} from '../services/productColorsService';
// Product Measurement Screen
import {insertProductVariantApi,updateProductVariantApi,deleteProductVariantApi,searchProductVariantsApi,ProductVariantInsertPayload,
  ProductVariantUpdatePayload,ProductVariantDeletePayload,ProductVariantSearchPayload,ProductVariantRow,} from '../services/productVariantsService';
// User Cart Screen
import {fetchUserCartApi,insertCartItemApi,updateCartItemApi,deleteCartItemApi,} from '../services/cartService';
// Coupon Screen
import {fetchAllCouponsApi,insertCouponApi,updateCouponApi,deleteCouponApi,} from '../services/couponService';
// Delivery Carriers Screen
import {fetchAllDeliveryCarriersApi,insertDeliveryCarrierApi,updateDeliveryCarrierApi,deleteDeliveryCarrierApi,} from '../services/deliveryCarrierService';
import {fetchWishlistItemsApi,deleteWishlistItemApi,insertWishlistItemApi,} from '../services/wishlistService';
import {updateUserAddInfoApi,fetchUserAddInfoApi,updateUserThemeApi} from '../services/userAddInfoService';
import {
  createOrderApi,
  fetchAllOrdersApi,
  updateOrderStatusApi,
} from '../services/orderService';
import {fetchUserCustomerDetails,createCustomerAddressLink,} from '../services/addressService';
import {
  fetchOrderStatusMaster,
  OrderStatusOption,
} from '../services/attributeMasterService';
import { resolveImageLocation } from "../services/imageLocationService";
import { insertPaymentTransactionApi } from '../services/paymentTransactionService';
import {
  fetchUserNotificationsApi,
  markNotificationReadApi,
  markAllNotificationsReadApi,
  NotificationTransactionItem,
} from '../services/notificationTransactionService';

export function normalizeGalleryImage(rawImage: unknown): string {
  return resolveImageLocation(rawImage, "product_gallery");
}

import { getStoreSettingsApi } from '../services/storeSettingsService';
import { INSERT_CONFIG } from '../config/insertConfig';

export interface Toast {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

interface ShopContextType {
  // Navigation & Route State
  activeRoute: string;
  routeParams: Record<string, string>;
  navigate: (route: string, params?: Record<string, string>) => void;

  // Authentication & Session
  authUser: RegisteredUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  registeredUsers: RegisteredUser[];
  signIn: (
    emailOrPhone: string,
    password?: string
  ) => Promise<{ success: boolean; message: string; user?: RegisteredUser }>;
  signUp: (
    data: RegisterUserPayload
  ) => Promise<{ success: boolean; message: string; user?: RegisteredUser }>;
  quickDemoLogin: (role: 'customer' | 'admin') => void;
  signOut: () => Promise<void>;

  // Products
  allProducts: Product[];
  productsLoading: boolean;
  refreshProducts: (
    companyCode?: string,
    locationCode?: string,
    searchTerm?: string
  ) => Promise<void>;
  adminAddProduct: (
    payload: ProductInsertPayload
  ) => Promise<{ success: boolean; message: string; productId?: string }>;
  adminUpdateProduct: (
    payload: ProductUpdatePayload
  ) => Promise<{ success: boolean; message: string }>;
  adminDeleteProduct: (
    payload: ProductDeletePayload
  ) => Promise<{ success: boolean; message: string }>;

  // Category, Subcategory, Brand, Banners
  categoriesList: Category[];
  categoriesLoading: boolean;
  refreshCategories: (companyCode?: string, locationCode?: string) => Promise<void>;
  searchCategories: (params: {
    Item_Category_Name: string;
    company_code: string;
    location_code: string;
  }) => Promise<Category[]>;
  subcategoriesList: Subcategory[];
  brandsList: Brand[];
  bannersList: BannerSlide[];
  bannersLoading: boolean;
  refreshBanners: (companyCode?: string, locationCode?: string) => Promise<void>;
  recentlyViewed: Product[];
  addRecentlyViewed: (product: Product) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;

  // Cart
  cart: CartItem[];
  addToCart: (
    product: Product,
    quantity?: number,
    color?: string,
    size?: string,
    storage?: string
  ) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  buyNowItem: CartItem | null;
  startBuyNow: (item: CartItem) => void;
  clearBuyNowItem: () => void;
  savedForLater: CartItem[];
  saveForLater: (productId: string) => Promise<void>;
  moveToCartFromSaved: (item: CartItem) => Promise<void>;
  cartTotalCount: number;
  cartSubtotal: number;
  cartDiscount: number;
  cartCouponDiscount: number;
  cartTax: number;
  cartShipping: number;
  cartGrandTotal: number;

  // Wishlist
  wishlist: Product[];
  refreshWishlist: () => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  removeFromWishlist: (productId: string) => void;

  // Compare
  comparedProducts: Product[];
  addToCompare: (product: Product) => void;
  removeFromCompare: (productId: string) => void;
  isInCompare: (productId: string) => boolean;
  clearCompare: () => void;

  // Coupons
  appliedCoupon: Coupon | null;
  applyCoupon: (code: string) => { success: boolean; message: string };
  removeCoupon: () => void;
  couponsList: Coupon[];
  refreshCoupons: () => Promise<void>;

  // Addresses
  addresses: Address[];
  addressesLoading: boolean;
  refreshAddresses: () => Promise<void>;
  addAddress: (address: Omit<Address, 'id'> & { country?: string }) => Promise<boolean>;
  updateAddress: (address: Address) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  selectedAddressId: string;
  setSelectedAddressId: (id: string) => void;

  // Orders
  orders: Order[];
  ordersLoading: boolean;
  orderStatusOptions: OrderStatusOption[];
  refreshOrders: () => Promise<void>;
  placeOrder: (
  speed: 'Standard' | 'Express' | 'Scheduled',
  paymentMethod: string,
  backendSummary?: {
    subtotal_amount: number;
    product_discount: number;
    coupon_code: string | null;
    coupon_discount: number;
    shipping_fee: number;
    tax_amount: number;
    total_amount: number;
  },
  transactionRef?: string
) => Promise<Order | null>;
  cancelOrder: (orderId: string) => Promise<void>;
  returnOrder: (orderId: string) => void;
  adminUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;

  // Notifications
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  refreshNotifications: () => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;

  // User & Profile
  userProfile: UserProfile;
  updateProfile: (profile: Partial<UserProfile>) => void;

  // Search & Global Filters
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  recentSearches: RecentSearchItem[];
  addRecentSearch: (query: string, category?: string) => Promise<void>;
  removeRecentSearchItem: (searchId: number) => Promise<void>;
  clearRecentSearches: () => Promise<void>;
  selectedCategorySlug: string | null;
  setSelectedCategorySlug: (slug: string | null) => void;

  // Toasts
  toasts: Toast[];
  showToast: (title: string, message: string, type?: 'success' | 'info' | 'error') => void;
  removeToast: (id: string) => void;

  // Theme & Currency
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currency: 'INR' | 'USD';
  toggleCurrency: () => void;
  formatPrice: (amount: number) => string;

  // Category CRUD
  adminAddCategory: (
    category: Omit<Category, 'id'>,
    extraPayload?: Partial<CategoryInsertPayload>
  ) => Promise<{ success: boolean; message: string; category?: Category }>;
  adminUpdateCategory: (
    category: Category,
    extraPayload?: Partial<CategoryUpdatePayload>
  ) => Promise<{ success: boolean; message: string }>;
  adminDeleteCategory: (
    id: string,
    extraPayload?: Partial<CategoryDeletePayload>
  ) => Promise<{ success: boolean; message: string }>;

  // Subcategory CRUD
  subcategoriesLoading: boolean;
  refreshSubcategories: (params: SubcategorySearchParams) => Promise<void>;
  adminAddSubcategory: (
    payload: SubcategoryInsertPayload,
    displayMeta?: { categoryName?: string; description?: string }
  ) => Promise<{ success: boolean; message: string; subcategory?: Subcategory }>;
  adminUpdateSubcategory: (
    payload: SubcategoryUpdatePayload,
    displaySubcategory?: Subcategory
  ) => Promise<{ success: boolean; message: string }>;
  adminDeleteSubcategory: (
    payload: SubcategoryDeletePayload
  ) => Promise<{ success: boolean; message: string }>;

  // Brand CRUD
  adminAddBrand: (
    payload: BrandInsertPayload
  ) => Promise<{ success: boolean; message: string; brand?: Brand }>;
  adminUpdateBrand: (
    payload: BrandUpdatePayload
  ) => Promise<{ success: boolean; message: string }>;
  adminDeleteBrand: (
    payload: BrandDeletePayload
  ) => Promise<{ success: boolean; message: string }>;
  brandsLoading: boolean;
  refreshBrands: (
    companyCode: string,
    locationCode: string,
    searchTerm?: string
  ) => Promise<void>;

  // Coupon CRUD
  adminAddCoupon: (coupon: Coupon) => Promise<void>;
  adminUpdateCoupon: (coupon: Coupon) => Promise<void>;
  adminToggleCoupon: (code: string) => Promise<void>;
  adminDeleteCoupon: (code: string) => Promise<void>;

  // Hero Banner (Get, Insert & Delete only)
  adminAddBanner: (
    payload: InsertHeroBannerPayload
  ) => Promise<{ success: boolean; message: string; banner?: BannerSlide }>;
  adminDeleteBanner: (
    payload: DeleteHeroBannerPayload
  ) => Promise<{ success: boolean; message: string }>;

  adminUpdateUserStatus: (userId: string, status: 'Active' | 'Close') => void;
  adminUpdateUserTier: (
    userId: string,
    tier: 'Diamond VIP' | 'Gold' | 'Standard'
  ) => void;
  adminReviews: Review[];
  adminModerateReview: (
    id: string,
    status: 'Approved' | 'Pending' | 'Hidden',
    reply?: string
  ) => void;
  adminDeleteReview: (id: string) => void;
  returnRequests: ReturnRequest[];
  adminUpdateReturnStatus: (id: string, status: ReturnRequest['status']) => void;
  transactions: PaymentTransaction[];
  deliveryCarriers: DeliveryCarrier[];
  refreshDeliveryCarriers: () => Promise<void>;
  adminAddCarrier: (carrier: Omit<DeliveryCarrier, 'id'>) => Promise<void>;
  adminUpdateCarrier: (carrier: DeliveryCarrier) => Promise<void>;
  adminDeleteCarrier: (id: string) => Promise<void>;
  adminToggleCarrierStatus: (id: string) => Promise<void>;
  offerCampaigns: OfferCampaign[];
  adminAddOfferCampaign: (campaign: Omit<OfferCampaign, 'id'>) => void;
  adminToggleOfferCampaign: (id: string) => void;
  storeSettings: StoreSettings;
  adminUpdateStoreSettings: (settings: StoreSettings) => void;

  // Product Gallery
  adminAddProductGallery: (
    payload: ProductGalleryInsertPayload
  ) => Promise<{ success: boolean; message: string; imageUrl?: string }>;
  adminUpdateProductGallery: (
    payload: ProductGalleryUpdatePayload & { product_id: string; index: number }
  ) => Promise<{ success: boolean; message: string; imageUrl?: string }>;
  adminDeleteProductGallery: (
    payload: ProductGalleryDeletePayload & { product_id: string; index: number }
  ) => Promise<{ success: boolean; message: string }>;
  adminSearchProductGallery: (
    payload: ProductGallerySearchPayload,
    options?: { silent?: boolean }
  ) => Promise<{ success: boolean; message: string; rows: ProductGalleryRow[] }>;

  // Product Highlights
  adminAddProductHighlight: (
    payload: ProductHighlightInsertPayload
  ) => Promise<{ success: boolean; message: string }>;
  adminUpdateProductHighlight: (
    payload: ProductHighlightUpdatePayload & { product_id?: string }
  ) => Promise<{ success: boolean; message: string }>;
  adminDeleteProductHighlight: (
    payload: ProductHighlightDeletePayload
  ) => Promise<{ success: boolean; message: string }>;
  adminSearchProductHighlights: (
    payload: ProductHighlightSearchPayload,
    options?: { silent?: boolean }
  ) => Promise<{ success: boolean; message: string; rows: ProductHighlightRow[] }>;

  // Product Colors
  adminAddProductColor: (
    payload: ProductColorInsertPayload
  ) => Promise<{ success: boolean; message: string }>;
  adminUpdateProductColor: (
    payload: ProductColorUpdatePayload
  ) => Promise<{ success: boolean; message: string }>;
  adminDeleteProductColor: (
    payload: ProductColorDeletePayload
  ) => Promise<{ success: boolean; message: string }>;
  adminSearchProductColors: (
    payload: ProductColorSearchPayload,
    options?: { silent?: boolean }
  ) => Promise<{ success: boolean; message: string; rows: ProductColorRow[] }>;

  // Product Measurement
  adminAddProductVariant: (
    payload: ProductVariantInsertPayload
  ) => Promise<{ success: boolean; message: string }>;
  adminUpdateProductVariant: (
    payload: ProductVariantUpdatePayload
  ) => Promise<{ success: boolean; message: string }>;
  adminDeleteProductVariant: (
    payload: ProductVariantDeletePayload
  ) => Promise<{ success: boolean; message: string }>;
  adminSearchProductVariants: (
    payload: ProductVariantSearchPayload,
    options?: { silent?: boolean }
  ) => Promise<{ success: boolean; message: string; rows: ProductVariantRow[] }>;
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

const DEFAULT_ADDRESSES: Address[] = [
  {
    id: 'addr-default',
    name: 'Vikramaditya Roy',
    phone: '+91 98201 54321',
    addressLine: 'Penthouse 1802, The Imperial Towers',
    locality: 'Altamount Road, Cumballa Hill',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400026',
    type: 'Home',
    isDefault: true,
  },
  {
    id: 'addr-work',
    name: 'Vikramaditya Roy',
    phone: '+91 98201 54321',
    addressLine: 'Floor 14, One World Center, Tower 2',
    locality: 'Senapati Bapat Marg, Lower Parel',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400013',
    type: 'Work',
    isDefault: false,
  },
];

const GUEST_USER_FALLBACK: UserProfile = {
  name: 'Guest Shopper',
  email: 'guest@yjk.in',
  phone: '',
  avatar:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
  memberSince: 'Visitor',
  tier: 'Standard',
  role: 'customer',
};

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation & Direct Buy Again / Buy Now State
  const [activeRoute, setActiveRoute] = useState<string>('home');
  const [routeParams, setRouteParams] = useState<Record<string, string>>({});
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);

  const navigate = (route: string, params: Record<string, string> = {}) => {
    if (route !== 'checkout') {
      setBuyNowItem(null);
    }
    setActiveRoute(route);
    setRouteParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      window.location.hash = route;
    } catch {
      // ignore in iframe
    }
  };

  const startBuyNow = (item: CartItem) => {
    setBuyNowItem(item);
    navigate('checkout');
  };

  const clearBuyNowItem = () => {
    setBuyNowItem(null);
  };

  // Registered Users & Authentication
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUser[]>(() => {
    try {
      const saved = localStorage.getItem('yjk_users_db');
      return saved ? JSON.parse(saved) : initialRegisteredUsers;
    } catch {
      return initialRegisteredUsers;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yjk_users_db', JSON.stringify(registeredUsers));
    } catch {
      // ignore
    }
  }, [registeredUsers]);

  const [authUser, setAuthUser] = useState<RegisteredUser | null>(() => {
    try {
      const savedSession = localStorage.getItem('yjk_auth_session');
      if (savedSession === 'null') return null;
      return savedSession ? JSON.parse(savedSession) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yjk_auth_session', JSON.stringify(authUser));
    } catch {
      // ignore
    }
  }, [authUser]);

  const isAuthenticated = Boolean(authUser);
  const isAdmin = authUser?.role === 'admin';

  // Store Settings
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => {
    try {
      const saved = localStorage.getItem('yjk_store_settings');
      return saved ? JSON.parse(saved) : defaultStoreSettings;
    } catch {
      return defaultStoreSettings;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yjk_store_settings', JSON.stringify(storeSettings));
    } catch {
      // ignore
    }
  }, [storeSettings]);

// Hydrate store settings + INSERT_CONFIG from SQL Server on app startup
  // useEffect(() => {
  //   let active = true;
  //   getStoreSettingsApi()
  //     .then((saved) => {
  //       if (!active || !saved) return;
  //       setStoreSettings((prev) => ({
  //         ...prev,
  //         ...saved,
  //       }));
  //     })
  //     .catch((err) => {
  //       console.error('Failed to hydrate store settings on startup:', err);
  //     });
  //   return () => {
  //     active = false;
  //   };
  // }, []);

  // Hydrate store settings + INSERT_CONFIG from SQL Server on app startup
  useEffect(() => {
    let active = true;
    const initCompany = INSERT_CONFIG.company_code || 'YJKT';
    const initLocation = INSERT_CONFIG.location_code || 'PON001';

    getStoreSettingsApi(initCompany, initLocation)
      .then((saved) => {
        if (!active || !saved) return;
        setStoreSettings((prev) => ({
          ...prev,
          ...saved,
          storeName: saved.storeName || prev.storeName,
          paymentQrUrl: saved.paymentQrUrl || prev.paymentQrUrl || '',
          companyLogo: saved.companyLogo || (prev as { companyLogo?: string }).companyLogo || '',
          companyDescription:
            saved.companyDescription ||
            (prev as { companyDescription?: string }).companyDescription ||
            '',
        }));
      })
      .catch((err) => {
        console.error('Failed to hydrate store settings on startup:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync document title, favicon, and meta tags from backend storeSettings
  useEffect(() => {
    const branding = storeSettings as StoreSettings & {
      companyLogo?: string;
      companyDescription?: string;
    };

    const resolvedStoreName = (storeSettings?.storeName || '').trim() || 'YJK';
    const resolvedTitle = `${resolvedStoreName} | Grand Premium E-Commerce Platform`;
    const resolvedLogo = String(branding.companyLogo || '').trim();
    const resolvedDesc = String(branding.companyDescription || '').trim();

    // 1. Update browser tab title
    document.title = resolvedTitle;

    // 2. Update OG & description meta tags if available from backend
    const ogTitleEl = document.getElementById('og-title') as HTMLMetaElement | null;
    if (ogTitleEl) ogTitleEl.content = resolvedTitle;

    if (resolvedDesc) {
      const descEl = document.getElementById('meta-description') as HTMLMetaElement | null;
      const ogDescEl = document.getElementById('og-description') as HTMLMetaElement | null;
      if (descEl) descEl.content = resolvedDesc;
      if (ogDescEl) ogDescEl.content = resolvedDesc;
    }

    // 3. Update Favicon & Apple Touch Icon
    let iconLink = document.getElementById('app-favicon') as HTMLLinkElement | null;
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.id = 'app-favicon';
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }

    let appleLink = document.getElementById('apple-touch-icon') as HTMLLinkElement | null;
    if (!appleLink) {
      appleLink = document.createElement('link');
      appleLink.id = 'apple-touch-icon';
      appleLink.rel = 'apple-touch-icon';
      document.head.appendChild(appleLink);
    }

    if (resolvedLogo) {
      const isJpeg =
        resolvedLogo.startsWith('data:image/jpeg') ||
        resolvedLogo.startsWith('data:image/jpg') ||
        /\.jpe?g(\?|$)/i.test(resolvedLogo);
      const isSvg =
        resolvedLogo.startsWith('data:image/svg+xml') || /\.svg(\?|$)/i.test(resolvedLogo);

      iconLink.type = isSvg ? 'image/svg+xml' : isJpeg ? 'image/jpeg' : 'image/png';
      iconLink.href = resolvedLogo;
      appleLink.href = resolvedLogo;
    } else {
      // Fallback letter icon when backend has no company_logo
      const initial = resolvedStoreName.charAt(0).toUpperCase() || 'Y';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#4338ca"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="32" font-weight="800">${initial}</text></svg>`;
      const svgUrl = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      iconLink.type = 'image/svg+xml';
      iconLink.href = svgUrl;
      appleLink.href = svgUrl;
    }
  }, [
    storeSettings?.storeName,
    (storeSettings as { companyLogo?: string })?.companyLogo,
    (storeSettings as { companyDescription?: string })?.companyDescription,
  ]);

  useEffect(() => {
  let active = true;
  getStoreSettingsApi(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code)
    .then((saved) => {
      if (!active || !saved) return;
      setStoreSettings((prev) => ({
        ...prev,
        ...saved,
      }));
    })
    .catch((err) => {
      console.error('Failed to hydrate store settings on startup:', err);
    });
  return () => {
    active = false;
  };
}, []);

  const activeCompanyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string; company_code?: string })
      .userCompanyCode ||
    (storeSettings as { companyCode?: string; company_code?: string }).companyCode ||
    (storeSettings as { company_code?: string }).company_code ||
    INSERT_CONFIG.company_code;

  const activeLocationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string; location_code?: string })
      .userLocationCode ||
    (storeSettings as { locationCode?: string; location_code?: string }).locationCode ||
    (storeSettings as { location_code?: string }).location_code ||
    INSERT_CONFIG.location_code;

  // Products (Backend-driven)
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState<boolean>(true);

  const refreshProducts = async (
    companyCode = activeCompanyCode,
    locationCode = activeLocationCode,
    searchTerm = ''
  ) => {
    setProductsLoading(true);
    try {
      const list = await searchProductsAdmin({
        searchText: searchTerm,
        company_code: companyCode,
        location_code: locationCode,
      });
      setAllProducts(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Error fetching products:', err);
      setAllProducts([]);
    } finally {
      setProductsLoading(false);
    }
  };

  // Products
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    refreshProducts(activeCompanyCode, activeLocationCode);
  }, [activeCompanyCode, activeLocationCode]);

  const adminAddProduct = async (
    payload: ProductInsertPayload
  ): Promise<{ success: boolean; message: string; productId?: string }> => {
    const result = await insertProductApi(payload);

    if (!result.success) {
      showToast('Product Insert Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    await refreshProducts(
      payload.company_code || activeCompanyCode,
      payload.location_code || activeLocationCode
    );
    showToast('Catalog Updated', result.message, 'success');
    return { success: true, message: result.message, productId: result.productId };
  };

  const adminUpdateProduct = async (
    payload: ProductUpdatePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await updateProductApi(payload);

    if (!result.success) {
      showToast('Product Update Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    await refreshProducts(
      payload.company_code || activeCompanyCode,
      payload.location_code || activeLocationCode
    );
    showToast('Product Updated', result.message, 'success');
    return { success: true, message: result.message };
  };

  const adminDeleteProduct = async (
    payload: ProductDeletePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await deleteProductApi(payload);

    if (!result.success) {
      showToast('Product Delete Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    await refreshProducts(
      payload.company_code || activeCompanyCode,
      payload.location_code || activeLocationCode
    );
    showToast('Product Removed', result.message, 'info');
    return { success: true, message: result.message };
  };

  // Categories (Backend-driven)
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);

  const refreshCategories = async (
    companyCode = activeCompanyCode,
    locationCode = activeLocationCode
  ) => {
    setCategoriesLoading(true);
    try {
      const apiCategories = await getCategoriesMasterApi(companyCode, locationCode);
      setCategoriesList(Array.isArray(apiCategories) ? apiCategories : []);
    } catch (err) {
      console.error('Error fetching categories:', err);
      setCategoriesList([]);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const searchCategories = async (params: {
    Item_Category_Name: string;
    company_code: string;
    location_code: string;
  }): Promise<Category[]> => {
    return searchCategoriesApi(params);
  };

  // Categories
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    refreshCategories(activeCompanyCode, activeLocationCode);
  }, [activeCompanyCode, activeLocationCode]);

  // Subcategories
  const [subcategoriesList, setSubcategoriesList] = useState<Subcategory[]>(() => {
    try {
      const saved = localStorage.getItem('aura_subcategories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('aura_subcategories', JSON.stringify(subcategoriesList));
    } catch {
      // ignore
    }
  }, [subcategoriesList]);

  // Brands (Backend-driven)
  const [brandsList, setBrandsList] = useState<Brand[]>([]);
  const [brandsLoading, setBrandsLoading] = useState<boolean>(false);

  const refreshBrands = async (
    companyCode: string,
    locationCode: string,
    searchTerm = ''
  ) => {
    setBrandsLoading(true);
    try {
      const list = await searchBrandsApi({
        brand_name: searchTerm,
        company_code: companyCode,
        location_code: locationCode,
      });
      setBrandsList(Array.isArray(list) ? list : []);
    } finally {
      setBrandsLoading(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('yjk_brands', JSON.stringify(brandsList));
    } catch {
      // ignore
    }
  }, [brandsList]);

  // Hero Banners (Backend-driven: Get, Insert & Delete only)
  const [bannersList, setBannersList] = useState<BannerSlide[]>([]);
  const [bannersLoading, setBannersLoading] = useState<boolean>(false);

  const refreshBanners = async (
    companyCode = activeCompanyCode,
    locationCode = activeLocationCode
  ) => {
    setBannersLoading(true);
    try {
      const list = await getHeroBannersApi({
        company_code: companyCode,
        location_code: locationCode,
      });
      setBannersList(Array.isArray(list) ? (list as unknown as BannerSlide[]) : []);
    } catch (err) {
      console.error('Error fetching hero banners:', err);
      setBannersList([]);
    } finally {
      setBannersLoading(false);
    }
  };

  // Banners
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    refreshBanners(activeCompanyCode, activeLocationCode);
  }, [activeCompanyCode, activeLocationCode]);

  const adminAddBanner = async (
    payload: InsertHeroBannerPayload
  ): Promise<{ success: boolean; message: string; banner?: BannerSlide }> => {
    const targetCompany = payload.company_code || activeCompanyCode;
    const targetLocation = payload.location_code || activeLocationCode;

    const result = await insertHeroBannerApi({
      ...payload,
      company_code: targetCompany,
      location_code: targetLocation,
    });

    if (!result.success) {
      showToast('Banner Insert Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    await refreshBanners(targetCompany, targetLocation);
    showToast('Banner Published', result.message, 'success');
    return {
      success: true,
      message: result.message,
      banner: result.banner as unknown as BannerSlide,
    };
  };

  const adminDeleteBanner = async (
    payload: DeleteHeroBannerPayload
  ): Promise<{ success: boolean; message: string }> => {
    const targetCompany = payload.company_code || activeCompanyCode;
    const targetLocation = payload.location_code || activeLocationCode;

    const result = await deleteHeroBannerApi({
      ...payload,
      company_code: targetCompany,
      location_code: targetLocation,
    });

    if (!result.success) {
      showToast('Banner Delete Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    await refreshBanners(targetCompany, targetLocation);
    showToast('Banner Removed', result.message, 'info');
    return { success: true, message: result.message };
  };

  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const addRecentlyViewed = (product: Product) => {
    if (!product?.id) return;

    // Always update local state for both guests and signed-in users
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((p) => p.id !== product.id);
      return [product, ...filtered].slice(0, 10);
    });

    // Do NOT trigger backend insert if the user is not logged in
    if (!isAuthenticated || !authUser?.id) return;

    const priceToSave = Number(product.price || product.originalPrice || 0);
    if (priceToSave <= 0) return;

    insertWishlistItemApi({
      product_id: product.id,
      user_id: authUser.id,
      Type: 'RECENTLY_VIEWED',
      added_price: priceToSave,
      company_code: activeCompanyCode,
      location_code: activeLocationCode,
      created_by: authUser.id,
      created_date: new Date().toISOString(),
    }).catch((err) => {
      console.error('Failed to record recently viewed item:', err);
    });
  };

// Recently Viewed
  useEffect(() => {
    if (!isAuthenticated || !authUser?.id || !activeCompanyCode || !activeLocationCode) {
      setRecentlyViewed([]);
      return;
    }

    let isMounted = true;
    const loadRecentlyViewed = async () => {
      try {
        const list = await fetchRecentlyViewedProducts(
          authUser.id,
          activeCompanyCode,
          activeLocationCode
        );
        if (isMounted) {
          setRecentlyViewed(list);
        }
      } catch (err) {
        console.error('Failed to load recently viewed products:', err);
      }
    };

    loadRecentlyViewed();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, authUser?.id, activeCompanyCode, activeLocationCode]);

  // Cart (Backend-synced when authenticated, empty when unauthenticated)
  const [cart, setCart] = useState<CartItem[]>([]);
  const [savedForLater, setSavedForLater] = useState<CartItem[]>([]);

  const loadUserCart = async () => {
    if (!isAuthenticated || !authUser?.id) {
      setCart([]);
      setSavedForLater([]);
      return;
    }
    try {
      const rows = await fetchUserCartApi({
        user_id: authUser.id,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });

      const activeItems: CartItem[] = [];
      const savedItems: CartItem[] = [];

      for (const row of rows) {
        const matchedProduct = allProducts.find(
          (p) => p.id.toLowerCase() === String(row.product_id || '').trim().toLowerCase()
        );
        if (!matchedProduct) continue;

        const backendPrice = Number(row.discounted_price);
        const backendMrp = Number(row.MRP_price);
        const backendDiscount = Number(row.discount_Percentage);

        const mapped: CartItem = {
          cartItemId: Number(row.cart_item_id),
          product: {
            ...matchedProduct,
            price: Number.isFinite(backendPrice) && backendPrice > 0 ? backendPrice : matchedProduct.price,
            originalPrice: Number.isFinite(backendMrp) && backendMrp > 0 ? backendMrp : matchedProduct.originalPrice,
            discount: Number.isFinite(backendDiscount) ? backendDiscount : matchedProduct.discount,
          },
          quantity: Number(row.product_quantity) || 1,
          selectedColor: row.selected_color || undefined,
          selectedSize: row.selected_size || undefined,
          selectedStorage: row.selected_storage || undefined,
        };

        if (row.is_saved_for_later === true || row.is_saved_for_later === 1) {
          savedItems.push(mapped);
        } else {
          activeItems.push(mapped);
        }
      }

      setCart(activeItems);
      setSavedForLater(savedItems);
    } catch (err) {
      console.error('Failed to load cart from backend:', err);
    }
  };

  useEffect(() => {
    if (
      isAuthenticated &&
      authUser?.id &&
      allProducts.length > 0 &&
      activeCompanyCode &&
      activeLocationCode
    ) {
      loadUserCart();
    } else if (!isAuthenticated) {
      setCart([]);
      setSavedForLater([]);
    }
  }, [isAuthenticated, authUser?.id, allProducts.length, activeCompanyCode, activeLocationCode]);

  useEffect(() => {
    try {
      localStorage.setItem('yjk_cart', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const addToCart = async (
    product: Product,
    quantity = 1,
    color?: string,
    size?: string,
    storage?: string
  ) => {
    const finalColor = color || product.colors?.[0]?.name || '';
    const finalSize = size || product.sizes?.[0] || '';
    const finalStorage = storage || product.storage?.[0] || '';

    const existing = cart.find(
      (item) =>
        item.product.id === product.id &&
        (item.selectedColor || '') === finalColor &&
        (item.selectedSize || '') === finalSize &&
        (item.selectedStorage || '') === finalStorage
    );

    if (isAuthenticated && authUser?.id) {
      try {
        if (existing?.cartItemId) {
          await updateCartItemApi({
            cart_item_id: existing.cartItemId,
            user_id: authUser.id,
            product_id: product.id,
            product_quantity: existing.quantity + quantity,
            selected_color: finalColor,
            selected_size: finalSize,
            selected_storage: finalStorage,
            is_saved_for_later: 0,
            company_code: activeCompanyCode,
            location_code: activeLocationCode,
            modified_by: authUser.id,
          });
        } else {
          await insertCartItemApi({
            user_id: authUser.id,
            product_id: product.id,
            product_quantity: quantity,
            selected_color: finalColor,
            selected_size: finalSize,
            selected_storage: finalStorage,
            is_saved_for_later: 0,
            company_code: activeCompanyCode,
            location_code: activeLocationCode,
            created_by: authUser.id,
          });
        }
        await loadUserCart();
        showToast('Added to Cart', `${product.title.slice(0, 32)}... added to your bag`, 'success');
        return;
      } catch (err) {
        console.error('Error saving cart item:', err);
        showToast('Cart Error', 'Could not save item to your cart', 'error');
        return;
      }
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          (item.selectedColor || '') === finalColor &&
          (item.selectedSize || '') === finalSize &&
          (item.selectedStorage || '') === finalStorage
      );
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
        };
        return updated;
      }
      return [
        ...prev,
        {
          product,
          quantity,
          selectedColor: finalColor || undefined,
          selectedSize: finalSize || undefined,
          selectedStorage: finalStorage || undefined,
        },
      ];
    });
    showToast('Added to Cart', `${product.title.slice(0, 32)}... added to your bag`, 'success');
  };

  const removeFromCart = async (productId: string) => {
    const target = cart.find((item) => item.product.id === productId);
    if (isAuthenticated && authUser?.id && target?.cartItemId) {
      try {
        await deleteCartItemApi({
          cart_item_id: target.cartItemId,
          company_code: activeCompanyCode,
          location_code: activeLocationCode,
        });
        await loadUserCart();
        showToast('Removed from Cart', 'Item removed from your shopping bag', 'info');
        return;
      } catch (err) {
        console.error('Error deleting cart item:', err);
      }
    }
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
    showToast('Removed from Cart', 'Item removed from your shopping bag', 'info');
  };

  const updateQuantity = async (productId: string, quantity: number) => {
    if (quantity <= 0) {
      await removeFromCart(productId);
      return;
    }
    const target = cart.find((item) => item.product.id === productId);
    if (isAuthenticated && authUser?.id && target?.cartItemId) {
      try {
        await updateCartItemApi({
          cart_item_id: target.cartItemId,
          user_id: authUser.id,
          product_id: target.product.id,
          product_quantity: quantity,
          selected_color: target.selectedColor || '',
          selected_size: target.selectedSize || '',
          selected_storage: target.selectedStorage || '',
          is_saved_for_later: 0,
          company_code: activeCompanyCode,
          location_code: activeLocationCode,
          modified_by: authUser.id,
        });
        await loadUserCart();
        return;
      } catch (err) {
        console.error('Error updating cart quantity:', err);
      }
    }
    setCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity } : item))
    );
  };

  const clearCart = async () => {
    if (isAuthenticated && authUser?.id) {
      try {
        await Promise.all(
          cart
            .filter((item) => item.cartItemId)
            .map((item) =>
              deleteCartItemApi({
                cart_item_id: item.cartItemId!,
                company_code: activeCompanyCode,
                location_code: activeLocationCode,
              })
            )
        );
      } catch (err) {
        console.error('Error clearing cart:', err);
      }
    }
    setCart([]);
  };

  const saveForLater = async (productId: string) => {
    const item = cart.find((i) => i.product.id === productId);
    if (!item) return;

    if (isAuthenticated && authUser?.id && item.cartItemId) {
      try {
        await updateCartItemApi({
          cart_item_id: item.cartItemId,
          user_id: authUser.id,
          product_id: item.product.id,
          product_quantity: item.quantity,
          selected_color: item.selectedColor || '',
          selected_size: item.selectedSize || '',
          selected_storage: item.selectedStorage || '',
          is_saved_for_later: 1,
          company_code: activeCompanyCode,
          location_code: activeLocationCode,
          modified_by: authUser.id,
        });
        await loadUserCart();
        showToast('Saved for Later', 'Moved to saved items', 'info');
        return;
      } catch (err) {
        console.error('Error saving item for later:', err);
      }
    }
    setSavedForLater((prev) => [...prev, item]);
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
    showToast('Saved for Later', 'Moved to saved items', 'info');
  };

  const moveToCartFromSaved = async (item: CartItem) => {
    if (isAuthenticated && authUser?.id && item.cartItemId) {
      try {
        await updateCartItemApi({
          cart_item_id: item.cartItemId,
          user_id: authUser.id,
          product_id: item.product.id,
          product_quantity: item.quantity,
          selected_color: item.selectedColor || '',
          selected_size: item.selectedSize || '',
          selected_storage: item.selectedStorage || '',
          is_saved_for_later: 0,
          company_code: activeCompanyCode,
          location_code: activeLocationCode,
          modified_by: authUser.id,
        });
        await loadUserCart();
        showToast('Restored to Cart', 'Item returned to shopping cart', 'success');
        return;
      } catch (err) {
        console.error('Error moving saved item to cart:', err);
      }
    }
    setSavedForLater((prev) => prev.filter((i) => i.product.id !== item.product.id));
    setCart((prev) => [...prev, item]);
    showToast('Restored to Cart', 'Item returned to shopping cart', 'success');
  };

  // Coupons (Backend-driven)
  const [couponsList, setCouponsList] = useState<Coupon[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  const refreshCoupons = async () => {
    try {
      const apiCoupons = await fetchAllCouponsApi(activeCompanyCode, activeLocationCode);
      setCouponsList(Array.isArray(apiCoupons) ? apiCoupons : []);
    } catch (err) {
      console.error('Error fetching coupons:', err);
      setCouponsList([]);
    }
  };

  // Coupons
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    refreshCoupons();
  }, [activeCompanyCode, activeLocationCode]);

  const applyCoupon = (code: string) => {
    const found = couponsList.find(
      (c) => c.code.toUpperCase() === code.trim().toUpperCase() && c.active !== false
    );
    if (!found) {
      showToast('Invalid Coupon', `Code "${code}" is not valid or currently paused`, 'error');
      return { success: false, message: 'Invalid or expired promotional coupon code.' };
    }
    setAppliedCoupon(found);
    showToast('Coupon Applied!', `${found.code} applied: ${found.title}`, 'success');
    return { success: true, message: `Applied ${found.code}` };
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    showToast('Coupon Removed', 'Promotional discount removed', 'info');
  };

  // Cart Totals Calculation using dynamic store settings
  const cartTotalCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce(
    (acc, item) => acc + item.product.originalPrice * item.quantity,
    0
  );
  const cartProductPriceSum = cart.reduce(
    (acc, item) => acc + item.product.price * item.quantity,
    0
  );
  const cartDiscount = cartSubtotal - cartProductPriceSum;

  let cartCouponDiscount = 0;
  if (appliedCoupon && cartProductPriceSum >= appliedCoupon.minSpend) {
    if (appliedCoupon.flatDiscount) {
      cartCouponDiscount = appliedCoupon.flatDiscount;
    } else if (appliedCoupon.discountPercent) {
      const calculated = (cartProductPriceSum * appliedCoupon.discountPercent) / 100;
      cartCouponDiscount = appliedCoupon.maxDiscount
        ? Math.min(calculated, appliedCoupon.maxDiscount)
        : calculated;
    }
  }

  const cartShipping = 0;
  const taxableAmount = Math.max(0, cartProductPriceSum - cartCouponDiscount);
  const cartTax = Math.round(taxableAmount * (storeSettings.gstRate / 100));
  const cartGrandTotal = taxableAmount + cartTax + cartShipping;

  // Wishlist
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [wishlistIdMap, setWishlistIdMap] = useState<Record<string, number>>({});

  const refreshWishlist = async () => {
    if (!isAuthenticated || !authUser?.id) {
      setWishlist([]);
      setWishlistIdMap({});
      return;
    }

    try {
      const res = await fetchWishlistItemsApi({
        user_id: authUser.id,
        Type: 'WISHLIST',
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });

      if (!res.success) return;

      const nextIdMap: Record<string, number> = {};
      const mapped: Product[] = res.rows.map((row, idx) => {
        const id = String(row.product_id || row.Item_code || `WISH-${idx + 1}`).trim();
        const wId = Number(row.wishlist_id ?? row.Wishlist_id ?? 0);
        if (wId > 0) {
          nextIdMap[id.toLowerCase()] = wId;
        }

        const existing = allProducts.find(
          (p) => p.id.toLowerCase() === id.toLowerCase()
        );
        if (existing) return existing;

        const price = Number(row.Item_std_sales_price ?? row.added_price) || 0;
        const mrp = Number(row.MRP_Price) || price;
        return {
          id,
          title: String(row.Item_name || id).trim(),
          brand: String(row.brand_name || '').trim(),
          category: String(row.item_category || '').trim(),
          subcategory: '',
          price,
          originalPrice: mrp,
          discount: Number(row.discount_Percentage) || 0,
          rating: 4.8,
          reviewsCount: 0,
          inStock: true,
          stockCount: 1,
          isBestSeller: Boolean(row.is_best_seller),
          isNewArrival: Boolean(row.is_new_arrival),
          isLimitedOffer: Boolean(row.is_limited_offer),
          freeDelivery: Boolean(row.free_delivery),
          deliveryEstimate: String(row.delivery_estimate || '').trim(),
          image: typeof row.item_images === 'string' ? row.item_images : '',
          gallery: [],
          description: String(row.product_description || '').trim(),
          highlights: [],
          specs: {},
          tags: [],
        };
      });

      setWishlistIdMap(nextIdMap);
      setWishlist(mapped);
    } catch (err) {
      console.error('Failed to load wishlist:', err);
    }
  };

  // Wishlist
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    refreshWishlist();
  }, [isAuthenticated, authUser?.id, activeCompanyCode, activeLocationCode]);

  const toggleWishlist = async (product: Product) => {
    const prodKey = String(product.id).trim().toLowerCase();
    const exists = wishlist.some((p) => String(p.id).trim().toLowerCase() === prodKey);

    if (exists) {
      if (isAuthenticated && authUser?.id) {
        let targetWishlistId = wishlistIdMap[prodKey];

        // If item was just added and wishlist_id isn't cached yet, fetch it once
        if (!targetWishlistId) {
          const latest = await fetchWishlistItemsApi({
            user_id: authUser.id,
            Type: 'WISHLIST',
            company_code: activeCompanyCode,
            location_code: activeLocationCode,
          });
          if (latest.success) {
            const matchedRow = latest.rows.find(
              (r) => String(r.product_id || r.Item_code || '').trim().toLowerCase() === prodKey
            );
            targetWishlistId = Number(matchedRow?.wishlist_id ?? matchedRow?.Wishlist_id ?? 0);
          }
        }

        if (targetWishlistId > 0) {
          const delRes = await deleteWishlistItemApi({
            wishlist_id: targetWishlistId,
            user_id: authUser.id,
            Type: 'WISHLIST',
            company_code: activeCompanyCode,
            location_code: activeLocationCode,
          });

          if (!delRes.success) {
            showToast('Remove Failed', delRes.message || 'Could not remove from wishlist', 'error');
            return;
          }
        }
      }

      setWishlist((prev) =>
        prev.filter((p) => String(p.id).trim().toLowerCase() !== prodKey)
      );
      setWishlistIdMap((prev) => {
        const next = { ...prev };
        delete next[prodKey];
        return next;
      });
      showToast('Removed from Wishlist', product.title.slice(0, 30) + '...', 'info');
      return;
    }

    setWishlist((prev) => [...prev, product]);
    showToast('Saved to Wishlist', product.title.slice(0, 30) + '...', 'success');
  };

  const isInWishlist = (productId: string) => wishlist.some((p) => p.id === productId);

  const removeFromWishlist = (productId: string) => {
    setWishlist((prev) => prev.filter((p) => p.id !== productId));
  };

  // Compare
  const [comparedProducts, setComparedProducts] = useState<Product[]>([]);

  const addToCompare = (product: Product) => {
    if (comparedProducts.length >= 4) {
      showToast('Compare Limit', 'You can compare a maximum of 4 products simultaneously', 'error');
      return;
    }
    if (comparedProducts.some((p) => p.id === product.id)) {
      removeFromCompare(product.id);
      return;
    }
    setComparedProducts((prev) => [...prev, product]);
    showToast('Added to Compare', `${product.title.slice(0, 24)} added to comparison`, 'info');
  };

  const removeFromCompare = (productId: string) => {
    setComparedProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  const isInCompare = (productId: string) =>
    comparedProducts.some((p) => p.id === productId);

  const clearCompare = () => setComparedProducts([]);

  // Addresses (Backend-driven via addressService)
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState<boolean>(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');

  const refreshAddresses = async () => {
    if (!isAuthenticated || !authUser?.id) {
      setAddresses([]);
      setSelectedAddressId('');
      setTheme('light');
      localStorage.removeItem('yjk_theme');
      return;
    }

    setAddressesLoading(true);
    try {
      const list = await fetchUserCustomerDetails(
        {
          company_code: activeCompanyCode,
          user_code: authUser.id,
          location_code: activeLocationCode,
        },
        authUser.phone || ''
      );

      setAddresses(list);
      setSelectedAddressId((prevId) => {
        if (prevId && list.some((a) => a.id === prevId)) return prevId;
        const defaultAddr = list.find((a) => a.isDefault) || list[0];
        return defaultAddr ? defaultAddr.id : '';
      });
    } catch (err) {
      console.error('Error fetching saved addresses:', err);
      setAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  };

  // Addresses
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    refreshAddresses();
  }, [isAuthenticated, authUser?.id, activeCompanyCode, activeLocationCode]);

  const addAddress = async (
    newAddr: Omit<Address, 'id'> & { country?: string }
  ): Promise<boolean> => {
    if (!isAuthenticated || !authUser?.id) {
      showToast('Sign In Required', 'Please sign in to save a delivery address', 'error');
      return false;
    }

    try {
      const formattedArea = newAddr.pincode
        ? `${newAddr.city.trim()} - ${newAddr.pincode.trim()}`
        : newAddr.city.trim();

      await createCustomerAddressLink({
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        user_code: authUser.id,
        customer_name: newAddr.name.trim(),
        customer_addr_1: newAddr.addressLine.trim(),
        customer_addr_2: (newAddr.locality || '').trim(),
        customer_area: formattedArea,
        customer_state: (newAddr.state || '').trim(),
        customer_country: (newAddr.country || 'India').trim(),
        office_type: newAddr.type || 'Home',
        created_by: authUser.id,
      });

      await refreshAddresses();
      showToast('Address Saved', 'New delivery destination registered', 'success');
      return true;
    } catch (err) {
      console.error('Error saving address:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save address', 'error');
      return false;
    }
  };

  const updateAddress = (updated: Address) => {
    setAddresses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    showToast('Address Updated', 'Delivery details updated successfully', 'success');
  };

  const deleteAddress = (id: string) => {
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('Address Removed', 'Saved address deleted', 'info');
  };

  const setDefaultAddress = (id: string) => {
    setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
    setSelectedAddressId(id);
  };

 // Orders & Transactions (Backend-driven)
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);
  const [orderStatusOptions, setOrderStatusOptions] = useState<OrderStatusOption[]>([]);

  // useEffect(() => {
  //   if (!activeCompanyCode) return;

  //   let isMounted = true;
  //   fetchOrderStatusMaster(activeCompanyCode)
  //     .then((list) => {
  //       if (isMounted) setOrderStatusOptions(list);
  //     })
  //     .catch((err) => {
  //       console.error('Failed to load order status master:', err);
  //     });

  //   return () => {
  //     isMounted = false;
  //   };
  // }, [activeCompanyCode]);

  const buildTrackingSteps = (
    status: OrderStatus,
    orderDateStr: string,
    paymentMethod: string,
    estimatedDelivery: string,
    modifiedDateStr?: string
  ) => {
    const baseSteps = [
      {
        status: 'Order Placed',
        date: orderDateStr,
        completed: true,
        description: `Order authorized via ${paymentMethod || 'Online Payment'}.`,
      },
      {
        status: 'Confirmed & Payment Verified',
        date: orderDateStr,
        completed: ['Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered'].includes(status),
        description: 'Order verified by YJK security engine.',
      },
      {
        status: 'Packing at Hub',
        date: 'Hub Processing',
        completed: ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'].includes(status),
        description: 'Item reservation and tamper-evident packaging.',
      },
      {
        status: 'Shipped',
        date: 'In Transit',
        completed: ['Shipped', 'Out for Delivery', 'Delivered'].includes(status),
        description: 'Dispatched via insured logistics carrier.',
      },
      {
        status: 'Out for Delivery',
        date: estimatedDelivery || 'Scheduled',
        completed: ['Out for Delivery', 'Delivered'].includes(status),
        description: 'Courier partner is on the way to your address.',
      },
      {
        status: 'Delivered',
        date: estimatedDelivery || 'Completed',
        completed: status === 'Delivered',
        description: 'Digital OTP verification completed at doorstep.',
      },
    ];

    if (
      status === 'Cancelled' ||
      status === 'Returned' ||
      status === 'Refunded' ||
      status === 'Replaced'
    ) {
      baseSteps.push({
        status: `Order ${status}`,
        date: modifiedDateStr || 'Updated',
        completed: true,
        description:
          status === 'Cancelled'
            ? 'Order cancelled. Refund initiated to original payment source.'
            : status === 'Replaced'
              ? 'Replacement item delivered and request closed.'
              : `Order marked as ${status}.`,
      });
    }

    return baseSteps;
  };

  const refreshOrders = async () => {
    if (!isAuthenticated || !authUser?.id) {
      setOrders([]);
      return;
    }

    setOrdersLoading(true);
    try {
      const res = await fetchAllOrdersApi({
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        user_id: isAdmin ? '' : authUser.id,
      });

      if (!res.success) return;
      const detailsByOrderId = new Map<string, Record<string, unknown>[]>();
      for (const d of res.details || []) {
        const oid = String(d.order_id || '').trim();
        if (!oid) continue;
        const arr = detailsByOrderId.get(oid) || [];
        arr.push(d);
        detailsByOrderId.set(oid, arr);
      }

      const mappedOrders: Order[] = (res.headers || []).map((h) => {
        const oid = String(h.order_id || '').trim();
        const rawDate = h.order_date ? String(h.order_date) : '';
        const formattedDate = rawDate ? rawDate.replace('T', ' ').slice(0, 16) : '';
        const modDate = h.modified_date ? String(h.modified_date).replace('T', ' ').slice(0, 16) : '';
        const status = (String(h.order_status || 'Order Placed').trim() || 'Order Placed') as OrderStatus;
        const paymentMethod = String(h.payment_method || '').trim();
        const estimatedDelivery = String(h.estimated_delivery || '').trim();

        const addrId = String(h.delivery_address_id || '').trim();
        const matchedAddr = addresses.find((a) => a.id === addrId);
        const deliveryAddress: Address = matchedAddr || {
          id: addrId,
          name: String(h.recipient_name || authUser.name || 'Customer').trim(),
          phone: String(h.recipient_phone || authUser.phone || '').trim(),
          addressLine: '',
          locality: '',
          city: '',
          state: '',
          pincode: '',
          type: 'Home',
          isDefault: false,
        };

        const rawItems = detailsByOrderId.get(oid) || [];
        const items: CartItem[] = rawItems.map((d) => {
          const pid = String(d.product_id || '').trim();
          const matchedProd = allProducts.find(
            (p) => p.id.toLowerCase() === pid.toLowerCase()
          );

          const sellingPrice = Number(d.unit_selling_price) || matchedProd?.price || 0;
          const origPrice = Number(d.unit_original_price) || matchedProd?.originalPrice || sellingPrice;

          return {
            product: matchedProd
              ? { ...matchedProd, price: sellingPrice, originalPrice: origPrice }
              : {
                  id: pid,
                  title: String(d.product_title || pid).trim(),
                  brand: String(d.brand_name || '').trim(),
                  category: '',
                  subcategory: '',
                  price: sellingPrice,
                  originalPrice: origPrice,
                  discount: 0,
                  rating: 4.8,
                  reviewsCount: 0,
                  inStock: true,
                  stockCount: 1,
                  image: '',
                  gallery: [],
                  description: '',
                  highlights: [],
                  specs: {},
                  tags: [],
                },
            quantity: Number(d.product_quantity) || 1,
            selectedColor: String(d.selected_color || '').trim() || undefined,
            selectedSize: String(d.selected_size || '').trim() || undefined,
            selectedStorage: String(d.selected_storage || '').trim() || undefined,
          };
        });

        const orderUserId = String(h.user_id || '').trim();
        const orderModifiedBy = String(h.modified_by || '').trim();
        const isCancelledByUser =
          h.is_cancelled_by_user === true ||
          h.is_cancelled_by_user === 1 ||
          (status.toLowerCase() === 'cancelled' &&
            ((orderUserId !== '' &&
              orderModifiedBy.toLowerCase() === orderUserId.toLowerCase()) ||
              orderModifiedBy.toLowerCase() === 'customer'));

        return {
          id: oid,
          orderNumber: String(h.order_number || oid).trim(),
          date: formattedDate,
          items,
          subtotal: Number(h.subtotal_amount) || 0,
          discount: Number(h.product_discount) || 0,
          couponDiscount: Number(h.coupon_discount) || 0,
          shipping: Number(h.shipping_fee) || 0,
          tax: Number(h.tax_amount) || 0,
          totalAmount: Number(h.total_amount) || 0,
          deliveryAddress,
          deliverySpeed: (String(h.delivery_speed || 'Standard').trim() as Order['deliverySpeed']),
          paymentMethod,
          paymentStatus: (String(h.payment_status || 'Pending').trim() as Order['paymentStatus']),
          status,
          estimatedDelivery,
          trackingSteps: buildTrackingSteps(
            status,
            formattedDate,
            paymentMethod,
            estimatedDelivery,
            modDate
          ),
          userId: orderUserId,
          modifiedBy: orderModifiedBy,
          isCancelledByUser,
        };
      });

      setOrders(mappedOrders);
    } catch (err) {
      console.error('Error fetching user orders:', err);
    } finally {
      setOrdersLoading(false);
    }
  };

  // Orders
  useEffect(() => {
    refreshOrders();
  }, [isAuthenticated, isAdmin, authUser?.id, activeCompanyCode, activeLocationCode, allProducts.length, addresses.length]);
  const [transactions, setTransactions] =
    useState<PaymentTransaction[]>(initialTransactions);

const placeOrder = async (
    speed: 'Standard' | 'Express' | 'Scheduled',
    paymentMethod: string,
    backendSummary?: {
      subtotal_amount: number;
      product_discount: number;
      coupon_code: string | null;
      coupon_discount: number;
      shipping_fee: number;
      tax_amount: number;
      total_amount: number;
    },
    transactionRef?: string
  ): Promise<Order | null> => {
    const isDirectBuyNow = Boolean(buyNowItem);
    const checkoutItems: CartItem[] = buyNowItem ? [buyNowItem] : cart;
    if (checkoutItems.length === 0) return null;

    const deliveryAddress =
      addresses.find((a) => a.id === selectedAddressId) || addresses[0];

    const currentYear = new Date().getFullYear();
    const companyPrefix = String(activeCompanyCode || '').trim().toUpperCase();
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const orderNumber = companyPrefix
      ? `${companyPrefix}-${currentYear}-${randomSuffix}`
      : `${currentYear}-${randomSuffix}`;
    const isCod = paymentMethod.toLowerCase().includes('cash');
    const nowIso = new Date().toISOString();
    const estimatedDelivery =
      speed === 'Express' ? 'Tomorrow by 1:00 PM' : 'In 2–3 Business Days';

    const directSubtotal = checkoutItems.reduce(
      (acc, item) => acc + item.product.originalPrice * item.quantity,
      0
    );
    const directSellingSum = checkoutItems.reduce(
      (acc, item) => acc + item.product.price * item.quantity,
      0
    );
    const directProductDiscount = Math.max(0, directSubtotal - directSellingSum);
    const directShipping = 0;
    const directTax = Math.round(directSellingSum * (storeSettings.gstRate / 100));
    const directTotal = directSellingSum + directTax + directShipping;

    const finalSubtotal = backendSummary
      ? backendSummary.subtotal_amount
      : isDirectBuyNow
        ? directSubtotal
        : cartSubtotal;
    const finalProductDiscount = backendSummary
      ? backendSummary.product_discount
      : isDirectBuyNow
        ? directProductDiscount
        : cartDiscount;
    const finalCouponCode = backendSummary
      ? backendSummary.coupon_code || null
      : isDirectBuyNow
        ? null
        : appliedCoupon?.code || null;
    const finalCouponDiscount = backendSummary
      ? backendSummary.coupon_discount
      : isDirectBuyNow
        ? 0
        : cartCouponDiscount;
    const finalShipping = backendSummary
      ? backendSummary.shipping_fee
      : isDirectBuyNow
        ? directShipping
        : cartShipping;
    const finalTax = backendSummary
      ? backendSummary.tax_amount
      : isDirectBuyNow
        ? directTax
        : cartTax;
    const finalTotal = backendSummary
      ? backendSummary.total_amount
      : isDirectBuyNow
        ? directTotal
        : cartGrandTotal;

    try {
      const apiRes = await createOrderApi({
        header: {
          order_id: '',
          order_number: orderNumber,
          user_id: authUser?.id || 'GUEST',
          order_date: nowIso,
          subtotal_amount: finalSubtotal,
          product_discount: finalProductDiscount,
          coupon_code: finalCouponCode,
          coupon_discount: finalCouponDiscount,
          shipping_fee: finalShipping,
          tax_amount: finalTax,
          total_amount: finalTotal,
          delivery_address_id: deliveryAddress?.id || '',
          recipient_name: deliveryAddress?.name || authUser?.name || 'Customer',
          recipient_phone: deliveryAddress?.phone || authUser?.phone || '',
          delivery_speed: speed,
          payment_method: paymentMethod,
          payment_status: 'Pending',
          order_status: 'Order Placed',
          estimated_delivery: estimatedDelivery,
          company_code: activeCompanyCode,
          location_code: activeLocationCode,
          created_by: authUser?.id || 'GUEST',
        },
        items: checkoutItems.map((item) => ({
          product_id: item.product.id,
          product_title: item.product.title,
          brand_name: item.product.brand || 'Standard',
          product_uom: item.product.baseUom || 'PCS',
          product_quantity: item.quantity,
          unit_original_price: item.product.originalPrice,
          unit_selling_price: item.product.price,
          line_total_amount: item.product.price * item.quantity,
          selected_color: item.selectedColor || '',
          selected_size: item.selectedSize || '',
          selected_storage: item.selectedStorage || '',
        })),
      });

      if (!apiRes.success) {
        showToast('Order Failed', apiRes.message || 'Could not place order', 'error');
        return null;
      }

      const createdOrderId = String(apiRes.order_id || '').trim();
 const cleanedTxnRef = String(transactionRef || '').trim();

 if (createdOrderId && cleanedTxnRef) {
   try {
     const payRes = await insertPaymentTransactionApi({
       payment_id: '',
       transaction_ref: cleanedTxnRef,
       order_id: createdOrderId,
       order_number: orderNumber,
       currency,
       customer_name: deliveryAddress?.name || authUser?.name || 'Customer',
       payment_method: paymentMethod,
       transaction_amount: finalTotal,
       transaction_date: nowIso,
       transaction_status: 'Pending',
       company_code: activeCompanyCode,
       location_code: activeLocationCode,
       created_by: authUser?.id || 'GUEST',
       created_date: nowIso,
     });

     if (!payRes.success) {
       showToast(
         'Payment Log Warning',
         payRes.message || 'Order placed, but payment transaction log needs attention',
         'error'
       );
     }
   } catch (payErr) {
     console.error('Error inserting payment transaction:', payErr);
     showToast(
       'Payment Log Error',
       (payErr as Error).message || 'Could not record payment transaction',
       'error'
     );
   }
 }

      const newOrder: Order = {
        id: apiRes.order_id || 'ord-' + Date.now(),
        orderNumber,
        date: nowIso.replace('T', ' ').slice(0, 16),
        items: [...checkoutItems],
        subtotal: finalSubtotal,
        discount: finalProductDiscount,
        couponDiscount: finalCouponDiscount,
        shipping: finalShipping,
        tax: finalTax,
        totalAmount: finalTotal,
        deliveryAddress,
        deliverySpeed: speed,
        paymentMethod,
        paymentStatus: 'Pending',
        status: 'Order Placed',
        estimatedDelivery,
        trackingSteps: [
          {
            status: 'Order Placed',
            date: 'Just Now',
            completed: true,
            description: `Order authorized via ${paymentMethod}. Confirmation sent to email.`,
          },
        ],
      };

      setOrders((prev) => [newOrder, ...prev]);
 if (isDirectBuyNow) {
   setBuyNowItem(null);
 } else {
   clearCart();
 }
 await Promise.all([refreshOrders(), refreshNotifications()]);
 return newOrder;
    } catch (err) {
      console.error('Error placing order:', err);
      showToast('Order Error', (err as Error).message || 'Failed to save order', 'error');
      return null;
    }
  };

  const cancelOrder = async (orderId: string) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    const nextPaymentStatus =
      targetOrder?.paymentStatus === 'Paid' ? 'Refunded' : 'Cancelled';

    try {
      const res = await updateOrderStatusApi({
        order_id: orderId,
        order_status: 'Cancelled',
        payment_status: nextPaymentStatus,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        modified_by: authUser?.id || 'CUSTOMER',
      });

      if (!res.success) {
        showToast('Cancel Failed', res.message || 'Could not cancel order', 'error');
        return;
      }

      await Promise.all([refreshOrders(), refreshNotifications()]);
 showToast(
   'Order Cancelled',
        nextPaymentStatus === 'Refunded'
          ? 'Order cancelled and refund initiated to your payment source'
          : 'Your order has been cancelled',
        'info'
      );
    } catch (err) {
      console.error('Error cancelling order:', err);
      showToast('Cancel Error', (err as Error).message || 'Failed to cancel order', 'error');
    }
  };

  const returnOrder = (orderId: string) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'Returned',
              trackingSteps: [
                ...o.trackingSteps,
                {
                  status: 'Return Scheduled',
                  date: 'Just Now',
                  completed: true,
                  description:
                    'Technician pickup scheduled for inspection and doorstep collection.',
                },
              ],
            }
          : o
      )
    );
    if (targetOrder) {
      setReturnRequests((prev) => [
        {
          id: 'ret-' + Date.now(),
          orderNumber: targetOrder.orderNumber,
          customerName: targetOrder.deliveryAddress.name,
          productTitle: targetOrder.items[0]?.product.title || 'Order Items',
          reason: 'Customer requested return via My Orders portal',
          amount: targetOrder.totalAmount,
          requestedDate: new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: '2-digit',
            year: 'numeric',
          }),
          status: 'Requested',
        },
        ...prev,
      ]);
    }
    showToast('Return Initiated', 'Doorstep pickup agent will inspect package', 'info');
  };

  const adminUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (targetOrder?.isCancelledByUser) {
      showToast(
        'Action Blocked',
        'This order was cancelled by the customer and its status cannot be changed.',
        'error'
      );
      return;
    }
    const nextPaymentStatus =
      status === 'Refunded'
        ? 'Refunded'
        : status === 'Delivered' && targetOrder?.paymentStatus === 'Pending'
          ? 'Paid'
          : targetOrder?.paymentStatus || '';

    try {
      const res = await updateOrderStatusApi({
        order_id: orderId,
        order_status: status,
        payment_status: nextPaymentStatus,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        modified_by: authUser?.id || 'ADMIN',
      });

      if (!res.success) {
        showToast('Update Failed', res.message || 'Could not update order status', 'error');
        return;
      }

      await Promise.all([refreshOrders(), refreshNotifications()]);
 showToast('Order Status Updated', `Order marked as ${status}`, 'success');
    } catch (err) {
      console.error('Error updating order status:', err);
      showToast('Update Error', (err as Error).message || 'Failed to update order status', 'error');
    }
  };

  // Notifications (Backend-driven via tbl_notification_transaction)
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const mapBackendNotificationType = (rawType: string): NotificationItem['type'] => {
    const normalized = String(rawType || '').trim().toLowerCase().replace(/\s+/g, '_');
    if (normalized === 'shipping') return 'shipping';
    if (normalized === 'offer') return 'offer';
    if (normalized === 'price_drop') return 'price_drop';
    if (normalized === 'stock') return 'stock';
    return 'order';
  };

  const mapTransactionToNotificationItem = (
    row: NotificationTransactionItem
  ): NotificationItem => ({
    id: row.notification_transaction_id,
    title: row.notification_title,
    message: row.notification_message,
    time: row.created_date || 'Just now',
    type: mapBackendNotificationType(row.notification_type),
    read: row.is_read,
    link: row.target_route_link || 'orders',
  });

  const refreshNotifications = async () => {
    if (!isAuthenticated || !authUser?.id || !activeCompanyCode || !activeLocationCode) {
      setNotifications([]);
      return;
    }

    try {
      const rows = await fetchUserNotificationsApi({
        user_id: authUser.id,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });
      setNotifications(rows.map(mapTransactionToNotificationItem));
    } catch (err) {
      console.error('Failed to fetch user notifications:', err);
    }
  };

  // Load notifications on sign-in, route change, or browser tab focus
  useEffect(() => {
    refreshNotifications();

    const handleFocus = () => {
      refreshNotifications();
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [isAuthenticated, authUser?.id, activeCompanyCode, activeLocationCode, activeRoute]);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const markNotificationAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));

    if (!isAuthenticated || !authUser?.id) return;
    try {
      await markNotificationReadApi({
        notification_transaction_id: id,
        user_id: authUser.id,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const markAllNotificationsAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    if (isAuthenticated && authUser?.id) {
      try {
        await markAllNotificationsReadApi({
          user_id: authUser.id,
          company_code: activeCompanyCode,
          location_code: activeLocationCode,
        });
      } catch (err) {
        console.error('Failed to mark all notifications as read:', err);
      }
    }
    showToast('Notifications Marked', 'All messages cleared as read', 'info');
  };

  // Authentication Handlers
  const signIn = async (emailOrPhone: string, password?: string) => {
    const credential = emailOrPhone.trim();

    if (!credential || !password) {
      const msg = 'Please enter both Email ID and Password';
      showToast('Missing Credentials', msg, 'error');
      return { success: false, message: msg };
    }

    const result = await loginUserByEmail(credential, password);

    if (!result.success || !result.user) {
      showToast('Sign In Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setAuthUser(result.user);
    showToast(
      'Welcome Back!',
      `Signed in as ${result.user.name} (${
        result.user.role === 'admin' ? 'Admin Executive' : result.user.tier
      })`,
      'success'
    );

    return { success: true, message: result.message, user: result.user };
  };

  const signUp = async (
    data: RegisterUserPayload
  ): Promise<{ success: boolean; message: string; user?: RegisteredUser }> => {
    const result = await registerUserApi(data);

    if (!result.success || !result.user) {
      showToast('Registration Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setRegisteredUsers((prev) => [result.user!, ...prev]);

    showToast(
      'Account Created!',
      `Registration successful for ${result.user.email}. Please sign in to continue.`,
      'success'
    );

    return { success: true, message: result.message, user: result.user };
  };

  const quickDemoLogin = (role: 'customer' | 'admin') => {
    const target =
      role === 'admin'
        ? registeredUsers.find((u) => u.role === 'admin') || initialRegisteredUsers[1]
        : registeredUsers.find((u) => u.role === 'customer') || initialRegisteredUsers[0];

    setAuthUser(target);
    showToast(
      role === 'admin' ? 'Admin Session Active' : 'Demo Customer Signed In',
      `Logged in as ${target.name}`,
      'success'
    );
    navigate(role === 'admin' ? 'admin' : 'home');
  };

  const signOut = async () => {
    const currentUser = authUser;

    try {
      await logoutUserApi({
        email_id: currentUser?.email || '',
        company_code: activeCompanyCode,
        user_code: currentUser?.id || '',
      });
    } catch (err) {
      console.error('Logout API error:', err);
    } finally {
      setAuthUser(null);
      setRecentSearches([]);
      setWishlist([]);
      setWishlistIdMap({});
      setCart([]);
      setBuyNowItem(null);
      setSavedForLater([]);
      setAddresses([]);
      setSelectedAddressId('');
      setNotifications([]);
      showToast('Signed Out', 'You have safely logged out of your YJK session', 'info');
      if (activeRoute === 'admin' || activeRoute === 'account') {
        navigate('auth');
      }
    }
  };

  // User Profile Derived from Authenticated User or Guest Fallback
  const userProfile: UserProfile = authUser || GUEST_USER_FALLBACK;

  const updateProfile = (partial: Partial<UserProfile>) => {
    if (!authUser) {
      showToast('Sign In Required', 'Please sign in to save profile details', 'error');
      navigate('auth');
      return;
    }
    const updatedUser: RegisteredUser = { ...authUser, ...partial };
    setAuthUser(updatedUser);
    setRegisteredUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    showToast('Profile Updated', 'Personal information saved', 'success');
  };

  // Search & Global Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([]);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);

  const loadRecentSearches = async () => {
    if (!isAuthenticated || !authUser?.id) {
      setRecentSearches([]);
      return;
    }
    try {
      const rows = await fetchUserRecentSearches({
        user_id: authUser.id,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });
      setRecentSearches(rows);
    } catch (err) {
      console.error('Failed to load recent searches:', err);
      setRecentSearches([]);
    }
  };

  // Recent Searches (also add activeCompanyCode, activeLocationCode to deps)
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    loadRecentSearches();
  }, [isAuthenticated, authUser?.id, activeCompanyCode, activeLocationCode]);

  const addRecentSearch = async (query: string, category = 'All') => {
    const trimmed = query.trim();
    if (!trimmed) return;
    if (!isAuthenticated || !authUser?.id) return;

    try {
      await insertUserRecentSearch({
        user_id: authUser.id,
        search_query: trimmed,
        search_category: category,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        created_by: authUser.id,
      });
      await loadRecentSearches();
    } catch (err) {
      console.error('Failed to save recent search:', err);
    }
  };

  const removeRecentSearchItem = async (searchId: number) => {
    if (!isAuthenticated || !authUser?.id) return;
    try {
      await deleteUserRecentSearch({
        search_id: searchId,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });
      setRecentSearches((prev) => prev.filter((item) => item.search_id !== searchId));
    } catch (err) {
      console.error('Failed to delete recent search:', err);
    }
  };

  const clearRecentSearches = async () => {
    if (!isAuthenticated || !authUser?.id || recentSearches.length === 0) {
      setRecentSearches([]);
      return;
    }
    try {
      await Promise.all(
        recentSearches.map((item) =>
          deleteUserRecentSearch({
            search_id: item.search_id,
            company_code: activeCompanyCode,
            location_code: activeLocationCode,
          })
        )
      );
      setRecentSearches([]);
    } catch (err) {
      console.error('Failed to clear recent searches:', err);
    }
  };

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (
    title: string,
    message: string,
    type: 'success' | 'info' | 'error' = 'info'
  ) => {
    const id = 'toast-' + Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Theme & Currency
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const savedTheme = localStorage.getItem('yjk_theme');
      if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme;
      const savedSession = localStorage.getItem('yjk_auth_session');
      if (savedSession && savedSession !== 'null') {
        const parsed = JSON.parse(savedSession);
        const rawPref = String(
          parsed?.preferred_theme || parsed?.preferredTheme || ''
        ).toLowerCase();
        if (rawPref === 'dark') return 'dark';
      }
    } catch {
      // ignore
    }
    return 'light';
  });

  // Always apply theme class to <html> and <body> across the entire app
  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.body.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem('yjk_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Fetch saved preferred_theme from SQL Server on login / browser refresh
  useEffect(() => {
    if (!isAuthenticated || !authUser?.id || !activeCompanyCode || !activeLocationCode) return;

    let isMounted = true;
    const syncUserThemeFromBackend = async () => {
      try {
        const res = await fetchUserAddInfoApi({
          user_code: authUser.id,
          company_code: activeCompanyCode,
          location_code: activeLocationCode,
        });

        if (!isMounted || !res.success || !res.data) return;

        const dbThemeRaw = String(res.data.preferred_theme || '')
          .trim()
          .toLowerCase();
        if (dbThemeRaw === 'dark' || dbThemeRaw === 'light') {
          setTheme(dbThemeRaw);
          setAuthUser((prev) =>
            prev
              ? ({
                  ...prev,
                  preferred_theme: dbThemeRaw === 'dark' ? 'Dark' : 'Light',
                } as RegisteredUser)
              : prev
          );
        }
      } catch (err) {
        console.error('Failed to load user theme preference:', err);
      }
    };

    syncUserThemeFromBackend();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, authUser?.id, activeCompanyCode, activeLocationCode]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    const formattedBackendTheme: 'Light' | 'Dark' = next === 'dark' ? 'Dark' : 'Light';
    setTheme(next);

    if (isAuthenticated && authUser?.id) {
      setAuthUser((prev) =>
        prev
          ? ({ ...prev, preferred_theme: formattedBackendTheme } as RegisteredUser)
          : prev
      );

      updateUserThemeApi({
        user_code: authUser.id,
        preferred_theme: formattedBackendTheme,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        modified_by: authUser.id,
      }).catch((err) => {
        console.error('Failed to update theme preference:', err);
      });
    }
  };

  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');

  const toggleCurrency = () => {
    setCurrency((prev) => (prev === 'INR' ? 'USD' : 'INR'));
  };

  const formatPrice = (amount: number) => {
    if (currency === 'USD') {
      const usdVal = Math.round(amount / 85);
      return `$${usdVal.toLocaleString()}`;
    }
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  // Category CRUD (Brand-style { success, message, category })
  const adminAddCategory = async (
    cat: Omit<Category, 'id'>,
    extraPayload?: Partial<CategoryInsertPayload>
  ): Promise<{ success: boolean; message: string; category?: Category }> => {
    const targetCompany = extraPayload?.company_code || activeCompanyCode;
    const targetLocation = extraPayload?.location_code || activeLocationCode;

    const result = await insertCategoryApi({
      Item_Category_Name: cat.name,
      Item_Category_Description: cat.description || '',
      Item_Category_Image: cat.image || '',
      Is_Active: cat.status === 'Hidden' ? 0 : 1,
      Display_Order: cat.displayOrder ?? 1,
      product_count: cat.productCount ?? 0,
      company_code: targetCompany,
      location_code: targetLocation,
      created_by: extraPayload?.created_by || authUser?.id || 'admin',
      ...extraPayload,
    });

    if (!result.success) {
      showToast('Insert Failed', result.message || 'Could not save category', 'error');
      return { success: false, message: result.message };
    }

    await refreshCategories(targetCompany, targetLocation);
    showToast('Category Added', result.message || `${cat.name} saved to database`, 'success');
    return { success: true, message: result.message, category: result.category };
  };

  const adminUpdateCategory = async (
    cat: Category,
    extraPayload?: Partial<CategoryUpdatePayload>
  ): Promise<{ success: boolean; message: string }> => {
    const targetCompany = extraPayload?.company_code || activeCompanyCode;
    const targetLocation = extraPayload?.location_code || activeLocationCode;

    const result = await updateCategoryApi({
      Item_Category_Code: cat.id,
      Item_Category_Name: cat.name,
      Item_Category_Description: cat.description || '',
      Item_Category_Image: cat.image || '',
      Is_Active: cat.status === 'Hidden' ? 0 : 1,
      Display_Order: cat.displayOrder ?? 1,
      product_count: cat.productCount ?? 0,
      company_code: targetCompany,
      location_code: targetLocation,
      modified_by: extraPayload?.modified_by || authUser?.id || 'admin',
      ...extraPayload,
    });

    if (!result.success) {
      showToast('Update Failed', result.message || 'Could not update category', 'error');
      return { success: false, message: result.message };
    }

    await refreshCategories(targetCompany, targetLocation);
    showToast('Category Updated', result.message || `${cat.name} updated in database`, 'success');
    return { success: true, message: result.message };
  };

  const adminDeleteCategory = async (
    id: string,
    extraPayload?: Partial<CategoryDeletePayload>
  ): Promise<{ success: boolean; message: string }> => {
    const targetCompany = extraPayload?.company_code || activeCompanyCode;
    const targetLocation = extraPayload?.location_code || activeLocationCode;

    const result = await deleteCategoryApi({
      Item_Category_Code: id,
      company_code: targetCompany,
      location_code: targetLocation,
      ...extraPayload,
    });

    if (!result.success) {
      showToast('Delete Failed', result.message || 'Could not delete category', 'error');
      return { success: false, message: result.message };
    }

    await refreshCategories(targetCompany, targetLocation);
    showToast('Category Deleted', result.message || 'Category removed from database', 'info');
    return { success: true, message: result.message };
  };

  // Subcategory CRUD
  const [subcategoriesLoading, setSubcategoriesLoading] = useState<boolean>(false);

  const refreshSubcategories = async (params: SubcategorySearchParams) => {
    setSubcategoriesLoading(true);
    try {
      const list = await searchSubcategoriesApi(params, categoriesList);
      setSubcategoriesList(Array.isArray(list) ? list : []);
    } finally {
      setSubcategoriesLoading(false);
    }
  };

  const adminUpdateSubcategory = async (
    payload: SubcategoryUpdatePayload,
    displaySubcategory?: Subcategory
  ): Promise<{ success: boolean; message: string }> => {
    const result = await updateSubcategoryApi(payload);

    if (!result.success) {
      showToast('Subcategory Update Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setSubcategoriesList((prev) =>
      prev.map((s) =>
        String(s.id) === String(payload.subcategory_id)
          ? {
              ...s,
              name: payload.subcategory_name,
              categoryId: payload.category_id,
              categoryName: displaySubcategory?.categoryName || s.categoryName,
              description: payload.subcategory_description ?? s.description,
              displayOrder: payload.Display_Order,
              status: payload.subcategory_status === 'Active' ? 'Active' : 'Close',
            }
          : s
      )
    );

    showToast('Subcategory Updated', `${payload.subcategory_name} details saved`, 'success');
    return { success: true, message: result.message };
  };

  const adminDeleteSubcategory = async (
    payload: SubcategoryDeletePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await deleteSubcategoryApi(payload);

    if (!result.success) {
      showToast('Subcategory Delete Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setSubcategoriesList((prev) =>
      prev.filter((s) => String(s.id) !== String(payload.subcategory_id))
    );
    showToast('Subcategory Deleted', 'Subcategory removed from catalog', 'info');
    return { success: true, message: result.message };
  };

  const adminAddSubcategory = async (
    payload: SubcategoryInsertPayload,
    displayMeta?: { categoryName?: string; description?: string }
  ): Promise<{ success: boolean; message: string; subcategory?: Subcategory }> => {
    const result = await insertSubcategory(payload, categoriesList);

    if (!result.success || !result.subcategory) {
      showToast('Subcategory Insert Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    const matchedCat = categoriesList.find(
      (c) => String(c.id) === String(result.subcategory!.categoryId)
    );

    const finalSubcategory: Subcategory = {
      ...result.subcategory,
      categoryName:
        displayMeta?.categoryName || matchedCat?.name || result.subcategory.categoryName,
      description:
        displayMeta?.description !== undefined
          ? displayMeta.description
          : result.subcategory.description,
    };

    setSubcategoriesList((prev) => [finalSubcategory, ...prev]);
    showToast(
      'Subcategory Added',
      `${finalSubcategory.name} added under ${finalSubcategory.categoryName}`,
      'success'
    );

    return { success: true, message: result.message, subcategory: finalSubcategory };
  };

  // Brand CRUD
  const adminAddBrand = async (
    payload: BrandInsertPayload
  ): Promise<{ success: boolean; message: string; brand?: Brand }> => {
    const result = await insertBrandApi(payload);

    if (!result.success || !result.brand) {
      showToast('Brand Insert Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setBrandsList((prev) => [result.brand!, ...prev]);
    showToast('Brand Added', `${result.brand.name} registered as authorized partner`, 'success');
    return { success: true, message: result.message, brand: result.brand };
  };

  const adminUpdateBrand = async (
    payload: BrandUpdatePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await updateBrandApi(payload);

    if (!result.success) {
      showToast('Brand Update Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setBrandsList((prev) =>
      prev.map((b) =>
        String(b.id) === String(payload.brand_id) ? { ...b, status: payload.brand_status } : b
      )
    );

    showToast('Brand Updated', `Status changed to ${payload.brand_status}`, 'success');
    return { success: true, message: result.message };
  };

  const adminDeleteBrand = async (
    payload: BrandDeletePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await deleteBrandApi(payload);

    if (!result.success) {
      showToast('Brand Delete Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setBrandsList((prev) => prev.filter((b) => String(b.id) !== String(payload.brand_id)));
    showToast('Brand Removed', 'Removed from brand directory', 'info');
    return { success: true, message: result.message };
  };

  // Coupon CRUD
  const adminAddCoupon = async (coupon: Coupon) => {
    try {
      await insertCouponApi({
        coupon_code: coupon.code.trim().toUpperCase(),
        coupon_title: coupon.title.trim(),
        discount_percent: Number(coupon.discountPercent) || 0,
        flat_discount: Number(coupon.flatDiscount) || 0,
        max_discount: Number(coupon.maxDiscount) || 0,
        min_spend: Number(coupon.minSpend) || 0,
        expiry_date: coupon.expiryDate,
        coupon_description: coupon.description || '',
        terms_and_conditions: coupon.terms || '',
        category_id: coupon.category || '',
        is_active: coupon.active === false ? 0 : 1,
        show_suggestion: coupon.showSuggestion === false ? 0 : 1,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        created_by: authUser?.id || 'admin',
        created_date: new Date().toISOString(),
      });
      await refreshCoupons();
      showToast('Coupon Created', `Code ${coupon.code} saved to database`, 'success');
    } catch (err) {
      console.error('Error inserting coupon:', err);
      showToast('Insert Failed', (err as Error).message || 'Could not create coupon', 'error');
    }
  };

  const adminUpdateCoupon = async (coupon: Coupon) => {
    try {
      await updateCouponApi({
        coupon_code: coupon.code.trim().toUpperCase(),
        coupon_title: coupon.title.trim(),
        discount_percent: Number(coupon.discountPercent) || 0,
        flat_discount: Number(coupon.flatDiscount) || 0,
        max_discount: Number(coupon.maxDiscount) || 0,
        min_spend: Number(coupon.minSpend) || 0,
        expiry_date: coupon.expiryDate,
        coupon_description: coupon.description || '',
        terms_and_conditions: coupon.terms || '',
        category_id: coupon.category || '',
        is_active: coupon.active === false ? 0 : 1,
        show_suggestion: coupon.showSuggestion === false ? 0 : 1,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        modified_by: authUser?.id || 'admin',
        modified_date: new Date().toISOString(),
      });
      await refreshCoupons();
      showToast('Coupon Updated', `Saved changes to ${coupon.code}`, 'success');
    } catch (err) {
      console.error('Error updating coupon:', err);
      showToast('Update Failed', (err as Error).message || 'Could not update coupon', 'error');
    }
  };

  const adminToggleCoupon = async (code: string) => {
    const target = couponsList.find((c) => c.code === code);
    if (!target) return;
    const nextActive = target.active === false;
    const nextSuggestion = target.showSuggestion === false;

    try {
      await updateCouponApi({
        coupon_code: target.code,
        coupon_title: target.title,
        discount_percent: Number(target.discountPercent) || 0,
        flat_discount: Number(target.flatDiscount) || 0,
        max_discount: Number(target.maxDiscount) || 0,
        min_spend: Number(target.minSpend) || 0,
        expiry_date: target.expiryDate,
        coupon_description: target.description || '',
        terms_and_conditions: target.terms || '',
        category_id: target.category || '',
        is_active: nextActive ? 1 : 0,
        show_suggestion: nextSuggestion ? 1 : 0,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        modified_by: authUser?.id || 'admin',
        modified_date: new Date().toISOString(),
      });
      await refreshCoupons();
      showToast('Coupon Updated', `${code} is now ${nextActive ? 'Active' : 'Close'}`, 'info');
    } catch (err) {
      console.error('Error updating coupon:', err);
      showToast('Update Failed', (err as Error).message || 'Could not update coupon', 'error');
    }
  };

  const adminDeleteCoupon = async (code: string) => {
    const target = couponsList.find((c) => c.code === code);
    try {
      await deleteCouponApi({
        coupon_code: code,
        category_id: target?.category || '',
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });
      await refreshCoupons();
      showToast('Coupon Deleted', `Removed ${code} from database`, 'info');
    } catch (err) {
      console.error('Error deleting coupon:', err);
      showToast('Delete Failed', (err as Error).message || 'Could not delete coupon', 'error');
    }
  };

  const adminUpdateUserStatus = (userId: string, status: 'Active' | 'Close') => {
    setRegisteredUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, status } : u))
    );
    showToast('Customer Status Updated', `Account marked as ${status}`, 'info');
  };

  const adminUpdateUserTier = (
    userId: string,
    tier: 'Diamond VIP' | 'Gold' | 'Standard'
  ) => {
    setRegisteredUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, tier } : u))
    );
    if (authUser?.id === userId) {
      setAuthUser({ ...authUser, tier });
    }
    showToast('Loyalty Tier Updated', `Membership updated to ${tier}`, 'success');
  };

  const [adminReviews, setAdminReviews] = useState<Review[]>(initialAdminReviews);

  const adminModerateReview = (
    id: string,
    status: 'Approved' | 'Pending' | 'Hidden',
    reply?: string
  ) => {
    setAdminReviews((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status, adminReply: reply !== undefined ? reply : r.adminReply } : r
      )
    );
    showToast('Review Moderated', `Review status updated to ${status}`, 'success');
  };

  const adminDeleteReview = (id: string) => {
    setAdminReviews((prev) => prev.filter((r) => r.id !== id));
    showToast('Review Deleted', 'Removed review record', 'info');
  };

  const [returnRequests, setReturnRequests] =
    useState<ReturnRequest[]>(initialReturnRequests);

  const adminUpdateReturnStatus = (id: string, status: ReturnRequest['status']) => {
    setReturnRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    showToast('Return Updated', `Return request updated to "${status}"`, 'success');
  };

  const [deliveryCarriers, setDeliveryCarriers] = useState<DeliveryCarrier[]>([]);

  const refreshDeliveryCarriers = async () => {
    try {
      const list = await fetchAllDeliveryCarriersApi(activeCompanyCode, activeLocationCode);
      setDeliveryCarriers(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Error fetching delivery carriers:', err);
      setDeliveryCarriers([]);
    }
  };

  // Delivery Carriers
  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    refreshDeliveryCarriers();
  }, [activeCompanyCode, activeLocationCode]);

  const adminAddCarrier = async (carrier: Omit<DeliveryCarrier, 'id'>) => {
    try {
      await insertDeliveryCarrierApi({
        carrier_id: '',
        carrier_name: carrier.name.trim(),
        service_type: carrier.serviceType.trim(),
        avg_delivery_days: Number(carrier.avgDeliveryDays) || 1,
        active_shipments: Number(carrier.activeShipments) || 1,
        on_time_rate: carrier.onTimeRate.trim(),
        carrier_status: carrier.status === 'Active' ? 'Active' : 'Close',
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        created_by: authUser?.id || 'admin',
        created_date: new Date().toISOString(),
      });
      await refreshDeliveryCarriers();
      showToast('Partner Added', `${carrier.name} saved to database`, 'success');
    } catch (err) {
      console.error('Error inserting delivery carrier:', err);
      showToast(
        'Insert Failed',
        (err as Error).message || 'Could not add delivery partner',
        'error'
      );
    }
  };

  const adminUpdateCarrier = async (carrier: DeliveryCarrier) => {
    try {
      await updateDeliveryCarrierApi({
        carrier_id: carrier.id,
        carrier_name: carrier.name.trim(),
        service_type: carrier.serviceType.trim(),
        avg_delivery_days: Number(carrier.avgDeliveryDays) || 1,
        active_shipments: Number(carrier.activeShipments) || 1,
        on_time_rate: carrier.onTimeRate.trim(),
        carrier_status: carrier.status === 'Active' ? 'Active' : 'Close',
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
        modified_by: authUser?.id || 'admin',
        modified_date: new Date().toISOString(),
      });
      await refreshDeliveryCarriers();
      showToast('Partner Updated', `Saved changes to ${carrier.name}`, 'success');
    } catch (err) {
      console.error('Error updating delivery carrier:', err);
      showToast(
        'Update Failed',
        (err as Error).message || 'Could not update delivery partner',
        'error'
      );
    }
  };

  const adminDeleteCarrier = async (id: string) => {
    try {
      await deleteDeliveryCarrierApi({
        carrier_id: id,
        company_code: activeCompanyCode,
        location_code: activeLocationCode,
      });
      await refreshDeliveryCarriers();
      showToast('Partner Deleted', `Removed carrier ${id}`, 'info');
    } catch (err) {
      console.error('Error deleting delivery carrier:', err);
      showToast(
        'Delete Failed',
        (err as Error).message || 'Could not delete delivery partner',
        'error'
      );
    }
  };

  const adminToggleCarrierStatus = async (id: string) => {
    const target = deliveryCarriers.find((c) => c.id === id);
    if (!target) return;
    const nextStatus: 'Active' | 'Close' = target.status === 'Active' ? 'Close' : 'Active';
    await adminUpdateCarrier({ ...target, status: nextStatus });
  };

  const [offerCampaigns, setOfferCampaigns] =
    useState<OfferCampaign[]>(initialOfferCampaigns);

  const adminAddOfferCampaign = (campaign: Omit<OfferCampaign, 'id'>) => {
    setOfferCampaigns((prev) => [{ ...campaign, id: 'camp-' + Date.now() }, ...prev]);
    showToast('Campaign Launched', `${campaign.title} published`, 'success');
  };

  const adminToggleOfferCampaign = (id: string) => {
    setOfferCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c))
    );
    showToast('Campaign Updated', 'Promotional campaign state changed', 'info');
  };

  const adminUpdateStoreSettings = (settings: StoreSettings) => {
    setStoreSettings(settings);
    showToast('Settings Saved', 'Global commerce configuration updated', 'success');
  };

  // Product Gallery
  const adminAddProductGallery = async (
    payload: ProductGalleryInsertPayload
  ): Promise<{ success: boolean; message: string; imageUrl?: string }> => {
    const result = await insertProductGalleryApi(payload);

    if (!result.success || !result.imageUrl) {
      showToast('Gallery Insert Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setAllProducts((prev) =>
      prev.map((prod) => {
        if (String(prod.id) !== String(payload.product_id)) return prod;
        const nextGallery = [...(prod.gallery || [])];
        const targetIdx = Math.max(0, Number(payload.sort_order || 1) - 1);
        if (targetIdx < nextGallery.length) {
          nextGallery.splice(targetIdx, 0, result.imageUrl!);
        } else {
          nextGallery.push(result.imageUrl!);
        }
        return { ...prod, gallery: nextGallery };
      })
    );

    showToast('Gallery Updated', result.message, 'success');
    return { success: true, message: result.message, imageUrl: result.imageUrl };
  };

  const adminUpdateProductGallery = async (
    payload: ProductGalleryUpdatePayload & { product_id: string; index: number }
  ): Promise<{ success: boolean; message: string; imageUrl?: string }> => {
    const result = await updateProductGalleryApi(payload);

    if (!result.success || !result.imageUrl) {
      showToast('Gallery Update Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setAllProducts((prev) =>
      prev.map((prod) => {
        if (String(prod.id) !== String(payload.product_id)) return prod;
        const nextGallery = [...(prod.gallery || [])];
        if (payload.index >= 0 && payload.index < nextGallery.length) {
          nextGallery[payload.index] = result.imageUrl!;
        } else {
          nextGallery.push(result.imageUrl!);
        }
        return { ...prod, gallery: nextGallery };
      })
    );

    showToast('Gallery Updated', result.message, 'success');
    return { success: true, message: result.message, imageUrl: result.imageUrl };
  };

  const adminDeleteProductGallery = async (
    payload: ProductGalleryDeletePayload & { product_id: string; index: number }
  ): Promise<{ success: boolean; message: string }> => {
    const result = await deleteProductGalleryApi({
      gallery_id: payload.gallery_id,
      company_code: payload.company_code,
      location_code: payload.location_code,
    });

    if (!result.success) {
      showToast('Gallery Delete Failed', result.message, 'error');
      return { success: false, message: result.message };
    }

    setAllProducts((prev) =>
      prev.map((prod) => {
        if (String(prod.id) !== String(payload.product_id)) return prod;
        const nextGallery = (prod.gallery || []).filter((_, i) => i !== payload.index);
        return { ...prod, gallery: nextGallery };
      })
    );

    showToast('Gallery Deleted', result.message, 'success');
    return { success: true, message: result.message };
  };

  const adminSearchProductGallery = async (
    payload: ProductGallerySearchPayload,
    options?: { silent?: boolean }
  ): Promise<{ success: boolean; message: string; rows: ProductGalleryRow[] }> => {
    const result = await searchProductGalleryApi(payload);

    if (!result.success) {
      if (!options?.silent) {
        showToast('Gallery Search Failed', result.message, 'error');
      }
      return { success: false, message: result.message, rows: [] };
    }

    const targetProductId = String(payload.product_id || '').trim();
    if (targetProductId && result.rows.length > 0) {
      const sortedUrls: string[] = [...result.rows]
        .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
        .map((r) => normalizeGalleryImage(r.image_url))
        .filter((url): url is string => Boolean(url));

      setAllProducts((prev) =>
        prev.map((prod) =>
          String(prod.id) === targetProductId ? { ...prod, gallery: sortedUrls } : prod
        )
      );
    }

    return result;
  };

  // Product Highlights
  const adminAddProductHighlight = async (
    payload: ProductHighlightInsertPayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await insertProductHighlightApi(payload);
    if (!result.success) {
      showToast('Highlight Insert Failed', result.message, 'error');
      return result;
    }
    showToast('Highlight Added', result.message, 'success');
    return result;
  };

  const adminUpdateProductHighlight = async (
    payload: ProductHighlightUpdatePayload & { product_id?: string }
  ): Promise<{ success: boolean; message: string }> => {
    const result = await updateProductHighlightApi(payload);
    if (!result.success) {
      showToast('Highlight Update Failed', result.message, 'error');
      return result;
    }
    showToast('Highlight Updated', result.message, 'success');
    return result;
  };

  const adminDeleteProductHighlight = async (
    payload: ProductHighlightDeletePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await deleteProductHighlightApi(payload);
    if (!result.success) {
      showToast('Highlight Delete Failed', result.message, 'error');
      return result;
    }
    showToast('Highlight Deleted', result.message, 'success');
    return result;
  };

  const adminSearchProductHighlights = async (
    payload: ProductHighlightSearchPayload,
    options?: { silent?: boolean }
  ): Promise<{ success: boolean; message: string; rows: ProductHighlightRow[] }> => {
    const result = await searchProductHighlightsApi(payload);
    if (!result.success) {
      if (!options?.silent) {
        showToast('Highlight Search Failed', result.message, 'error');
      }
      return { success: false, message: result.message, rows: [] };
    }

    if (result.rows.length > 0) {
      const byProduct = new Map<string, ProductHighlightRow[]>();
      result.rows.forEach((row) => {
        const pid = String(row.product_id || '').trim();
        if (!pid) return;
        const arr = byProduct.get(pid) || [];
        arr.push(row);
        byProduct.set(pid, arr);
      });

      if (byProduct.size > 0) {
        setAllProducts((prev) =>
          prev.map((prod) => {
            const matched = byProduct.get(String(prod.id));
            if (!matched) return prod;
            const sortedTexts = [...matched]
              .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
              .map((r) => r.highlight_text)
              .filter(Boolean);
            return { ...prod, highlights: sortedTexts };
          })
        );
      }
    }

    return result;
  };

  // Product Colors
  const adminAddProductColor = async (
    payload: ProductColorInsertPayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await insertProductColorApi(payload);
    if (!result.success) {
      showToast('Color Insert Failed', result.message, 'error');
      return result;
    }
    showToast('Color Added', result.message, 'success');
    return result;
  };

  const adminUpdateProductColor = async (
    payload: ProductColorUpdatePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await updateProductColorApi(payload);
    if (!result.success) {
      showToast('Color Update Failed', result.message, 'error');
      return result;
    }
    showToast('Color Updated', result.message, 'success');
    return result;
  };

  const adminDeleteProductColor = async (
    payload: ProductColorDeletePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await deleteProductColorApi(payload);
    if (!result.success) {
      showToast('Color Delete Failed', result.message, 'error');
      return result;
    }
    showToast('Color Deleted', result.message, 'success');
    return result;
  };

  const adminSearchProductColors = async (
    payload: ProductColorSearchPayload,
    options?: { silent?: boolean }
  ): Promise<{ success: boolean; message: string; rows: ProductColorRow[] }> => {
    const result = await searchProductColorsApi(payload);
    if (!result.success) {
      if (!options?.silent) {
        showToast('Color Search Failed', result.message, 'error');
      }
      return { success: false, message: result.message, rows: [] };
    }

    const targetProductId = String(payload.product_id || '').trim();
    if (targetProductId && result.rows.length > 0) {
      const sortedColors = [...result.rows]
        .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
        .map((r) => ({
          name: r.color_name,
          hex: r.color_hex,
        }));

      setAllProducts((prev) =>
        prev.map((prod) =>
          String(prod.id) === targetProductId ? { ...prod, colors: sortedColors } : prod
        )
      );
    }

    return result;
  };

  // Product Measurement
  const adminAddProductVariant = async (
    payload: ProductVariantInsertPayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await insertProductVariantApi(payload);
    if (!result.success) {
      showToast('Measurement Insert Failed', result.message, 'error');
      return result;
    }
    showToast('Measurement Added', result.message, 'success');
    return result;
  };

  const adminUpdateProductVariant = async (
    payload: ProductVariantUpdatePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await updateProductVariantApi(payload);
    if (!result.success) {
      showToast('Measurement Update Failed', result.message, 'error');
      return result;
    }
    showToast('Measurement Updated', result.message, 'success');
    return result;
  };

  const adminDeleteProductVariant = async (
    payload: ProductVariantDeletePayload
  ): Promise<{ success: boolean; message: string }> => {
    const result = await deleteProductVariantApi(payload);
    if (!result.success) {
      showToast('Measurement Delete Failed', result.message, 'error');
      return result;
    }
    showToast('Measurement Deleted', result.message, 'success');
    return result;
  };

  const adminSearchProductVariants = async (
    payload: ProductVariantSearchPayload,
    options?: { silent?: boolean }
  ): Promise<{ success: boolean; message: string; rows: ProductVariantRow[] }> => {
    const result = await searchProductVariantsApi(payload);
    if (!result.success) {
      if (!options?.silent) {
        showToast('Measurement Search Failed', result.message, 'error');
      }
      return { success: false, message: result.message, rows: [] };
    }

    const targetProductId = String(payload.product_id || '').trim();
    if (targetProductId && result.rows.length > 0) {
      const sorted = [...result.rows].sort(
        (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
      );
      const sizes = sorted
        .filter((r) => String(r.variant_type || '').toLowerCase() === 'sizes')
        .map((r) => r.variant_value)
        .filter(Boolean);
      const storage = sorted
        .filter((r) => String(r.variant_type || '').toLowerCase() === 'storage')
        .map((r) => r.variant_value)
        .filter(Boolean);

      setAllProducts((prev) =>
        prev.map((prod) =>
          String(prod.id) === targetProductId
            ? {
                ...prod,
                ...(sizes.length > 0 ? { sizes } : {}),
                ...(storage.length > 0 ? { storage } : {}),
              }
            : prod
        )
      );
    }

    return result;
  };

  return (
    <ShopContext.Provider
      value={{
        activeRoute,
        routeParams,
        navigate,
        authUser,
        isAuthenticated,
        isAdmin,
        registeredUsers,
        signIn,
        signUp,
        quickDemoLogin,
        signOut,
        allProducts,
        productsLoading,
        refreshProducts,
        categoriesList,
        categoriesLoading,
        refreshCategories,
        searchCategories,
        subcategoriesList,
        brandsList,
        bannersList,
        bannersLoading,
        refreshBanners,
        recentlyViewed,
        addRecentlyViewed,
        quickViewProduct,
        setQuickViewProduct,
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        buyNowItem,
        startBuyNow,
        clearBuyNowItem,
        savedForLater,
        saveForLater,
        moveToCartFromSaved,
        cartTotalCount,
        cartSubtotal,
        cartDiscount,
        cartCouponDiscount,
        cartTax,
        cartShipping,
        cartGrandTotal,
        wishlist,
        refreshWishlist,
        toggleWishlist,
        isInWishlist,
        removeFromWishlist,
        comparedProducts,
        addToCompare,
        removeFromCompare,
        isInCompare,
        clearCompare,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        couponsList,
        refreshCoupons,
        addresses,
        addressesLoading,
        refreshAddresses,
        addAddress,
        updateAddress,
        deleteAddress,
        setDefaultAddress,
        selectedAddressId,
        setSelectedAddressId,
        orders,
        ordersLoading,
        orderStatusOptions,
        refreshOrders,
        placeOrder,
        cancelOrder,
        returnOrder,
        adminUpdateOrderStatus,
        notifications,
        unreadNotificationsCount,
        refreshNotifications,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        userProfile,
        updateProfile,
        searchQuery,
        setSearchQuery,
        recentSearches,
        addRecentSearch,
        removeRecentSearchItem,
        clearRecentSearches,
        selectedCategorySlug,
        setSelectedCategorySlug,
        toasts,
        showToast,
        removeToast,
        theme,
        toggleTheme,
        currency,
        toggleCurrency,
        formatPrice,
        adminAddProduct,
        adminUpdateProduct,
        adminDeleteProduct,
        adminAddCategory,
        adminUpdateCategory,
        adminDeleteCategory,
        subcategoriesLoading,
        refreshSubcategories,
        adminAddSubcategory,
        adminUpdateSubcategory,
        adminDeleteSubcategory,
        adminAddBrand,
        adminUpdateBrand,
        adminDeleteBrand,
        adminAddCoupon,
        adminUpdateCoupon,
        adminToggleCoupon,
        adminDeleteCoupon,
        adminAddBanner,
        adminDeleteBanner,
        adminUpdateUserStatus,
        adminUpdateUserTier,
        adminReviews,
        adminModerateReview,
        adminDeleteReview,
        returnRequests,
        adminUpdateReturnStatus,
        transactions,
        deliveryCarriers,
        refreshDeliveryCarriers,
        adminAddCarrier,
        adminUpdateCarrier,
        adminDeleteCarrier,
        adminToggleCarrierStatus,
        offerCampaigns,
        adminAddOfferCampaign,
        adminToggleOfferCampaign,
        storeSettings,
        adminUpdateStoreSettings,
        refreshBrands,
        brandsLoading,
        adminAddProductGallery,
        adminUpdateProductGallery,
        adminDeleteProductGallery,
        adminSearchProductGallery,
        adminAddProductHighlight,
        adminUpdateProductHighlight,
        adminDeleteProductHighlight,
        adminSearchProductHighlights,
        adminAddProductColor,
        adminUpdateProductColor,
        adminDeleteProductColor,
        adminSearchProductColors,
        adminAddProductVariant,
        adminUpdateProductVariant,
        adminDeleteProductVariant,
        adminSearchProductVariants,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};

export const useShop = () => {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
};