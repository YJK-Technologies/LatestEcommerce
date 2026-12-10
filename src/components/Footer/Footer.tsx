// Footer.tsx
import React, { useState, useEffect } from 'react';
import { INSERT_CONFIG } from '../../config/insertConfig';
import { getStoreSettingsApi } from '../../services/storeSettingsService';
import { useShop } from '../../context/ShopContext';
import {ShieldCheck,Truck,RotateCcw,CreditCard,ChevronUp,ArrowRight,Sparkles,} from 'lucide-react';
import {FooterMenuItem,fetchActiveFooterMenuItemsApi,} from '../../services/footerMenuService';

export const Footer: React.FC = () => {
const { navigate, showToast, storeSettings } = useShop();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [brandName, setBrandName] = useState(storeSettings?.storeName || '');
  const [brandLogo, setBrandLogo] = useState<string>(
    (storeSettings as { companyLogo?: string })?.companyLogo || ''
  );
  const [brandDescription, setBrandDescription] = useState<string>(
    (storeSettings as { companyDescription?: string })?.companyDescription || ''
  );

  useEffect(() => {
    let active = true;
    getStoreSettingsApi(INSERT_CONFIG.company_code, INSERT_CONFIG.location_code)
      .then((data) => {
        if (!active || !data) return;
        if (data.storeName) setBrandName(data.storeName);
        if (data.companyLogo) setBrandLogo(data.companyLogo);
        if (data.companyDescription) setBrandDescription(data.companyDescription);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (storeSettings?.storeName) setBrandName(storeSettings.storeName);
    if ((storeSettings as { companyLogo?: string })?.companyLogo) {
      setBrandLogo((storeSettings as { companyLogo?: string }).companyLogo || '');
    }
    if ((storeSettings as { companyDescription?: string })?.companyDescription) {
      setBrandDescription(
        (storeSettings as { companyDescription?: string }).companyDescription || ''
      );
    }
  }, [storeSettings]);

  const [footerItems, setFooterItems] = useState<FooterMenuItem[]>([]);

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

    fetchActiveFooterMenuItemsApi({
      company_code: activeCompanyCode,
      location_code: activeLocationCode,
    }).then((list) => {
      if (!active) return;
      setFooterItems(list);
    });

    return () => {
      active = false;
    };
  }, [activeCompanyCode, activeLocationCode]);

  // Group flat rows by section_id while preserving order
  const groupedSections = Array.from(
    footerItems.reduce((map, item) => {
      const existing = map.get(item.section_id);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.section_id, {
          section_id: item.section_id,
          section_title: item.section_title,
          items: [item],
        });
      }
      return map;
    }, new Map<number, { section_id: number; section_title: string; items: FooterMenuItem[] }>())
      .values()
  );

  const handleMenuItemClick = (item: FooterMenuItem) => {
    if (!item.link_route) return;
    if (item.route_param_key && item.route_param_value) {
      navigate(item.link_route, { [item.route_param_key]: item.route_param_value });
    } else {
      navigate(item.link_route);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes('@')) {
      showToast('Newsletter', 'Please enter a valid email address', 'error');
      return;
    }
    showToast('Subscribed!', 'Welcome to YJK Private Client newsletters. Check your inbox.', 'success');
    setNewsletterEmail('');
  };

  return (
    <footer className="bg-slate-950 text-slate-400 text-xs border-t border-slate-800 transition-colors">
      {/* Back to Top */}
      <button
        onClick={scrollToTop}
        className="w-full py-3 bg-slate-900/80 hover:bg-slate-900 text-slate-300 hover:text-white flex items-center justify-center gap-1.5 font-semibold text-xs transition-colors border-b border-slate-800 cursor-pointer"
      >
        <span>Back to top</span>
        <ChevronUp className="w-4 h-4" />
      </button>

      {/* Trust Pillar Strip */}
      <div className="border-b border-slate-900 py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-left">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-950/60 text-indigo-400 border border-indigo-900/50">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-white font-bold text-sm">100% Genuine Certified</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Direct-sourced from luxury brand ateliers & verified makers.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-950/60 text-indigo-400 border border-indigo-900/50">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-white font-bold text-sm">White-Glove Shipping</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Complimentary insured express delivery on orders over ₹1,000.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-950/60 text-indigo-400 border border-indigo-900/50">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-white font-bold text-sm">10-Day Easy Returns</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Doorstep pickup with instantaneous source refund issuance.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-950/60 text-indigo-400 border border-indigo-900/50">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-white font-bold text-sm">256-Bit SSL Security</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                End-to-end encrypted tokenization with instant banking UPI.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Directory */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand Col */}
          <div className="lg:col-span-2 pr-4">
            <div className="flex items-center gap-2 mb-3">
              {brandLogo ? (
                <img
                  src={brandLogo}
                  alt={brandName}
                  className="w-8 h-8 rounded-lg object-contain bg-white p-0.5"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-base">
                  {brandName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-xl font-bold tracking-tight text-white font-display">
                {brandName}
              </span>
            </div>
            {brandDescription && (
              <p className="text-xs text-slate-400 leading-relaxed mb-4 max-w-sm">
                {brandDescription}
              </p>
            )}
          </div>

          {/* Dynamic Footer Menu Sections */}
          {groupedSections.map((section) => (
            <div key={section.section_id}>
              <h5 className="font-bold text-white text-xs uppercase tracking-wider mb-3">
                {section.section_title}
              </h5>
              <ul className="space-y-2 text-xs">
                {section.items.map((item) => (
                  <li key={item.menu_item_id}>
                    {item.navigation_type === 'ROUTE' && item.link_route ? (
                      <button
                        type="button"
                        onClick={() => handleMenuItemClick(item)}
                        className={
                          item.highlight_flag
                            ? 'text-indigo-400 hover:text-indigo-300 font-bold transition-colors cursor-pointer flex items-center gap-1.5 text-left'
                            : 'hover:text-white transition-colors cursor-pointer text-left'
                        }
                      >
                        {item.highlight_flag && <Sparkles className="w-3 h-3 shrink-0" />}
                        <span>{item.item_text}</span>
                      </button>
                    ) : item.navigation_type === 'EXTERNAL' && item.external_url ? (
                      <a
                        href={item.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={
                          item.highlight_flag
                            ? 'text-amber-400 hover:text-amber-300 font-semibold transition-colors inline-flex items-center gap-1'
                            : 'hover:text-white transition-colors'
                        }
                      >
                        {item.item_text}
                      </a>
                    ) : (
                      <span className="text-slate-500">{item.item_text}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar with payment logos simulation */}
        {/* <div className="mt-12 pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <div>
            © 2026 YJK International Retail Group. UI Template & Workflow Demonstration Platform.
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
              UPI
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
              VISA
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
              MASTERCARD
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
              AMEX
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
              NETBANKING
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
              COD
            </span>
          </div>
        </div> */}
      </div>
    </footer>
  );
};
