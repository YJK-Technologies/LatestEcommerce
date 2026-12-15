// AccountPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useShop } from '../../context/ShopContext';
import { Address } from '../../types';
import {User,MapPin,Crown,ShieldCheck,Plus,Trash2,Check,LogOut,LogIn,} from 'lucide-react';
import {fetchCountriesMaster,fetchStateMaster,CountryOption,} from '../../services/attributeMasterService';
import {createCustomerAddressLink,fetchUserCustomerDetails,deleteCustomerAddress,setDefaultCustomerAddressApi,} from '../../services/addressService';
import { INSERT_CONFIG } from '../../config/insertConfig';

export const AccountPage: React.FC = () => {
  const {
    userProfile,
    isAuthenticated,
    isAdmin,
    signOut,
    updateProfile,
    navigate,
    showToast,
    storeSettings,
  } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string })?.userCompanyCode ||
    (storeSettings as { userCompanyCode?: string; companyCode?: string })?.companyCode ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string })?.userLocationCode ||
    (storeSettings as { userLocationCode?: string; locationCode?: string })?.locationCode ||
    INSERT_CONFIG.location_code;

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [name, setName] = useState(userProfile.name);
  const [email, setEmail] = useState(userProfile.email);
  const [phone, setPhone] = useState(userProfile.phone);

  // Backend saved addresses state
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);

  const [isNewAddressOpen, setIsNewAddressOpen] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  const [deletingAddressId, setDeletingAddressId] = useState<string | null>(null);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);

  const [addrName, setAddrName] = useState(userProfile.name);
  const [addrPhone, setAddrPhone] = useState(userProfile.phone);
  const [addrLine1, setAddrLine1] = useState('');
  const [addrLine2, setAddrLine2] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPincode, setAddrPincode] = useState('');

  const [origin, setOrigin] = useState('');
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);

  const [statesLoading, setStatesLoading] = useState(true);
  const [stateOptions, setStateOptions] = useState<Array<{ value: string; label: string }>>([]);

  const userCode = String(
    (userProfile as any).user_code ||
      (userProfile as any).id ||
      userProfile.email ||
      ''
  );

  // Load saved addresses from backend
  const loadBackendAddresses = useCallback(async () => {
    if (!isAuthenticated || !userCode || !companyCode) return;
    setAddressesLoading(true);
    try {
      const list = await fetchUserCustomerDetails(
        {
          company_code: companyCode,
          user_code: userCode,
          location_code: locationCode,
        },
        userProfile.phone
      );
      setSavedAddresses(list);
    } catch (error: any) {
      showToast?.(error.message || 'Unable to fetch saved addresses', 'error');
    } finally {
      setAddressesLoading(false);
    }
  }, [isAuthenticated, userCode, companyCode, locationCode, userProfile.phone, showToast]);

  useEffect(() => {
    loadBackendAddresses();
  }, [loadBackendAddresses]);

  useEffect(() => {
    if (!companyCode) return;
    let active = true;
    const loadCountries = async () => {
      setCountriesLoading(true);
      try {
        const list = await fetchCountriesMaster(companyCode);
        if (!active) return;
        setCountryOptions(list);
        if (list.length > 0) {
          setOrigin((prev) =>
            prev && list.some((c) => c.value === prev) ? prev : list[0].value
          );
        } else {
          setOrigin('');
        }
      } finally {
        if (active) {
          setCountriesLoading(false);
        }
      }
    };

    loadCountries();
    return () => {
      active = false;
    };
  }, [companyCode]);

  useEffect(() => {
    if (!companyCode) return;
    let active = true;
    const loadStates = async () => {
      setStatesLoading(true);
      try {
        const list = await fetchStateMaster(companyCode);
        if (!active) return;
        setStateOptions(list);
        if (list.length > 0) {
          setAddrState((prev) =>
            prev && list.some((s) => s.value === prev) ? prev : list[0].value
          );
        } else {
          setAddrState('');
        }
      } finally {
        if (active) {
          setStatesLoading(false);
        }
      }
    };

    loadStates();
    return () => {
      active = false;
    };
  }, [companyCode]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, email, phone });
    setIsEditingProfile(false);
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrLine1.trim() || isSavingAddress) return;

    setIsSavingAddress(true);
    try {
      const res = await createCustomerAddressLink({
        company_code: companyCode,
        location_code: locationCode,
        user_code: userCode,
        customer_name: addrName.trim(),
        customer_addr_1: addrLine1.trim(),
        customer_addr_2: addrLine2.trim(),
        customer_area: addrPincode
          ? `${addrCity.trim()} - ${addrPincode.trim()}`
          : addrCity.trim(),
        customer_state: addrState.trim(),
        customer_country: origin,
        created_by: userProfile.email || userProfile.name,
      });

      showToast?.(res.message || 'Address saved successfully', 'success');
      setIsNewAddressOpen(false);
      setAddrLine1('');
      setAddrLine2('');

      // Reload fresh list from SQL Server
      await loadBackendAddresses();
    } catch (error: any) {
      showToast?.(error.message || 'Unable to save address', 'error');
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (addr: Address) => {
    if (settingDefaultId === addr.id) return;

    const keyfield = String((addr as any).keyfield || addr.id || '').trim();
    const customerCode = String(
      (addr as any).customer_code || (addr as any).customerCode || ''
    ).trim();

    if (!keyfield || !customerCode) {
      showToast?.('Missing keyfield or customer code for this address', 'error');
      return;
    }

    setSettingDefaultId(addr.id);
    try {
      const res = await setDefaultCustomerAddressApi({
        customer_code: customerCode,
        company_code: companyCode,
        keyfield,
        modified_by: userProfile.email || userProfile.name || userCode,
      });

      showToast?.(res.message || 'Default address updated', 'success');
      await loadBackendAddresses();
    } catch (error: any) {
      showToast?.(error?.message || 'Unable to set default address', 'error');
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleRemoveAddress = async (addr: Address) => {
    if (deletingAddressId === addr.id) return;

    const keyfield = String((addr as any).keyfield || addr.id || '').trim();
    const customerCode = String(
      (addr as any).customer_code || (addr as any).customerCode || ''
    ).trim();

    if (!keyfield || !customerCode) {
      showToast?.('Missing keyfield or customer code for this address', 'error');
      return;
    }

    setDeletingAddressId(addr.id);
    try {
      const res = await deleteCustomerAddress({
        keyfield,
        customer_code: customerCode,
        company_code: companyCode,
        modified_by: userProfile.email || userProfile.name || userCode,
      });

      showToast?.(res.message || 'Address removed successfully', 'success');

      // Re-fetch fresh list from getUserCustomerDetails
      await loadBackendAddresses();
    } catch (error: any) {
      showToast?.(error?.message || 'Unable to delete address', 'error');
    } finally {
      setDeletingAddressId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto py-20 px-4 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center mx-auto">
          <User className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white font-display">
          Sign In to Access Your Profile
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage your saved addresses, Diamond VIP rewards, order history, and account preferences.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={() => navigate('auth', { mode: 'signin', redirect: 'account' })}
            className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </button>
          <button
            onClick={() => navigate('auth', { mode: 'signup', redirect: 'account' })}
            className="px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer"
          >
            Create New Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Profile Header Card */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <img
            src={userProfile.avatar}
            alt={userProfile.name}
            className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white/10 shadow-lg"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold font-display">{userProfile.name}</h1>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950">
                <Crown className="w-3 h-3 fill-current" />{' '}
                {isAdmin ? 'Admin Executive' : userProfile.tier}
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {userProfile.email} · {userProfile.phone}
            </p>
            <p className="text-[11px] text-slate-400">
              Distinguished Member since {userProfile.memberSince}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsEditingProfile(!isEditingProfile)}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold cursor-pointer transition-colors"
          >
            {isEditingProfile ? 'Cancel Edit' : 'Edit Profile Information'}
          </button>
          {isAdmin && (
            <button
              onClick={() => navigate('admin')}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Console</span>
            </button>
          )}
          <button
            onClick={signOut}
            className="px-4 py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Edit Profile Form */}
      {isEditingProfile && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs animate-in fade-in duration-150">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-4">
            Edit Personal Details
          </h3>
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Full Legal Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border rounded-xl p-2.5"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border rounded-xl p-2.5"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Primary Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border rounded-xl p-2.5"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs cursor-pointer shadow-xs"
              >
                Save Profile Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VIP Perks Strip */}
      {/* <div className="p-6 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40 text-xs">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-3 flex items-center gap-2">
          <Crown className="w-4 h-4 text-amber-500" />
          Active Diamond VIP Privileges
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex items-start gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-slate-700 dark:text-slate-300">
              Complimentary Insured Air Express on every order
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-slate-700 dark:text-slate-300">
              24/7 Priority Dedicated Concierge Desk
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-slate-700 dark:text-slate-300">
              Early 24-hour access to Limited Edition releases
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-slate-700 dark:text-slate-300">
              White-glove technician assembly & setup
            </span>
          </div>
        </div>
      </div> */}

      {/* Saved Addresses Section */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
              <MapPin className="w-5 h-5 text-indigo-600" />
              Saved Delivery Addresses ({savedAddresses.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage residences and corporate delivery hubs.
            </p>
          </div>
          <button
            onClick={() => setIsNewAddressOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-xs cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Address</span>
          </button>
        </div>

        {addressesLoading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Loading saved addresses...
          </div>
        ) : savedAddresses.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No saved addresses found. Click "Add New Address" to add one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedAddresses.map((addr) => (
              <div
                key={addr.id}
                className={`p-5 rounded-2xl border transition-all text-xs space-y-2 ${
                  addr.isDefault
                    ? 'border-indigo-600 bg-indigo-50/20 dark:bg-indigo-950/20 ring-1 ring-indigo-600'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {addr.name} ({addr.type})
                  </span>
                  {addr.isDefault ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-600 text-white uppercase">
                      Default
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={settingDefaultId === addr.id}
                      onClick={() => handleSetDefaultAddress(addr)}
                      className="text-[11px] text-indigo-600 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {settingDefaultId === addr.id ? 'Updating...' : 'Set as Default'}
                    </button>
                  )}
                </div>

                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {addr.addressLine}
                  {addr.locality ? `, ${addr.locality}` : ''}
                </p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {[addr.city, addr.state].filter(Boolean).join(', ')}
                  {addr.pincode ? ` - ${addr.pincode}` : ''}
                </p>
                {addr.phone && <p className="text-slate-500">Phone: {addr.phone}</p>}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveAddress(addr)}
                    disabled={addr.isDefault || deletingAddressId === addr.id}
                    className="text-rose-500 hover:text-rose-700 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingAddressId === addr.id ? 'Removing...' : 'Remove'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Address Modal */}
      {isNewAddressOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display mb-1">
              Add New Address
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter your complete address for accurate delivery routing.
            </p>

            <form onSubmit={handleCreateAddress} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Contact Name</label>
                  <input
                    type="text"
                    required
                    value={addrName}
                    onChange={(e) => setAddrName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Mobile Phone</label>
                  <input
                    type="tel"
                    required
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Street Address 1</label>
                <input
                  type="text"
                  required
                  placeholder="Building, flat, street"
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Street Address 2</label>
                <input
                  type="text"
                  placeholder="Landmark, apartment, floor (optional)"
                  value={addrLine2}
                  onChange={(e) => setAddrLine2(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Country</label>
                  <select
                    required
                    disabled={countriesLoading || countryOptions.length === 0}
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {countriesLoading ? (
                      <option value="">Loading countries...</option>
                    ) : countryOptions.length === 0 ? (
                      <option value="">No countries available</option>
                    ) : (
                      countryOptions.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">State</label>
                  <select
                    required
                    disabled={statesLoading || stateOptions.length === 0}
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {statesLoading ? (
                      <option value="">Loading states...</option>
                    ) : stateOptions.length === 0 ? (
                      <option value="">No states available</option>
                    ) : (
                      stateOptions.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Pincode</label>
                  <input
                    type="text"
                    required
                    value={addrPincode}
                    onChange={(e) => setAddrPincode(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={isSavingAddress}
                  onClick={() => setIsNewAddressOpen(false)}
                  className="flex-1 py-2 rounded-xl border font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAddress}
                  className="flex-1 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {isSavingAddress ? 'Saving...' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};