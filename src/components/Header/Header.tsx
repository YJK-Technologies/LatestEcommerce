// Header.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Address } from '../../types';
import { INSERT_CONFIG } from '../../config/insertConfig';
import { fetchUserCustomerDetails } from '../../services/addressService';
import { getStoreSettingsApi } from '../../services/storeSettingsService';
import { useShop } from '../../context/ShopContext';
import {Search,MapPin,Heart,ShoppingBag,Bell,User,Sun,Moon,ChevronDown,Layers,Sparkles,Percent,SlidersHorizontal,ShieldCheck,Package,HelpCircle,X,ArrowRight,TrendingUp,Clock,LogOut,LogIn,} from 'lucide-react';
import {AnnouncementBarItem,fetchActiveAnnouncementBarsApi,} from '../../services/announcementBarService';
import {fetchTrendingSearchesApi,TrendingSearchItem,} from '../../services/recentSearchService';

export const Header: React.FC = () => {
  const {
    activeRoute,
    navigate,
    cartTotalCount,
    cartGrandTotal,
    wishlist,
    comparedProducts,
    unreadNotificationsCount,
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    userProfile,
    isAuthenticated,
    isAdmin,
    signOut,
    categoriesList,
    searchQuery,
    setSearchQuery,
    recentSearches,
    addRecentSearch,
    removeRecentSearchItem,
    clearRecentSearches,
    theme,
    toggleTheme,
    currency,
    toggleCurrency,
    formatPrice,
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    setSelectedCategorySlug,
    storeSettings,
  } = useShop();

  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedSearchCat, setSelectedSearchCat] = useState('All');
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [brandName, setBrandName] = useState(storeSettings?.storeName || 'YJK');
  const [brandLogo, setBrandLogo] = useState<string>(
    (storeSettings as any)?.companyLogo || ''
  );

  const [announcements, setAnnouncements] = useState<AnnouncementBarItem[]>([]);
  const [activeAnnIdx, setActiveAnnIdx] = useState(0);

  const activeCompanyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string })?.userCompanyCode ||
    (storeSettings as { companyCode?: string })?.companyCode ||
    INSERT_CONFIG.company_code;

  const activeLocationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string })?.userLocationCode ||
    (storeSettings as { locationCode?: string })?.locationCode ||
    INSERT_CONFIG.location_code;

  useEffect(() => {
    if (!activeCompanyCode || !activeLocationCode) return;
    let active = true;

    fetchActiveAnnouncementBarsApi({
      company_code: activeCompanyCode,
      location_code: activeLocationCode,
    }).then((list) => {
      if (!active) return;
      setAnnouncements(list);
      setActiveAnnIdx(0);
    });

    return () => {
      active = false;
    };
  }, [activeCompanyCode, activeLocationCode]);

  const [trendingSearches, setTrendingSearches] = useState<TrendingSearchItem[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(false);

  useEffect(() => {
    if (!isSearchFocused || !activeCompanyCode || !activeLocationCode) return;
    let active = true;

    setTrendingLoading(true);
    fetchTrendingSearchesApi({
      company_code: activeCompanyCode,
      location_code: activeLocationCode,
    })
      .then((list) => {
        if (active) setTrendingSearches(list);
      })
      .finally(() => {
        if (active) setTrendingLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isSearchFocused, activeCompanyCode, activeLocationCode]);

  // Auto-rotate announcements every 5 seconds when multiple active rows exist
  useEffect(() => {
    if (announcements.length <= 1) return;
    const timer = setInterval(() => {
      setActiveAnnIdx((prev) => (prev + 1) % announcements.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [announcements.length]);

  const currentAnnouncement = announcements[activeAnnIdx] || null;

  const [failedCatImages, setFailedCatImages] = useState<Record<string, boolean>>({});

  const [backendAddresses, setBackendAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState<{
    city: string;
    pincode: string;
    state?: string;
  } | null>(null);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);

  const userCode = String(
    (userProfile as any)?.user_code ||
      (userProfile as any)?.id ||
      userProfile?.email ||
      ''
  );

  // Sync brand name & company logo from tbl_store_settings + tbl_company_info_hdr
  useEffect(() => {
    let active = true;
    getStoreSettingsApi(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code)
      .then((data) => {
        if (!active || !data) return;
        if (data.storeName) setBrandName(data.storeName);
        if (data.companyLogo) setBrandLogo(data.companyLogo);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Also reflect live updates if admin edits storeSettings in the same session
  useEffect(() => {
    if (storeSettings?.storeName) {
      setBrandName(storeSettings.storeName);
    }
    if ((storeSettings as any)?.companyLogo) {
      setBrandLogo((storeSettings as any).companyLogo);
    }
  }, [storeSettings]);

  // Fallback: detect current GPS location + reverse geocode city & pincode
  const detectCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setIsDetectingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          const addr = data?.address || {};
          const city =
            addr.city ||
            addr.town ||
            addr.village ||
            addr.county ||
            addr.state_district ||
            'Current Location';
          const pincode = addr.postcode || '';
          const state = addr.state || '';
          setDetectedLocation({ city, pincode, state });
        } catch {
          setDetectedLocation({ city: 'Current Location', pincode: '' });
        } finally {
          setIsDetectingLocation(false);
        }
      },
      () => {
        setIsDetectingLocation(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }, []);

  // Load saved addresses for the logged-in user; fallback to current location if none
  const loadUserAddresses = useCallback(async () => {
    if (!isAuthenticated || !userCode) {
      setBackendAddresses([]);
      detectCurrentLocation();
      return;
    }

    setAddressesLoading(true);
    try {
      const list = await fetchUserCustomerDetails(
        {
          company_code: INSERT_CONFIG.company_code,
          user_code: userCode,
          location_code: INSERT_CONFIG.location_code,
        },
        userProfile?.phone || ''
      );

      setBackendAddresses(list);

      if (list.length > 0) {
        const defaultAddr = list.find((a) => a.isDefault) || list[0];
        setSelectedAddressId(defaultAddr.id);
      } else {
        detectCurrentLocation();
      }
    } catch {
      // No customer_code linked or no addresses found -> show current location
      setBackendAddresses([]);
      detectCurrentLocation();
    } finally {
      setAddressesLoading(false);
    }
  }, [isAuthenticated, userCode, userProfile?.phone, setSelectedAddressId, detectCurrentLocation]);

  useEffect(() => {
    loadUserAddresses();
  }, [loadUserAddresses]);

  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const clickedDesktopSearch = desktopSearchRef.current?.contains(target);
      const clickedMobileSearch = mobileSearchRef.current?.contains(target);
      if (!clickedDesktopSearch && !clickedMobileSearch) {
        setIsSearchFocused(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setIsAccountOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    addRecentSearch(searchQuery.trim(), selectedSearchCat);
    setIsSearchFocused(false);
    navigate('products', { q: searchQuery.trim(), cat: selectedSearchCat });
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      setIsAccountOpen(false);
      await signOut();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleCloseToHome = () => {
    setIsAccountOpen(false);
    setIsNotifOpen(false);
    setIsSearchFocused(false);
    setIsMegaMenuOpen(false);
    setIsLocationModalOpen(false);
    setSelectedCategorySlug(null);
    setSearchQuery('');
    navigate('home');
  };

  const currentAddress =
    backendAddresses.find((a) => a.id === selectedAddressId) ||
    backendAddresses.find((a) => a.isDefault) ||
    backendAddresses[0] ||
    null;

  const deliverToLabel = currentAddress
    ? currentAddress.name?.split(' ')[0] || 'User'
    : isAuthenticated
    ? userProfile?.name?.split(' ')[0] || 'User'
    : 'Current Location';

  const deliverToLocationText = currentAddress
    ? `${currentAddress.city} ${currentAddress.pincode}`.trim()
    : detectedLocation
    ? `${detectedLocation.city} ${detectedLocation.pincode}`.trim()
    : isDetectingLocation
    ? 'Detecting...'
    : 'Select Location';

  const visibleCategoriesCount = categoriesList.filter((c) => c.status !== 'Hidden').length;

  const renderSearchDropdown = () => {
    if (!isSearchFocused) return null;

    return (
      <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 z-50">
        {isAuthenticated && recentSearches.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Recent Searches
              </span>
              <button
                type="button"
                onClick={clearRecentSearches}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-[11px] normal-case cursor-pointer"
              >
                Clear All
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {recentSearches.map((item) => (
                <div
                  key={item.search_id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery(item.search_query);
                      setIsSearchFocused(false);
                      navigate('products', {
                        q: item.search_query,
                        ...(item.search_category && item.search_category !== 'All'
                          ? { cat: item.search_category }
                          : {}),
                      });
                    }}
                    className="cursor-pointer"
                  >
                    {item.search_query}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRecentSearchItem(item.search_id);
                    }}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label={`Remove ${item.search_query}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-indigo-500" /> Trending Searches
          </div>

          {trendingLoading && trendingSearches.length === 0 ? (
            <p className="text-xs text-slate-400 py-1.5 px-2">Loading trending searches...</p>
          ) : trendingSearches.length === 0 ? (
            <p className="text-xs text-slate-400 py-1.5 px-2">No trending searches yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 text-xs text-slate-600 dark:text-slate-300">
              {trendingSearches.map((item, idx) => (
                <button
                  key={`${item.search_query}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSearchQuery(item.search_query);
                    addRecentSearch(item.search_query, selectedSearchCat);
                    setIsSearchFocused(false);
                    navigate('products', { q: item.search_query });
                  }}
                  className="text-left py-1.5 px-2 rounded-md hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate cursor-pointer"
                >
                  {item.search_query}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      {/* Top Announcement Bar */}
      {currentAnnouncement && (
        <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 text-white text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-6">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden">
              {currentAnnouncement.announcement_title && (
                <span className="flex items-center gap-1 font-semibold text-amber-400 shrink-0">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  {currentAnnouncement.announcement_title}
                </span>
              )}

              {currentAnnouncement.announcement_message && (
                <span className="hidden md:inline text-slate-300 truncate">
                  {currentAnnouncement.announcement_message}
                </span>
              )}

              {currentAnnouncement.coupon_code && (
                <>
                  <span className="hidden lg:inline text-slate-400">·</span>
                  <span className="hidden sm:inline text-slate-300 shrink-0">
                    Code:{' '}
                    <strong className="text-white underline decoration-amber-400 font-mono">
                      {currentAnnouncement.coupon_code}
                    </strong>
                  </span>
                </>
              )}

              {currentAnnouncement.link_text && currentAnnouncement.link_route && (
                <button
                  type="button"
                  onClick={() => navigate(currentAnnouncement.link_route)}
                  className="text-amber-300 hover:text-amber-200 font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ml-1"
                >
                  {currentAnnouncement.link_text} →
                </button>
              )}
            </div>

            {announcements.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                {announcements.map((item, idx) => (
                  <button
                    key={item.announcement_id}
                    type="button"
                    onClick={() => setActiveAnnIdx(idx)}
                    aria-label={`Show announcement ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeAnnIdx
                        ? 'w-4 bg-amber-400'
                        : 'w-1.5 bg-slate-600 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Header Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3.5">
        <div className="flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          {/* Brand Logo + Location */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedCategorySlug(null);
                setSearchQuery('');
                navigate('home');
              }}
              className="flex items-center gap-1.5 sm:gap-2 group cursor-pointer text-left shrink-0"
            >
              {brandLogo ? (
                <img
                  src={brandLogo}
                  alt={brandName}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-contain bg-white p-1 shadow-md group-hover:scale-105 transition-transform"
                />
              ) : (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-indigo-900 via-indigo-700 to-indigo-500 text-white flex items-center justify-center font-bold text-lg sm:text-xl shadow-md group-hover:scale-105 transition-transform">
                  {brandName.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <span className="text-xl sm:text-2xl font-extrabold tracking-tight font-display bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-800 dark:from-white dark:via-indigo-200 dark:to-slate-200 bg-clip-text text-transparent leading-none block">
                  {brandName}
                </span>
                <span className="block text-[8px] sm:text-[9px] uppercase tracking-widest font-semibold text-indigo-800 dark:text-indigo-400 mt-0.5">
                  Grand Luxury
                </span>
              </div>
            </button>

            {/* Delivery Location Selector (Tablet & Desktop) */}
            <button
              type="button"
              onClick={() => {
                setIsLocationModalOpen(true);
                loadUserAddresses();
              }}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
            >
              <MapPin className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" />
              <div className="text-xs leading-tight">
                <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                  Deliver to {deliverToLabel}
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate max-w-[140px]">
                  {deliverToLocationText}
                </span>
              </div>
            </button>
          </div>

          {/* Desktop / Tablet Search Bar */}
          <div ref={desktopSearchRef} className="hidden sm:block flex-1 max-w-2xl relative min-w-0">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20 transition-all overflow-hidden shadow-xs"
            >
              <div className="hidden md:block border-r border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                <select
                  value={selectedSearchCat}
                  onChange={(e) => setSelectedSearchCat(e.target.value)}
                  className="bg-transparent outline-none cursor-pointer pr-1 max-w-[130px]"
                >
                  <option value="All" className="dark:bg-slate-800">All Categories</option>
                  {categoriesList.slice(0, 12).map((c) => (
                    <option key={c.id} value={c.name} className="dark:bg-slate-800">
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                placeholder=""
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                className="w-full min-w-0 bg-transparent px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 mr-1 cursor-pointer shrink-0"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 transition-colors flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {renderSearchDropdown()}
          </div>

          {/* Action Zone */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Compare Badge */}
            {comparedProducts.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('compare')}
                className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
                title="Compare Products"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Compare ({comparedProducts.length})</span>
              </button>
            )}

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Toggle Dark Mode"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Wishlist */}
            <button
              type="button"
              onClick={() => navigate('wishlist')}
              className="hidden xs:flex sm:flex p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative cursor-pointer"
              title="Wishlist"
              aria-label="Wishlist"
            >
              <Heart className="w-4 h-4 sm:w-5 sm:h-5" />
              {wishlist.length > 0 && (
                <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* Notification Bell Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setIsNotifOpen(!isNotifOpen)}
                className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative cursor-pointer"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-indigo-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 mt-2 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-4 z-50">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      Notifications
                      {unreadNotificationsCount > 0 && (
                        <span className="text-xs bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full font-bold">
                          {unreadNotificationsCount} new
                        </span>
                      )}
                    </div>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsAsRead}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto mt-2">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => {
                            markNotificationAsRead(item.id);
                            if (item.link) {
                              setIsNotifOpen(false);
                              navigate(item.link);
                            }
                          }}
                          className={`py-3 px-2 rounded-lg cursor-pointer transition-colors ${
                            !item.read
                              ? 'bg-indigo-50/50 dark:bg-indigo-950/20'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {item.title}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {item.date}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                            {item.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Shopping Cart Button */}
            <button
              type="button"
              onClick={() => navigate('cart')}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-all shadow-xs cursor-pointer group shrink-0"
              title="Shopping Cart"
              aria-label="Shopping Cart"
            >
              <div className="relative">
                <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform" />
                {cartTotalCount > 0 && (
                  <span className="absolute -top-2 -right-2 w-4 h-4 bg-amber-500 text-slate-950 text-[10px] font-black rounded-full flex items-center justify-center">
                    {cartTotalCount}
                  </span>
                )}
              </div>
              <div className="hidden md:block text-left text-xs leading-none">
                <span className="block text-[10px] opacity-75">Cart</span>
                <span className="font-bold">{formatPrice(cartGrandTotal)}</span>
              </div>
            </button>

            {/* Account & Auth Zone */}
            {!isAuthenticated ? (
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('auth', { mode: 'signin' })}
                  className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('auth', { mode: 'signup' })}
                  className="hidden md:flex items-center px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                >
                  Register
                </button>
              </div>
            ) : (
              <div ref={accountRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAccountOpen(!isAccountOpen)}
                  className="flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {userProfile?.avatar ? (
                    <img
                      src={userProfile.avatar}
                      alt={userProfile.name}
                      className="w-7 h-7 rounded-full object-cover ring-2 ring-indigo-600/30"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center ring-2 ring-indigo-600/30">
                      {userProfile?.name?.trim()?.charAt(0)?.toUpperCase() || 'A'}
                    </div>
                  )}

                  <span className="hidden md:inline text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {userProfile.name.split(' ')[0]}
                  </span>

                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:inline" />
                </button>

                {isAccountOpen && (
                  <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 mt-2 sm:w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3 z-50">
                    <div className="p-3 bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/40 rounded-xl mb-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {userProfile.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {userProfile.email}
                      </div>
                      <span className="inline-block mt-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                        {isAdmin ? 'Admin Executive' : userProfile.tier}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountOpen(false);
                          navigate('account');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                      >
                        <User className="w-4 h-4 text-indigo-500" />
                        My Profile & Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountOpen(false);
                          navigate('orders');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                      >
                        <Package className="w-4 h-4 text-indigo-500" />
                        My Orders & Live Tracking
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountOpen(false);
                          navigate('wishlist');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                      >
                        <Heart className="w-4 h-4 text-indigo-500" />
                        My Wishlist ({wishlist.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountOpen(false);
                          navigate('offers');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                      >
                        <Percent className="w-4 h-4 text-indigo-500" />
                        Coupons & Privileges
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountOpen(false);
                          navigate('support');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                      >
                        <HelpCircle className="w-4 h-4 text-indigo-500" />
                        Help & Concierge Support
                      </button>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAccountOpen(false);
                            navigate('admin');
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-700 transition-colors cursor-pointer shadow-xs"
                        >
                          <span className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4" />
                            Admin Console
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isLoggingOut}
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50 font-semibold text-left transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{isLoggingOut ? 'Signing Out...' : 'Sign Out / Logout'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Close / Return to Home Button */}
            {activeRoute !== 'home' && (
              <button
                type="button"
                onClick={handleCloseToHome}
                title="Close & Return to Home"
                aria-label="Close and return to Home"
                className="p-1.5 sm:p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 dark:hover:border-rose-900/60 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Dedicated Mobile Search & Location Strip (< 640px) */}
        <div ref={mobileSearchRef} className="sm:hidden mt-2.5 flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => {
              setIsLocationModalOpen(true);
              loadUserAddresses();
            }}
            className="flex items-center gap-1 px-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shrink-0 max-w-[110px]"
            title="Select Delivery Location"
          >
            <MapPin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="truncate">
              {currentAddress?.city || detectedLocation?.city || 'Location'}
            </span>
          </button>

          <form
            onSubmit={handleSearchSubmit}
            className="flex-1 min-w-0 flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20 transition-all overflow-hidden"
          >
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 transition-colors flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Search"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>

          {renderSearchDropdown()}
        </div>
      </div>

      {/* Mega Menu Navigation Bar */}
      <div className="border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between text-[11px] sm:text-xs font-semibold overflow-x-auto no-scrollbar py-2 gap-3 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setIsMegaMenuOpen(true)}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
            >
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 dark:text-indigo-400" />
              <span>All {visibleCategoriesCount} Categories</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            </button>

            {categoriesList
              .filter((c) => c.status !== 'Hidden')
              .slice(0, 9)
              .map((cat) => (
                <button
                  key={cat.id || cat.slug}
                  type="button"
                  onClick={() => {
                    setSelectedCategorySlug(cat.slug);
                    navigate('products', { cat: cat.name });
                  }}
                  className="whitespace-nowrap px-2 py-1 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                >
                  {cat.name}
                </button>
              ))}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('offers')}
              className="flex items-center gap-1 text-amber-600 dark:text-amber-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              <Percent className="w-3.5 h-3.5" />
              <span>Festival Offers</span>
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-bold whitespace-nowrap"
            >
              Admin Dashboard
            </button>
          </div>
        </div>
      </div>

      {/* Mega Menu Modal / Full Catalog Drawer */}
      {isMegaMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-start justify-center sm:pt-16 p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-6xl max-h-[85vh] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-display truncate">
                  {brandName} Categories
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Browse over {visibleCategoriesCount} luxury curated Categories and premium international brand boutiques.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMegaMenuOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer shrink-0"
                aria-label="Close categories"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {categoriesList
                .filter((c) => c.status !== 'Hidden')
                .map((cat) => (
                  <div
                    key={cat.id}
                    className="group p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategorySlug(cat.slug);
                        setIsMegaMenuOpen(false);
                        navigate('products', { cat: cat.name });
                      }}
                      className="flex items-center gap-3 w-full text-left cursor-pointer mb-2"
                    >
                      {cat.image && cat.image.trim() && !failedCatImages[cat.id] ? (
                        <img
                          src={cat.image}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedCatImages((prev) => ({ ...prev, [cat.id]: true }))
                          }
                          className="w-10 h-10 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0">
                          <ShoppingBag className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                          {cat.name}
                        </h4>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          {cat.productCount} Items
                        </span>
                      </div>
                    </button>

                    <ul className="text-xs space-y-1 text-slate-500 dark:text-slate-400 pl-2 border-l border-slate-200 dark:border-slate-800">
                      {cat.subcategories.slice(0, 4).map((sub, i) => (
                        <li key={i}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategorySlug(cat.slug);
                              setIsMegaMenuOpen(false);
                              navigate('products', { cat: cat.name, sub });
                            }}
                            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left block truncate w-full"
                          >
                            {sub}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Location Modal */}
      {isLocationModalOpen &&
        createPortal(
          <div
            onClick={(e) => {
              e.stopPropagation();
              setIsLocationModalOpen(false);
            }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 w-full max-w-md h-[460px] max-h-[85vh] flex flex-col rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-3 shrink-0">
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-indigo-600" />
                  Select Delivery Destination
                </h3>
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                  aria-label="Close location modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 shrink-0">
                Delivery schedules and inventory availability are calculated based on your pin code.
              </p>

              <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 mb-4">
                {addressesLoading ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Loading saved addresses...
                  </div>
                ) : backendAddresses.length > 0 ? (
                  backendAddresses.map((addr) => (
                    <div
                      key={addr.id}
                      onClick={() => {
                        setSelectedAddressId(addr.id);
                        setIsLocationModalOpen(false);
                      }}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        currentAddress?.id === addr.id
                          ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 ring-1 ring-indigo-600'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {addr.name} ({addr.type})
                        </span>
                        {addr.isDefault && (
                          <span className="text-[10px] bg-indigo-600 text-white px-1.5 py-0.5 rounded font-medium shrink-0">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-1">
                        {addr.addressLine}
                        {addr.locality ? `, ${addr.locality}` : ''}
                      </p>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {[addr.city, addr.state].filter(Boolean).join(', ')}
                        {addr.pincode ? ` - ${addr.pincode}` : ''}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                        Current Location
                      </span>
                      <button
                        type="button"
                        onClick={detectCurrentLocation}
                        className="text-[11px] text-indigo-600 hover:underline font-semibold cursor-pointer"
                      >
                        {isDetectingLocation ? 'Detecting...' : 'Refresh GPS'}
                      </button>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">
                      {detectedLocation
                        ? [detectedLocation.city, detectedLocation.state, detectedLocation.pincode]
                            .filter(Boolean)
                            .join(', ')
                        : 'No saved addresses found for this account. Allow location access or add a delivery address below.'}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsLocationModalOpen(false);
                  navigate('account');
                }}
                className="w-full py-2.5 rounded-xl border border-dashed border-indigo-400 dark:border-indigo-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                + Add or Manage Saved Addresses
              </button>
            </div>
          </div>,
          document.body
        )}
    </header>
  );
};