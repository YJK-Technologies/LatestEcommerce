import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useShop } from '../../context/ShopContext';
import { ReturnRequest } from '../../types';
import {Star,CheckCircle2,EyeOff,Trash2,MessageSquare,RotateCcw,Search,CreditCard,Truck,MapPin,Download,BarChart3,Save,Sliders,Plus,Pencil,X,Bell} from 'lucide-react';
import {getStoreSettingsApi,insertStoreSettingsApi,getUserCompanyMappingsApi,UserCompanyMappingRow,} from '../../services/storeSettingsService';
import { INSERT_CONFIG } from '../../config/insertConfig';
import {NotificationMasterItem,fetchAllNotificationMastersApi,insertNotificationMasterApi,updateNotificationMasterApi,deleteNotificationMasterApi,} from '../../services/notificationMasterService';
import {ServiceablePincodeItem,fetchAllServiceablePincodesApi,insertServiceablePincodeApi,updateServiceablePincodeApi,deleteServiceablePincodeApi,} from '../../services/serviceablePincodeService';

export const AdminReviewsModule: React.FC = () => {
  const { adminReviews, adminModerateReview, adminDeleteReview } = useShop();
  const [statusFilter, setStatusFilter] = useState<'All' | 'Approved' | 'Pending' | 'Hidden'>('All');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const visible = adminReviews.filter((r) =>
    statusFilter === 'All' ? true : (r.status || 'Approved') === statusFilter
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['All', 'Approved', 'Pending', 'Hidden'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                statusFilter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          {adminReviews.length} total customer reviews in moderation queue
        </span>
      </div>

      <div className="space-y-3">
        {visible.map((rev) => {
          const st = rev.status || 'Approved';
          return (
            <div
              key={rev.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {rev.userName}
                    </span>
                    <span className="text-[11px] text-amber-500 font-bold flex items-center gap-0.5">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {rev.rating}.0
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        st === 'Approved'
                          ? 'bg-emerald-100 text-emerald-700'
                          : st === 'Pending'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {st}
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-600 font-semibold mt-0.5">
                    {rev.productTitle || rev.productId} · {rev.date}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    onClick={() => adminModerateReview(rev.id, 'Approved', rev.adminReply)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    onClick={() => adminModerateReview(rev.id, 'Hidden', rev.adminReply)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Hide
                  </button>
                  <button
                    onClick={() => adminDeleteReview(rev.id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">{rev.title}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{rev.comment}</p>
              </div>

              {rev.adminReply && (
                <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 text-xs">
                  <span className="font-bold text-indigo-700 dark:text-indigo-300">
                    Official YJK Reply:
                  </span>{' '}
                  <span className="text-slate-700 dark:text-slate-300">{rev.adminReply}</span>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={replyDrafts[rev.id] ?? ''}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                  }
                  placeholder="Write an official YJK Concierge response..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
                />
                <button
                  onClick={() => {
                    const text = replyDrafts[rev.id]?.trim();
                    if (!text) return;
                    adminModerateReview(rev.id, 'Approved', text);
                    setReplyDrafts((prev) => ({ ...prev, [rev.id]: '' }));
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Post Reply</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminReturnsModule: React.FC = () => {
  const { returnRequests, adminUpdateReturnStatus, formatPrice } = useShop();

  const statuses: ReturnRequest['status'][] = [
    'Requested',
    'Pickup Scheduled',
    'Refund Initiated',
    'Refunded',
    'Rejected',
  ];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
          <RotateCcw className="w-4 h-4 text-indigo-600" />
          <span>Return & Refund Resolution Queue ({returnRequests.length})</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Order #</th>
              <th className="py-3 px-4">Customer & Item</th>
              <th className="py-3 px-4">Reason</th>
              <th className="py-3 px-4">Refund Value</th>
              <th className="py-3 px-4">Resolution Stage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {returnRequests.map((req) => (
              <tr key={req.id}>
                <td className="py-3 px-4 font-mono font-bold text-indigo-600">{req.orderNumber}</td>
                <td className="py-3 px-4">
                  <div className="font-bold text-slate-900 dark:text-white">{req.customerName}</div>
                  <div className="text-[11px] text-slate-500 line-clamp-1 max-w-xs">
                    {req.productTitle}
                  </div>
                </td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-xs">
                  {req.reason}
                </td>
                <td className="py-3 px-4 tabular-nums font-bold">{formatPrice(req.amount)}</td>
                <td className="py-3 px-4">
                  <select
                    value={req.status}
                    onChange={(e) =>
                      adminUpdateReturnStatus(req.id, e.target.value as ReturnRequest['status'])
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {statuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminPaymentsModule: React.FC = () => {
  const { transactions, formatPrice } = useShop();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');

  const filtered = transactions.filter((t) => {
    if (methodFilter !== 'All' && t.method !== methodFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.txnId.toLowerCase().includes(q) ||
        t.orderNumber.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const capturedSum = transactions
    .filter((t) => t.status === 'Captured')
    .reduce((acc, t) => acc + t.amount, 0);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Txn ID, Order #, Customer..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
          </div>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <option value="All">All Methods</option>
            <option value="UPI">UPI</option>
            <option value="Credit Card">Credit Card</option>
            <option value="Net Banking">Net Banking</option>
            <option value="COD">COD</option>
          </select>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 tabular-nums">
          <CreditCard className="w-4 h-4" />
          <span>Captured Volume: {formatPrice(capturedSum)}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Instrument</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filtered.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {tx.txnId}
                  </td>
                  <td className="py-3 px-4 font-mono text-indigo-600 font-bold">
                    {tx.orderNumber}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {tx.customerName}
                    </div>
                    <div className="text-[11px] text-slate-400">{tx.date}</div>
                  </td>
                  <td className="py-3 px-4">{tx.method}</td>
                  <td className="py-3 px-4 tabular-nums font-bold">{formatPrice(tx.amount)}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        tx.status === 'Captured'
                          ? 'bg-emerald-100 text-emerald-700'
                          : tx.status === 'Pending'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const AdminDeliveryModule: React.FC = () => {
  const {
    deliveryCarriers,
    adminAddCarrier,
    adminUpdateCarrier,
    adminDeleteCarrier,
    adminToggleCarrierStatus,
  } = useShop();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState('');
  const [serviceType, setServiceType] = useState('Express Air');
  const [avgDeliveryDays, setAvgDeliveryDays] = useState('2');
  const [activeShipments, setActiveShipments] = useState(1);
  const [onTimeRate, setOnTimeRate] = useState('98.5%');
  const [status, setStatus] = useState<'Active' | 'Paused'>('Active');

  const [pincode, setPincode] = useState('400026');
  const [pinStatus, setPinStatus] = useState<string | null>(
    'Serviceable: Express Air Next-Day & White-Glove Installation available for 400026.'
  );

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setServiceType('Express Air');
    setAvgDeliveryDays('2');
    setActiveShipments(1);
    setOnTimeRate('98.5%');
    setStatus('Active');
    setIsModalOpen(true);
  };

  const openEditModal = (car: (typeof deliveryCarriers)[number]) => {
    setEditingId(car.id);
    setName(car.name);
    setServiceType(car.serviceType);
    setAvgDeliveryDays(String(car.avgDeliveryDays || '1'));
    setActiveShipments(Number(car.activeShipments) || 1);
    setOnTimeRate(car.onTimeRate);
    setStatus(car.status);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !serviceType.trim() || isSaving) return;

    setIsSaving(true);
    try {
      if (editingId) {
        await adminUpdateCarrier({
          id: editingId,
          name: name.trim(),
          serviceType: serviceType.trim(),
          avgDeliveryDays: String(avgDeliveryDays),
          activeShipments: Number(activeShipments) || 1,
          onTimeRate: onTimeRate.trim(),
          status,
        });
      } else {
        await adminAddCarrier({
          name: name.trim(),
          serviceType: serviceType.trim(),
          avgDeliveryDays: String(avgDeliveryDays),
          activeShipments: Number(activeShipments) || 1,
          onTimeRate: onTimeRate.trim(),
          status,
        });
      }
      setIsModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const checkPincode = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(pincode.trim())) {
      setPinStatus(
        `Serviceable: Express Air Next-Day & White-Glove Installation active for PIN ${pincode}.`
      );
    } else {
      setPinStatus('Enter a valid 6-digit Indian postal pincode to verify coverage.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex justify-between items-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
        <div className="text-xs text-slate-500">
          Manage authorized logistics carriers, transit SLAs, and active shipment partners.
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Delivery Partner</span>
        </button>
      </div>

      {/* Carrier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {deliveryCarriers.map((car) => (
          <div
            key={car.id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{car.name}</h4>
                  <span className="font-mono text-[10px] text-slate-400">{car.id}</span>
                </div>
                <p className="text-xs text-slate-500">{car.serviceType}</p>
                <div className="flex items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300 pt-2 tabular-nums">
                  <span>Avg Transit: {car.avgDeliveryDays} days</span>
                  <span>Active: {car.activeShipments}</span>
                  <span className="text-emerald-600 font-bold">SLA: {car.onTimeRate}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => adminToggleCarrierStatus(car.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  car.status === 'Active'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {car.status}
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => openEditModal(car)}
                className="font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => adminDeleteCarrier(car.id)}
                className="font-semibold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Pincode Serviceability Checker */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-indigo-600" />
          Pincode Logistics Serviceability Lookup
        </h4>
        <form onSubmit={checkPincode} className="flex gap-2 max-w-md">
          <input
            type="text"
            maxLength={6}
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            placeholder="Enter 6-digit PIN"
            className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
          >
            Check Hub
          </button>
        </form>
        {pinStatus && <p className="text-xs text-emerald-600 font-medium">{pinStatus}</p>}
      </div>

      {/* Add / Edit Delivery Partner Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-4 h-4 text-indigo-600" />
                {editingId ? `Edit Partner: ${editingId}` : 'Add Delivery Partner'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Carrier ID</label>
                <input
                  type="text"
                  disabled
                  readOnly
                  value={editingId || ''}
                  placeholder="Auto-generated"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono uppercase disabled:opacity-60 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Carrier Name *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Blue Dart Express"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Service Type *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  placeholder="e.g. Express Air, Surface Cargo"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Avg Delivery Days *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min={0.5}
                    disabled={isSaving}
                    value={avgDeliveryDays}
                    onChange={(e) => setAvgDeliveryDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Active Shipments *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    disabled={isSaving}
                    value={activeShipments}
                    onChange={(e) => setActiveShipments(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">On-Time Rate (SLA) *</label>
                  <input
                    type="text"
                    required
                    disabled={isSaving}
                    value={onTimeRate}
                    onChange={(e) => setOnTimeRate(e.target.value)}
                    placeholder="e.g. 98.5%"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Status *</label>
                  <select
                    disabled={isSaving}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Active' | 'Paused')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="Active">Active</option>
                    <option value="Paused">Paused</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingId ? 'Update Partner' : 'Add Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminReportsModule: React.FC = () => {
  const {
    allProducts,
    orders,
    categoriesList,
    registeredUsers,
    returnRequests,
    formatPrice,
    showToast,
  } = useShop();

  const [reportType, setReportType] = useState<
    'sales' | 'orders' | 'products' | 'categories' | 'customers' | 'inventory' | 'returns'
  >('sales');
  const [dateRange, setDateRange] = useState('30d');

  const totalRevenue = orders.reduce((acc, o) => acc + o.totalAmount, 0);

  const exportReport = () => {
    const csv =
      `Report Type,Date Range,Metric,Value\n` +
      `${reportType},${dateRange},Total Orders,${orders.length}\n` +
      `${reportType},${dateRange},Gross Revenue,${totalRevenue}\n` +
      `${reportType},${dateRange},Catalog SKUs,${allProducts.length}\n` +
      `${reportType},${dateRange},Customers,${registeredUsers.length}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yjk_${reportType}_report_${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Report Downloaded', `${reportType.toUpperCase()} CSV exported`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'sales', label: 'Sales' },
            { id: 'orders', label: 'Orders' },
            { id: 'products', label: 'Product Perf.' },
            { id: 'categories', label: 'Categories' },
            { id: 'customers', label: 'Customers' },
            { id: 'inventory', label: 'Inventory' },
            { id: 'returns', label: 'Returns' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setReportType(t.id as typeof reportType)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                reportType === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="q4">Q4 2026</option>
            <option value="ytd">Year to Date</option>
          </select>
          <button
            onClick={exportReport}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Dynamic Report Body */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 uppercase tracking-wider">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            {reportType} Executive Summary ({dateRange.toUpperCase()})
          </h3>
          <span className="text-xs text-slate-400">Live Aggregated Store Metrics</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Gross Merchandise Value</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {formatPrice(totalRevenue)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Orders Processed</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {orders.length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Active Departments</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {categoriesList.length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Open Returns</span>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
              {returnRequests.length}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            Top Performing Catalog Categories by SKU Depth
          </span>
          {categoriesList.slice(0, 6).map((c) => {
            const pct = Math.min(100, Math.max(15, c.productCount * 2));
            return (
              <div key={c.id} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{c.name}</span>
                  <span className="tabular-nums text-slate-500">{c.productCount} items</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsModule: React.FC = () => {
  const { storeSettings, adminUpdateStoreSettings, authUser, showToast } = useShop();

const [form, setForm] = useState({
    ...storeSettings,
    companyCode: String(INSERT_CONFIG.company_code),
    locationCode: String(INSERT_CONFIG.location_code),
    userCompanyCode: '',
    userLocationCode: '',
  });

  const [userMappings, setUserMappings] = useState<UserCompanyMappingRow[]>([]);
  const [mappingsLoading, setMappingsLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const updateSettingsRef = useRef(adminUpdateStoreSettings);
  updateSettingsRef.current = adminUpdateStoreSettings;

  // Unique companies from getusercompany
  const companyOptions = Array.from(
    new Map(
      userMappings.map((m) => [
        m.company_no,
        { code: m.company_no, name: m.company_name },
      ])
    ).values()
  );

  // Locations filtered by selected User_Company_code
  const locationOptions = Array.from(
    new Map(
      userMappings
        .filter((m) => !form.userCompanyCode || m.company_no === form.userCompanyCode)
        .map((m) => [
          m.location_no,
          { code: m.location_no, name: m.location_name },
        ])
    ).values()
  );

  const loadUserCompanyMappings = useCallback(async () => {
    const userCode = String(
      (authUser as any)?.user_code || authUser?.id || ''
    );
    setMappingsLoading(true);
    try {
      const list = await getUserCompanyMappingsApi(userCode);
      setUserMappings(list);

      if (list.length > 0) {
        setForm((prev) => ({
          ...prev,
          userCompanyCode: prev.userCompanyCode || list[0].company_no,
          userLocationCode: prev.userLocationCode || list[0].location_no,
        }));
      }
    } finally {
      setMappingsLoading(false);
    }
  }, [authUser]);

  const loadStoreSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const saved = await getStoreSettingsApi(
        INSERT_CONFIG.company_code,
        INSERT_CONFIG.location_code
      );
      if (saved) {
        setForm((prev) => ({
          ...prev,
          ...saved,
          companyCode: saved.companyCode || INSERT_CONFIG.company_code,
          locationCode: saved.locationCode || INSERT_CONFIG.location_code,
          userCompanyCode: saved.userCompanyCode || prev.userCompanyCode,
          userLocationCode: saved.userLocationCode || prev.userLocationCode,
        }));
        updateSettingsRef.current(saved);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUserCompanyMappings();
    loadStoreSettings();
  }, [loadUserCompanyMappings, loadStoreSettings]);

  const handleUserCompanyChange = (selectedCompanyCode: string) => {
    const firstMatchingLoc = userMappings.find(
      (m) => m.company_no === selectedCompanyCode
    );
    setForm((prev) => ({
      ...prev,
      userCompanyCode: selectedCompanyCode,
      userLocationCode: firstMatchingLoc ? firstMatchingLoc.location_no : '',
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const selectedMapping = userMappings.find(
      (m) =>
        m.company_no === form.userCompanyCode &&
        m.location_no === form.userLocationCode
    );

    setIsSaving(true);
    try {
      const res = await insertStoreSettingsApi({
        store_name: form.storeName.trim(),
        support_email: form.supportEmail.trim(),
        support_phone: form.supportPhone.trim(),
        gst_rate: Number(form.gstRate) || 0,
        free_shipping_threshold: Number(form.freeShippingThreshold) || 0,
        enable_cod: form.enableCod ? 1 : 0,
        enable_guest_checkout: form.enableGuestCheckout ? 1 : 0,
        maintenance_mode: form.maintenanceMode ? 1 : 0,
        company_code: form.companyCode.trim(),
        location_code: form.locationCode.trim(),
        company_name: selectedMapping?.company_name || form.companyCode.trim(),
        location_name: selectedMapping?.location_name || form.locationCode.trim(),
        User_Company_code: form.userCompanyCode.trim(),
        User_Location_code: form.userLocationCode.trim(),
        created_by: String(authUser?.id || 'ADMIN'),
        created_date: new Date().toISOString(),
      });

      if (!res.success) {
        showToast('Save Failed', res.message || 'Could not save store configuration', 'error');
        return;
      }

      adminUpdateStoreSettings(form);
      showToast('Settings Saved', res.message || 'Store configuration updated', 'success');
      await loadStoreSettings();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-3xl space-y-5 text-xs"
    >
      <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Global Store Configuration & Checkout Rules
          </h3>
        </div>
        {isLoading && <span className="text-[11px] text-slate-400">Syncing...</span>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="font-semibold block mb-1">Storefront Brand Name</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.storeName}
            onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Concierge Support Email</label>
          <input
            type="email"
            required
            disabled={isSaving}
            value={form.supportEmail}
            onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Toll-Free Support Phone</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.supportPhone}
            onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="font-semibold block mb-1">GST Tax Rate (%)</label>
            <input
              type="number"
              min={0}
              max={28}
              disabled={isSaving}
              value={form.gstRate}
              onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 tabular-nums"
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Free Shipping Above (₹)</label>
            <input
              type="number"
              min={0}
              disabled={isSaving}
              value={form.freeShippingThreshold}
              onChange={(e) =>
                setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 tabular-nums"
            />
          </div>
        </div>

        {/* Company & Location Fields */}
        <div>
          <label className="font-semibold block mb-1">Company Code *</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.companyCode}
            onChange={(e) => setForm({ ...form, companyCode: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono uppercase"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">Location Code *</label>
          <input
            type="text"
            required
            disabled={isSaving}
            value={form.locationCode}
            onChange={(e) => setForm({ ...form, locationCode: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono uppercase"
          />
        </div>

        {/* User Company & User Location Dropdowns */}
        <div>
          <label className="font-semibold block mb-1">User Company Code *</label>
          <select
            required
            disabled={isSaving || mappingsLoading}
            value={form.userCompanyCode}
            onChange={(e) => handleUserCompanyChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            {mappingsLoading ? (
              <option value="">Loading companies...</option>
            ) : companyOptions.length === 0 ? (
              <option value="">No companies mapped</option>
            ) : (
              companyOptions.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="font-semibold block mb-1">User Location Code *</label>
          <select
            required
            disabled={isSaving || mappingsLoading || locationOptions.length === 0}
            value={form.userLocationCode}
            onChange={(e) => setForm({ ...form, userLocationCode: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            {mappingsLoading ? (
              <option value="">Loading locations...</option>
            ) : locationOptions.length === 0 ? (
              <option value="">No locations mapped</option>
            ) : (
              locationOptions.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.code} - {l.name}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 cursor-pointer">
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              Enable Cash on Delivery (COD)
            </span>
            <span className="text-[11px] text-slate-500">
              Show COD as a payment instrument during Step 3 of Checkout.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={isSaving}
            checked={form.enableCod}
            onChange={(e) => setForm({ ...form, enableCod: e.target.checked })}
            className="w-4 h-4 accent-indigo-600"
          />
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 cursor-pointer">
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              Allow Guest Checkout
            </span>
            <span className="text-[11px] text-slate-500">
              Allow visitors to place orders without signing in first.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={isSaving}
            checked={form.enableGuestCheckout}
            onChange={(e) => setForm({ ...form, enableGuestCheckout: e.target.checked })}
            className="w-4 h-4 accent-indigo-600"
          />
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 cursor-pointer">
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              Maintenance Mode Notice
            </span>
            <span className="text-[11px] text-slate-500">
              Display scheduled maintenance banner across storefront.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={isSaving}
            checked={form.maintenanceMode}
            onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
            className="w-4 h-4 accent-indigo-600"
          />
        </label>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSaving}
          className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving...' : 'Save Store Configuration'}</span>
        </button>
      </div>
    </form>
  );
};

export const AdminNotificationsModule: React.FC = () => {
  const { showToast } = useShop();

  const [items, setItems] = useState<NotificationMasterItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('order');
  const [targetRouteLink, setTargetRouteLink] = useState('');
  const [status, setStatus] = useState('Active');

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await fetchAllNotificationMastersApi();
      setItems(list);
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const openCreateModal = () => {
    setEditingId(null);
    setCode('');
    setTitle('');
    setMessage('');
    setType('order');
    setTargetRouteLink('');
    setStatus('Active');
    setIsModalOpen(true);
  };

  const openEditModal = (item: NotificationMasterItem) => {
    setEditingId(item.notification_master_id);
    setCode(item.notification_code);
    setTitle(item.notification_title);
    setMessage(item.notification_message);
    setType(item.notification_type || 'order');
    setTargetRouteLink(item.target_route_link || '');
    setStatus(item.status || 'Active');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim() || !message.trim() || isSaving) return;

    setIsSaving(true);
    try {
      const payload: NotificationMasterItem = {
        notification_master_id: editingId || `NTF-${Date.now()}`,
        notification_code: code.trim().toUpperCase(),
        notification_title: title.trim(),
        notification_message: message.trim(),
        notification_type: type,
        target_route_link: targetRouteLink.trim(),
        status,
      };

      if (editingId) {
        await updateNotificationMasterApi(payload);
        showToast('Notification Updated', `Saved changes to ${payload.notification_code}`, 'success');
      } else {
        await insertNotificationMasterApi(payload);
        showToast('Notification Created', `${payload.notification_code} added to master`, 'success');
      }

      setIsModalOpen(false);
      await loadNotifications();
    } catch (err) {
      console.error('Error saving notification:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save notification', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId === id) return;
    setDeletingId(id);
    try {
      await deleteNotificationMasterApi(id);
      showToast('Notification Deleted', `Removed ${id}`, 'info');
      await loadNotifications();
    } catch (err) {
      console.error('Error deleting notification:', err);
      showToast('Delete Failed', (err as Error).message || 'Could not delete notification', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.notification_code.toLowerCase().includes(q) ||
      item.notification_title.toLowerCase().includes(q) ||
      item.notification_type.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notification code, title, type..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Notification</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Code & ID</th>
                <th className="py-3 px-4">Title & Message</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Route Link</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading notifications...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No notification templates found. Click &quot;Add Notification&quot; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.notification_master_id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {item.notification_code}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {item.notification_master_id}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-sm">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {item.notification_title}
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">
                        {item.notification_message}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[10px] uppercase">
                        {item.notification_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {item.target_route_link || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.status === 'Active'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.notification_master_id}
                          onClick={() => handleDelete(item.notification_master_id)}
                          className="font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{deletingId === item.notification_master_id ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Notification Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-indigo-600" />
                {editingId ? `Edit Notification: ${editingId}` : 'Add Notification Template'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Notification Code *</label>
                  <input
                    type="text"
                    required
                    disabled={isSaving}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. ORDER_PLACED"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Type *</label>
                  <select
                    disabled={isSaving}
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="order">Order</option>
                    <option value="shipping">Shipping</option>
                    <option value="offer">Offer</option>
                    <option value="price_drop">Price Drop</option>
                    <option value="stock">Stock</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Title *</label>
                <input
                  type="text"
                  required
                  disabled={isSaving}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Order Confirmed!"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Message *</label>
                <textarea
                  rows={3}
                  required
                  disabled={isSaving}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Enter notification message body..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Target Route Link</label>
                  <input
                    type="text"
                    disabled={isSaving}
                    value={targetRouteLink}
                    onChange={(e) => setTargetRouteLink(e.target.value)}
                    placeholder="e.g. orders, offers"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Status *</label>
                  <select
                    disabled={isSaving}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="Active">Active</option>
                    <option value="Close">Close</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminServiceablePincodesModule: React.FC = () => {
  const { authUser, storeSettings, showToast } = useShop();

  const companyCode =
    (storeSettings as { companyCode?: string; company_code?: string }).companyCode ||
    (storeSettings as { companyCode?: string; company_code?: string }).company_code ||
    'YJKT';
  const locationCode =
    (storeSettings as { locationCode?: string; location_code?: string }).locationCode ||
    (storeSettings as { locationCode?: string; location_code?: string }).location_code ||
    'PON001';

  const [items, setItems] = useState<ServiceablePincodeItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [pincode, setPincode] = useState('');
  const [cityName, setCityName] = useState('');
  const [stateName, setStateName] = useState('');
  const [expressAir, setExpressAir] = useState(true);
  const [whiteGlove, setWhiteGlove] = useState(false);
  const [codAvailable, setCodAvailable] = useState(true);

  const loadPincodes = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await fetchAllServiceablePincodesApi(companyCode, locationCode);
      setItems(list);
    } catch (err) {
      console.error('Error fetching serviceable pincodes:', err);
    } finally {
      setIsLoading(false);
    }
  }, [companyCode, locationCode]);

  useEffect(() => {
    loadPincodes();
  }, [loadPincodes]);

  const openCreateModal = () => {
    setEditingId(null);
    setPincode('');
    setCityName('');
    setStateName('');
    setExpressAir(true);
    setWhiteGlove(false);
    setCodAvailable(true);
    setIsModalOpen(true);
  };

  const openEditModal = (item: ServiceablePincodeItem) => {
    setEditingId(item.pincode_id);
    setPincode(item.pincode);
    setCityName(item.city_name);
    setStateName(item.state_name);
    setExpressAir(item.express_air_available);
    setWhiteGlove(item.white_glove_available);
    setCodAvailable(item.cod_available);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pincode.trim() || !cityName.trim() || !stateName.trim() || isSaving) return;

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const userId = String(authUser?.id || 'admin');

      if (editingId !== null) {
        await updateServiceablePincodeApi({
          pincode_id: editingId,
          pincode: pincode.trim(),
          city_name: cityName.trim(),
          state_name: stateName.trim(),
          express_air_available: expressAir ? 1 : 0,
          white_glove_available: whiteGlove ? 1 : 0,
          cod_available: codAvailable ? 1 : 0,
          company_code: companyCode,
          location_code: locationCode,
          modified_by: userId,
          modified_date: nowIso,
        });
        showToast('Pincode Updated', `Saved changes for PIN ${pincode.trim()}`, 'success');
      } else {
        await insertServiceablePincodeApi({
          pincode_id: 0,
          pincode: pincode.trim(),
          city_name: cityName.trim(),
          state_name: stateName.trim(),
          express_air_available: expressAir ? 1 : 0,
          white_glove_available: whiteGlove ? 1 : 0,
          cod_available: codAvailable ? 1 : 0,
          company_code: companyCode,
          location_code: locationCode,
          created_by: userId,
          created_date: nowIso,
        });
        showToast('Pincode Added', `PIN ${pincode.trim()} added to serviceable zones`, 'success');
      }

      setIsModalOpen(false);
      await loadPincodes();
    } catch (err) {
      console.error('Error saving serviceable pincode:', err);
      showToast('Save Failed', (err as Error).message || 'Could not save pincode', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (item: ServiceablePincodeItem) => {
    if (deletingId === item.pincode_id) return;
    setDeletingId(item.pincode_id);
    try {
      await deleteServiceablePincodeApi({
        pincode_id: item.pincode_id,
        company_code: companyCode,
        location_code: locationCode,
      });
      showToast('Pincode Deleted', `Removed PIN ${item.pincode}`, 'info');
      await loadPincodes();
    } catch (err) {
      console.error('Error deleting serviceable pincode:', err);
      showToast('Delete Failed', (err as Error).message || 'Could not delete pincode', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.pincode.toLowerCase().includes(q) ||
      item.city_name.toLowerCase().includes(q) ||
      item.state_name.toLowerCase().includes(q)
    );
  });

  const renderBadge = (enabled: boolean) => (
    <span
      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
        enabled
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
      }`}
    >
      {enabled ? 'Yes' : 'No'}
    </span>
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pincode, city, state..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Pincode</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Pincode</th>
                <th className="py-3 px-4">City & State</th>
                <th className="py-3 px-4">Express Air</th>
                <th className="py-3 px-4">White Glove</th>
                <th className="py-3 px-4">COD</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading serviceable pincodes...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No serviceable pincodes found. Click &quot;Add Pincode&quot; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.pincode_id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {item.pincode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{item.city_name}</div>
                      <div className="text-[11px] text-slate-500">{item.state_name}</div>
                    </td>
                    <td className="py-3 px-4">{renderBadge(item.express_air_available)}</td>
                    <td className="py-3 px-4">{renderBadge(item.white_glove_available)}</td>
                    <td className="py-3 px-4">{renderBadge(item.cod_available)}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.pincode_id}
                          onClick={() => handleDelete(item)}
                          className="font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{deletingId === item.pincode_id ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Pincode Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-indigo-600" />
                {editingId !== null ? `Edit Pincode: ${pincode}` : 'Add Serviceable Pincode'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Pincode *</label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  disabled={isSaving}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="e.g. 600001"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">City *</label>
                  <input
                    type="text"
                    required
                    disabled={isSaving}
                    value={cityName}
                    onChange={(e) => setCityName(e.target.value)}
                    placeholder="e.g. Chennai"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">State *</label>
                  <input
                    type="text"
                    required
                    disabled={isSaving}
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Tamil Nadu"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Express Air Available
                  </span>
                  <input
                    type="checkbox"
                    disabled={isSaving}
                    checked={expressAir}
                    onChange={(e) => setExpressAir(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    White Glove Delivery Available
                  </span>
                  <input
                    type="checkbox"
                    disabled={isSaving}
                    checked={whiteGlove}
                    onChange={(e) => setWhiteGlove(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Cash on Delivery (COD) Available
                  </span>
                  <input
                    type="checkbox"
                    disabled={isSaving}
                    checked={codAvailable}
                    onChange={(e) => setCodAvailable(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isSaving ? 'Saving...' : editingId !== null ? 'Update Pincode' : 'Add Pincode'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};