import React, { useState, useEffect, useCallback } from 'react';
import { useShop } from '../../context/ShopContext';
import { ProductImage } from '../../components/Common/ProductImage';
import { INSERT_CONFIG } from '../../config/insertConfig';
import {
  fetchDashboardKpiCardsApi,
  fetchDashboardMonthlyRevenueApi,
  fetchDashboardPaymentDistributionApi,
  fetchDashboardTopSellingProductsApi,
  fetchDashboardRecentOrdersApi,
  DashboardKpiCardsData,
  DashboardMonthlyRevenueItem,
  DashboardPaymentDistributionItem,
  DashboardTopProductItem,
  DashboardRecentOrderItem,
} from '../../services/dashboardService';
import {
  AdminProductsModule,
  AdminCategoriesModule,
  AdminSubcategoriesModule,
  AdminBrandsModule,
  AdminInventoryModule,
} from './AdminCatalogModules';
import {
  AdminOrdersModule,
  AdminCustomersModule,
  AdminCouponsModule,
  AdminOffersModule,
  AdminBannersModule,
} from './AdminCommerceModules';
import {
  AdminReviewsModule,
  AdminReturnsModule,
  AdminPaymentsModule,
  AdminDeliveryModule,
  AdminReportsModule,
  AdminSettingsModule,
  AdminNotificationsModule,
  AdminServiceablePincodesModule,
  AdminAnnouncementBarModule,
  AdminFooterMenuSectionsModule,
  AdminFooterMenuItemsModule,
  AdminFooterTrustPillarsModule,
  AdminFaqsModule,
} from './AdminOperationsModules';
import {
  LayoutDashboard,
  Package,
  Layers,
  ListTree,
  Award,
  Boxes,
  ShoppingBag,
  Users,
  Tag,
  Sparkles,
  Image as ImageIcon,
  Star,
  RotateCcw,
  CreditCard,
  Truck,
  BarChart3,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  TrendingUp,
  IndianRupee,
  Clock,
  CheckCircle2,
  XCircle,
  Lock,
  ShieldCheck,
  ArrowRight,
  Bell,
  MapPin,
  Megaphone,
  PanelBottom,
  Link2,
  RefreshCw,
  HelpCircle,
} from 'lucide-react';

type AdminModuleId =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'subcategories'
  | 'brands'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'offers'
  | 'banners'
  | 'reviews'
  | 'returns'
  | 'payments'
  | 'delivery'
  | 'reports'
  | 'settings'
  | 'notifications'
  | 'pincodes'
  | 'announcements'
  | 'footer-sections'
  | 'footer-items'
  | 'footer-trust-pillars'
  | 'faqs';

interface SidebarGroup {
  label: string;
  items: { id: AdminModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    label: 'Overview',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Catalog & Stock',
    items: [
      { id: 'products', label: 'Products', icon: Package }, 
      { id: 'categories', label: 'Categories', icon: Layers },
      { id: 'subcategories', label: 'Subcategories', icon: ListTree },
      { id: 'brands', label: 'Brands', icon: Award },
      { id: 'inventory', label: 'Inventory', icon: Boxes },
    ],
  },
  {
    label: 'Sales & Growth',
    items: [
      { id: 'orders', label: 'Orders', icon: ShoppingBag },
      { id: 'customers', label: 'Customers', icon: Users },
      { id: 'coupons', label: 'Coupons', icon: Tag },
      { id: 'offers', label: 'Offers & Promos', icon: Sparkles },
      { id: 'banners', label: 'Hero Banners', icon: ImageIcon },
    ],
  },
  {
    label: 'Operations & Config',
    items: [
      { id: 'reviews', label: 'Reviews', icon: Star },
      { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
      { id: 'payments', label: 'Payments', icon: CreditCard },
      { id: 'delivery', label: 'Delivery Partners', icon: Truck },
      // { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
      { id: 'settings', label: 'Store Settings', icon: Settings },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'pincodes', label: 'Serviceable Pincodes', icon: MapPin },
      { id: 'announcements', label: 'Announcement Bar', icon: Megaphone },
      { id: 'footer-sections', label: 'Footer Sections', icon: PanelBottom },
      { id: 'footer-items', label: 'Footer Menu Items', icon: Link2 },
      { id: 'footer-trust-pillars', label: 'Footer Trust Pillars', icon: ShieldCheck },
      { id: 'faqs', label: 'FAQs', icon: HelpCircle },
    ],
  },
];

const MODULE_META: Record<AdminModuleId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Executive Operations Dashboard',
    subtitle: 'Real-time store KPIs, monthly revenue trends, and catalog performance.',
  },
  products: {
    title: 'Product Catalog Management',
    subtitle: 'Create, edit, inspect, filter, and export all marketplace SKUs.',
  },
  categories: {
    title: 'Department & Category Hierarchy',
    subtitle: 'Manage all 28+ storefront categories, subcategories, and visibility.',
  },
  subcategories: {
    title: 'Subcategory Management',
    subtitle: 'Create, organize, and assign subcategories under parent departments.',
  },
  brands: {
    title: 'Authorized Brand Partners',
    subtitle: 'Onboard international luxury houses and control featured brand status.',
  },
  inventory: {
    title: 'Warehouse Inventory Control',
    subtitle: 'Monitor low-stock alerts, adjust unit counts, and execute quick restocks.',
  },
  orders: {
    title: 'Order Fulfillment & Lifecycle',
    subtitle: 'Inspect manifests and transition orders across all 11 lifecycle statuses.',
  },
  customers: {
    title: 'Customer Directory & VIP Tiers',
    subtitle: 'Manage registered shoppers, loyalty tiers, and account access permissions.',
  },
  coupons: {
    title: 'Promo Codes & Coupon Engine',
    subtitle: 'Launch percentage or flat discount codes synced with Cart & Checkout.',
  },
  offers: {
    title: 'Offers & Flash Sale Campaigns',
    subtitle: 'Coordinate festival galas, flash drops, bank rebates, and BOGO offers.',
  },
  banners: {
    title: 'Homepage Hero Banner Studio',
    subtitle: 'Publish and manage promotional hero slides on the customer homepage.',
  },
  reviews: {
    title: 'Customer Review Moderation',
    subtitle: 'Approve, hide, delete, or respond officially to verified buyer reviews.',
  },
  returns: {
    title: 'Returns & Refund Resolution',
    subtitle: 'Schedule courier pickups, authorize refunds, and close return claims.',
  },
  payments: {
    title: 'Payment Transaction Ledger',
    subtitle: 'Audit captured UPI, Credit Card, Net Banking, and COD settlements.',
  },
  delivery: {
    title: 'Delivery Partners & Logistics',
    subtitle: 'Manage express aviation and white-glove fleets plus pincode coverage.',
  },
  reports: {
    title: 'Reports & Business Intelligence',
    subtitle: 'Generate downloadable CSV reports across sales, stock, and returns.',
  },
  settings: {
    title: 'Global Storefront Settings',
    subtitle: 'Configure GST rates, free shipping thresholds, COD, and guest checkout.',
  },
  notifications: {
    title: 'Notification Master',
    subtitle: 'Create, update, and manage system alert templates and target routes.',
  },
  pincodes: {
    title: 'Serviceable Pincodes',
    subtitle: 'Manage deliverable postal codes, Express Air, White-Glove, and COD coverage.',
  },
  announcements: {
    title: 'Storefront Announcement Bar',
    subtitle: 'Manage top-bar promotional announcements, linked coupons, and CTA routes.',
  },
  'footer-sections': {
    title: 'Footer Menu Sections',
    subtitle: 'Create and organize storefront footer columns and display order.',
  },
  'footer-items': {
    title: 'Footer Menu Items',
    subtitle: 'Manage footer navigation links, route parameters, external URLs, and highlights.',
  },
  'footer-trust-pillars': {
    title: 'Footer Trust Pillars',
    subtitle: 'Configure storefront trust badges, icons, titles, and assurance descriptions.',
  },
  faqs: {
    title: 'FAQ Knowledge Base',
    subtitle: 'Create, organize, and publish frequently asked questions by category.',
  },
};
export const AdminDashboard: React.FC = () => {
  const {
    isAdmin,
    authUser,
    signIn,
    quickDemoLogin,
    signOut,
    navigate,
    allProducts,
    categoriesList,
    storeSettings,
    formatPrice,
  } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string; company_code?: string })
      ?.userCompanyCode ||
    (storeSettings as { companyCode?: string; company_code?: string })?.companyCode ||
    (storeSettings as { company_code?: string })?.company_code ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string; location_code?: string })
      ?.userLocationCode ||
    (storeSettings as { locationCode?: string; location_code?: string })?.locationCode ||
    (storeSettings as { location_code?: string })?.location_code ||
    INSERT_CONFIG.location_code;

  const [activeModule, setActiveModule] = useState<AdminModuleId>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [kpiData, setKpiData] = useState<DashboardKpiCardsData | null>(null);
  const [monthlyRevenueData, setMonthlyRevenueData] = useState<DashboardMonthlyRevenueItem[]>([]);
  const [paymentDistData, setPaymentDistData] = useState<DashboardPaymentDistributionItem[]>([]);
  const [topProductsData, setTopProductsData] = useState<DashboardTopProductItem[]>([]);
  const [recentOrdersData, setRecentOrdersData] = useState<DashboardRecentOrderItem[]>([]);

  const loadDashboardData = useCallback(async () => {
    if (!isAdmin || !companyCode || !locationCode) return;
    setDashboardLoading(true);
    try {
      const payload = {
        company_code: companyCode,
        location_code: locationCode,
      };
      const [kpi, monthly, paymentDist, topProducts, recentOrders] = await Promise.all([
        fetchDashboardKpiCardsApi(payload),
        fetchDashboardMonthlyRevenueApi(payload),
        fetchDashboardPaymentDistributionApi(payload),
        fetchDashboardTopSellingProductsApi(payload),
        fetchDashboardRecentOrdersApi(payload),
      ]);
      setKpiData(kpi);
      setMonthlyRevenueData(monthly);
      setPaymentDistData(paymentDist);
      setTopProductsData(topProducts);
      setRecentOrdersData(recentOrders);
    } catch (err) {
      console.error('Failed to load dashboard backend metrics:', err);
    } finally {
      setDashboardLoading(false);
    }
  }, [isAdmin, companyCode, locationCode]);

  useEffect(() => {
    if (isAdmin && activeModule === 'dashboard') {
      loadDashboardData();
    }
  }, [isAdmin, activeModule, loadDashboardData]);

  // Admin Portal Login Gate State (User enters Email ID & Password)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await signOut();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const trimmedEmail = adminEmail.trim();
    if (!trimmedEmail || !adminPass) {
      setAuthError('Please enter both Admin Email and Password.');
      return;
    }

    setIsAuthenticating(true);
    try {
      const res = await signIn(trimmedEmail, adminPass);
      if (!res.success) {
        setAuthError(res.message);
        return;
      }
      if (res.user?.role !== 'admin') {
        signOut();
        setAuthError(
          'This account does not have Administrator privileges. Please sign in with an Admin account.'
        );
        return;
      }
      setAdminPass('');
    } finally {
      setIsAuthenticating(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
              YJK Enterprise Operations
            </span>
            <h1 className="text-xl font-bold font-display">Admin Console Access</h1>
            <p className="text-xs text-slate-400">
              Sign in with Executive credentials to manage products, orders, promotions, and analytics.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-300 block mb-1">Admin Email</label>
              <input
                type="email"
                required
                disabled={isAuthenticating}
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="Enter admin email address"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white outline-none focus:border-indigo-500 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-300 block mb-1">Password</label>
              <input
                type="password"
                required
                disabled={isAuthenticating}
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="Enter admin password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white outline-none focus:border-indigo-500 disabled:opacity-60"
              />
            </div>
            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{isAuthenticating ? 'Authenticating...' : 'Authenticate & Enter Console'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={() => quickDemoLogin('admin')}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-indigo-300 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>1-Click Demo Admin (Arjun Malhotra)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="w-full py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              ← Return to Customer Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Backend-driven Dashboard Metrics (sp_orders_hdr: EDC, EMR, EPMD, ETSP, ERO)
  const grossRevenue = kpiData?.Gross_Revenue ?? 0;
  const totalOrders = kpiData?.Total_Orders ?? 0;
  const avgOrderValue = kpiData?.Avg_Order_Value ?? 0;
  const registeredCustomers = kpiData?.Registered_Customers ?? 0;
  const activeCatalogSkus = kpiData?.Active_Catalog_SKUs ?? 0;
  const pendingOrders = kpiData?.Pending_InTransit_Orders ?? 0;
  const deliveredOrders = kpiData?.Delivered_Orders ?? 0;
  const cancelledOrders = kpiData?.Cancelled_Orders ?? 0;
  const netCapturedSales = kpiData?.Net_Captured_Sales ?? 0;
  const revenueGrowth = kpiData?.Revenue_Growth ?? null;

  const deliveryCompletionPct =
    totalOrders > 0 ? `${Math.round((deliveredOrders / totalOrders) * 100)}% of total orders` : 'No orders yet';

  const maxMonthlyRevenue = Math.max(
    ...monthlyRevenueData.map((m) => m.Monthly_Revenue),
    1
  );

  const totalPaymentTxns = paymentDistData.reduce(
    (sum, item) => sum + item.Transaction_Count,
    0
  );

  const renderDashboardOverview = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        <button
          type="button"
          disabled={dashboardLoading}
          onClick={loadDashboardData}
          className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${dashboardLoading ? 'animate-spin' : ''}`} />
          <span>{dashboardLoading ? 'Refreshing...' : 'Refresh Metrics'}</span>
        </button>
      </div>

      {/* 8 Enterprise KPI Cards (Mode: EDC) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Gross Revenue',
            value: formatPrice(grossRevenue),
            delta: `${(revenueGrowth ?? 0) > 0 ? '+' : ''}${revenueGrowth ?? 0}% vs last month`,
            deltaTone:
              (revenueGrowth ?? 0) > 0
                ? 'text-emerald-500 font-semibold'
                : (revenueGrowth ?? 0) < 0
                  ? 'text-rose-500 font-semibold'
                  : 'text-slate-400',
            icon: IndianRupee,
            tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50',
          },
          {
            label: 'Total Orders',
            value: totalOrders.toString(),
            delta: `Avg Order: ${formatPrice(avgOrderValue)}`,
            icon: ShoppingBag,
            tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50',
          },
          {
            label: 'Registered Customers',
            value: registeredCustomers.toString(),
            delta: 'Linked customer accounts',
            icon: Users,
            tone: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50',
          },
          {
            label: 'Active Catalog SKUs',
            value: activeCatalogSkus.toString(),
            delta: `${categoriesList.length} Departments`,
            icon: Package,
            tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50',
          },
          {
            label: 'Pending / In-Transit',
            value: pendingOrders.toString(),
            delta: 'Requires logistics tracking',
            icon: Clock,
            tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50',
          },
          {
            label: 'Delivered Orders',
            value: deliveredOrders.toString(),
            delta: deliveryCompletionPct,
            icon: CheckCircle2,
            tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50',
          },
          {
            label: 'Cancelled Orders',
            value: cancelledOrders.toString(),
            delta: 'Cancelled order count',
            icon: XCircle,
            tone: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50',
          },
          {
            label: 'Net Captured Sales',
            value: formatPrice(netCapturedSales),
            delta: `${totalPaymentTxns} paid orders`,
            icon: TrendingUp,
            tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-start justify-between gap-3"
            >
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block">
                  {kpi.label}
                </span>
                <div className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                  {kpi.value}
                </div>
                <span
                  className={`text-[11px] mt-1 block ${
                    'deltaTone' in kpi && kpi.deltaTone ? kpi.deltaTone : 'text-slate-400'
                  }`}
                >
                  {kpi.delta}
                </span>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpi.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row: Monthly Revenue (EMR) & Payment Distribution (EPMD) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Monthly Revenue Momentum ({new Date().getFullYear()})
              </h3>
              <p className="text-[11px] text-slate-500">
                Paid order revenue across the last 12 months
              </p>
            </div>
            {revenueGrowth !== null && (
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  revenueGrowth >= 0
                    ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50'
                    : 'text-rose-600 bg-rose-50 dark:bg-rose-950/50'
                }`}
              >
                {revenueGrowth >= 0 ? '+' : ''}
                {revenueGrowth}% MoM
              </span>
            )}
          </div>

          {monthlyRevenueData.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              {dashboardLoading ? 'Loading monthly revenue...' : 'No paid monthly revenue data yet.'}
            </div>
          ) : (
            <div className="h-44 flex items-end gap-4 pt-4">
              {monthlyRevenueData.map((m) => {
                const heightPct = Math.max(
                  8,
                  Math.round((m.Monthly_Revenue / maxMonthlyRevenue) * 100)
                );
                const shortMonth = m.Month_Name ? m.Month_Name.slice(0, 3) : `M${m.Revenue_Month}`;
                return (
                  <div
                    key={`${m.Revenue_Year}-${m.Revenue_Month}`}
                    title={`${m.Month_Name} ${m.Revenue_Year}: ${formatPrice(m.Monthly_Revenue)}`}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="text-[10px] font-semibold text-slate-400 tabular-nums truncate max-w-full">
                      {formatPrice(m.Monthly_Revenue)}
                    </span>
                    <div className="w-full max-w-[44px] bg-slate-100 dark:bg-slate-800 rounded-t-xl flex-1 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-indigo-600 rounded-t-xl transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">{shortMonth}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Payment Instrument Distribution
          </h3>
          {paymentDistData.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {dashboardLoading ? 'Loading payment mix...' : 'No paid transactions recorded yet.'}
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {paymentDistData.map((item) => {
                const pct =
                  totalPaymentTxns > 0
                    ? Math.round((item.Transaction_Count / totalPaymentTxns) * 100)
                    : 0;
                return (
                  <div key={item.Payment_Method} className="space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                        {item.Payment_Method}
                      </span>
                      <span className="tabular-nums text-slate-500 shrink-0">
                        {item.Transaction_Count} txns ({pct}%) · {formatPrice(item.Payment_Amount)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all"
                        style={{ width: `${Math.max(pct, 4)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div> */}
      </div>

      {/* Bottom Row: Top Selling Products (ETSP) & Recent Orders (ERO) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Top Flagship Products
            </h3>
            <button
              onClick={() => setActiveModule('products')}
              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              Manage Catalog →
            </button>
          </div>
          {topProductsData.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {dashboardLoading ? 'Loading top products...' : 'No paid product sales yet.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {topProductsData.slice(0, 5).map((p) => {
                const matchedProd = allProducts.find(
                  (ap) => ap.id.toLowerCase() === p.product_id.toLowerCase()
                );
                const imgSrc = matchedProd?.image || p.item_images || '';
                return (
                  <div
                    key={p.product_id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
                        <ProductImage
                          src={imgSrc}
                          alt={p.product_title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {p.product_title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.brand_name || 'Standard'} · {p.units_sold} sold
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold tabular-nums block">
                        {formatPrice(p.sales_amount)}
                      </span>
                      {p.MRP_Price > 0 && (
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          MRP {formatPrice(p.MRP_Price)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Customer Orders
            </h3>
            <button
              onClick={() => setActiveModule('orders')}
              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              Open Order Queue →
            </button>
          </div>
          {recentOrdersData.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {dashboardLoading ? 'Loading recent orders...' : 'No orders found.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentOrdersData.slice(0, 5).map((ord) => (
                <div
                  key={ord.order_id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-indigo-600">{ord.order_id}</div>
                    <div className="text-[11px] text-slate-500">
                      {ord.recipient_name || ord.user_id} · {ord.order_date}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold tabular-nums">{formatPrice(ord.total_amount)}</div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {ord.order_status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return renderDashboardOverview();
      case 'products':
        return <AdminProductsModule />;
      case 'categories':
        return <AdminCategoriesModule />;
      case 'subcategories':
        return <AdminSubcategoriesModule />;
      case 'brands':
        return <AdminBrandsModule />;
      case 'inventory':
        return <AdminInventoryModule />;
      case 'orders':
        return <AdminOrdersModule />;
      case 'customers':
        return <AdminCustomersModule />;
      case 'coupons':
        return <AdminCouponsModule />;
      case 'offers':
        return <AdminOffersModule />;
      case 'banners':
        return <AdminBannersModule />;
      case 'reviews':
        return <AdminReviewsModule />;
      case 'returns':
        return <AdminReturnsModule />;
      case 'payments':
        return <AdminPaymentsModule />;
      case 'delivery':
        return <AdminDeliveryModule />;
      case 'reports':
        return <AdminReportsModule />;
      case 'settings':
        return <AdminSettingsModule />;  
      case 'notifications':
        return <AdminNotificationsModule />;
      case 'pincodes':
        return <AdminServiceablePincodesModule />;
      case 'announcements':
        return <AdminAnnouncementBarModule />;
      case 'footer-sections':
        return <AdminFooterMenuSectionsModule />;
      case 'footer-items':
        return <AdminFooterMenuItemsModule />;
      case 'footer-trust-pillars':
        return <AdminFooterTrustPillarsModule />;
      case 'faqs':
        return <AdminFaqsModule />;
      default:
        return renderDashboardOverview();
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-950 text-slate-300 border-r border-slate-800">
      <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-black flex items-center justify-center text-sm">
            Y
          </div>
          <div>
            <div className="text-sm font-black tracking-wide text-white leading-none">
              YJK ADMIN
            </div>
            <span className="text-[10px] text-indigo-400 font-semibold">Enterprise Console</span>
          </div>
        </div>
        <button
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveModule(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-slate-800 space-y-1.5 shrink-0">
        <button
          onClick={() => navigate('home')}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-900 cursor-pointer"
        >
          <ExternalLink className="w-4 h-4 text-indigo-400" />
          <span>View Customer Storefront</span>
        </button>
        <button
          onClick={signOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-950/40 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="flex-1 bg-slate-950/70 backdrop-blur-xs"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb Bar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {MODULE_META[activeModule].title}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block truncate">
                {MODULE_META[activeModule].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => navigate('home')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-indigo-600" />
              <span>Storefront</span>
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                {authUser?.name?.charAt(0) || 'A'}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                  {authUser?.name || 'Admin Executive'}
                </div>
                <div className="text-[10px] text-indigo-600 font-semibold">Executive Admin</div>
              </div>
            </div>

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              title={isLoggingOut ? 'Signing Out...' : 'Sign Out'}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {renderActiveModule()}
        </main>
      </div>
    </div>
  );
};
