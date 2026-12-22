// AdminInventoryReceiptsModule.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useShop } from '../../context/ShopContext';
import { INSERT_CONFIG } from '../../config/insertConfig';
import { fetchItemCodes, ItemCodeOption } from '../../services/productService';
import {
  getWarehouseDropdownApi,
  WarehouseOption,
} from '../../services/storeSettingsService';
import {
  fetchInventoryTransactionTypesApi,
  addInventoryReceiptHeaderApi,
  addInventoryReceiptDetailApi,
  deleteInventoryReceiptApi,
  searchInventoryReceiptsApi,
  fetchInventoryReceiptListApi,
  fetchInventoryReceiptViewApi,
  InventoryTransactionTypeOption,
  SavedInventoryReceipt,
  InventoryReceiptViewData,
} from '../../services/inventoryReceiptService';
import { TablePagination } from './TablePagination';
import {
  Search,
  Plus,
  Trash2,
  Eye,
  X,
  PackagePlus,
  Loader2,
  RefreshCw,
} from 'lucide-react';

interface ReceiptLineDraft {
  id: string;
  itemCode: string;
  itemName: string;
  warehouse: string;
  quantityReceived: number;
  baseUom: string;
  supplier: string;
  purchaseOrderID: string;
  serialNo: string;
  condition: string;
  receivedBy: string;
  approvalStatus: string;
  notes: string;
}

const ITEMS_PER_PAGE = 10;

const createEmptyLine = (defaultWarehouse = ''): ReceiptLineDraft => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  itemCode: '',
  itemName: '',
  warehouse: defaultWarehouse,
  quantityReceived: 1,
  baseUom: '',
  supplier: '',
  purchaseOrderID: '',
  serialNo: '',
  condition: 'Good',
  receivedBy: '',
  approvalStatus: 'Approved',
  notes: '',
});

export const AdminInventoryReceiptsModule: React.FC = () => {
  const { storeSettings, authUser, allProducts, showToast } = useShop();

  const companyCode =
    (storeSettings as { userCompanyCode?: string; companyCode?: string })?.userCompanyCode ||
    (storeSettings as { companyCode?: string })?.companyCode ||
    INSERT_CONFIG.company_code;

  const locationCode =
    (storeSettings as { userLocationCode?: string; locationCode?: string })?.userLocationCode ||
    (storeSettings as { locationCode?: string })?.locationCode ||
    INSERT_CONFIG.location_code;

  const defaultWarehouse =
    (storeSettings as { defaultWarehouse?: string })?.defaultWarehouse || '';

  // Dropdown master options
  const [transactionTypes, setTransactionTypes] = useState<InventoryTransactionTypeOption[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [itemOptions, setItemOptions] = useState<ItemCodeOption[]>([]);
  const [mastersLoading, setMastersLoading] = useState(false);

  // Saved receipts list & search filters
  const [receipts, setReceipts] = useState<SavedInventoryReceipt[]>([]);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [searchReceiptId, setSearchReceiptId] = useState('');
  const [searchDate, setSearchDate] = useState('');
  const [searchType, setSearchType] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(ITEMS_PER_PAGE);

  // Modals & action states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [inspectReceipt, setInspectReceipt] = useState<InventoryReceiptViewData | null>(null);
  const [viewLoadingId, setViewLoadingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Header form state
  const [receiptId, setReceiptId] = useState('');
  const [dateReceived, setDateReceived] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [receiptType, setReceiptType] = useState('');
  const [lines, setLines] = useState<ReceiptLineDraft[]>([
    createEmptyLine(defaultWarehouse),
  ]);

  // Load List (@mode = 'L') when no filters, or Search (@mode = 'SC') when filters are applied
  const runReceiptSearch = useCallback(
    async (idText: string, dateVal: string, typeVal: string) => {
      if (!companyCode || !locationCode) return;
      setReceiptsLoading(true);
      try {
        const hasFilters = Boolean(idText.trim() || dateVal.trim() || typeVal.trim());
        const list = hasFilters
          ? await searchInventoryReceiptsApi({
              company_code: companyCode,
              location_code: locationCode,
              ReceiptID: idText.trim(),
              DateReceived: dateVal.trim(),
              Receipt_Type: typeVal.trim(),
            })
          : await fetchInventoryReceiptListApi(companyCode, locationCode);

        setReceipts(list);
      } finally {
        setReceiptsLoading(false);
      }
    },
    [companyCode, locationCode]
  );

  // Initial load (@mode = 'L') & auto-search when Date or Transaction Type changes
  useEffect(() => {
    setPage(1);
    runReceiptSearch(searchReceiptId, searchDate, searchType);
  }, [searchDate, searchType, runReceiptSearch]);

  const loadMasterDropdowns = useCallback(async () => {
    if (!companyCode) return;
    setMastersLoading(true);
    try {
      const [txTypes, whList, items] = await Promise.all([
        fetchInventoryTransactionTypesApi(companyCode),
        getWarehouseDropdownApi(companyCode),
        fetchItemCodes(companyCode),
      ]);
      setTransactionTypes(txTypes);
      setWarehouses(whList);
      setItemOptions(items);

      if (txTypes.length > 0) {
        setReceiptType((prev) => prev || txTypes[0].value);
      }
    } finally {
      setMastersLoading(false);
    }
  }, [companyCode]);

  useEffect(() => {
    loadMasterDropdowns();
  }, [loadMasterDropdowns]);

  const openCreateModal = () => {
    const resolvedWh = defaultWarehouse || warehouses[0]?.warehouse_code || '';
    setReceiptId('');
    setDateReceived(new Date().toISOString().split('T')[0]);
    setReceiptType(transactionTypes[0]?.value || '');
    setLines([createEmptyLine(resolvedWh)]);
    setIsAddModalOpen(true);
  };

  // View button click (@mode = 'V')
  const handleViewReceipt = async (receiptIdToView: string) => {
    if (viewLoadingId === receiptIdToView) return;
    setViewLoadingId(receiptIdToView);
    try {
      const data = await fetchInventoryReceiptViewApi({
        company_code: companyCode,
        location_code: locationCode,
        ReceiptID: receiptIdToView,
      });

      if (!data) {
        showToast('Not Found', `Could not load details for ${receiptIdToView}`, 'error');
        return;
      }
      setInspectReceipt(data);
    } finally {
      setViewLoadingId(null);
    }
  };

  const handleLineChange = (
    lineId: string,
    field: keyof ReceiptLineDraft,
    value: string | number
  ) => {
    setLines((prev) =>
      prev.map((row) => {
        if (row.id !== lineId) return row;
        if (field === 'itemCode') {
          const codeStr = String(value);
          const matchedOption = itemOptions.find((o) => o.item_code === codeStr);
          const matchedProduct = allProducts.find(
            (p) => p.id.toLowerCase() === codeStr.toLowerCase()
          );
          return {
            ...row,
            itemCode: codeStr,
            itemName: matchedOption?.item_name || matchedProduct?.title || codeStr,
            baseUom: (matchedProduct as any)?.baseUom || row.baseUom || 'PCS',
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleAddLine = () => {
    const resolvedWh = defaultWarehouse || warehouses[0]?.warehouse_code || '';
    setLines((prev) => [...prev, createEmptyLine(resolvedWh)]);
  };

  const handleRemoveLine = (lineId: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== lineId) : prev));
  };

  const handleSaveReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!dateReceived || !receiptType) {
      showToast('Missing Fields', 'Receipt Date and Transaction Type are required', 'error');
      return;
    }

    const validRows = lines.filter((r) => Number(r.quantityReceived) > 0);
    if (validRows.length === 0) {
      showToast('Invalid Quantity', 'Please enter Quantity Received greater than 0', 'error');
      return;
    }

    const hasInvalidRow = validRows.some(
      (r) => !r.itemCode.trim() || !r.warehouse.trim() || isNaN(Number(r.quantityReceived))
    );
    if (hasInvalidRow) {
      showToast(
        'Incomplete Line Items',
        'Please select Item Code, Warehouse, and valid Quantity for all rows',
        'error'
      );
      return;
    }

    setIsSaving(true);
    try {
      const actor = String(authUser?.id || 'ADMIN');

      // 1. Insert Header
      const headerRes = await addInventoryReceiptHeaderApi({
        company_code: companyCode,
        location_code: locationCode,
        ReceiptID: '',
        DateReceived: dateReceived,
        Receipt_Type: receiptType,
        created_by: actor,
        modified_by: actor,
      });

      if (!headerRes.success || !headerRes.receiptId) {
        showToast('Save Failed', headerRes.message || 'Could not create receipt header', 'error');
        return;
      }

      const generatedReceiptId = headerRes.receiptId;
      setReceiptId(generatedReceiptId);

      // 2. Insert Details sequentially with ItemSNo starting from 1
      for (let idx = 0; idx < validRows.length; idx++) {
        const row = validRows[idx];
        const detailRes = await addInventoryReceiptDetailApi({
          company_code: companyCode,
          location_code: locationCode,
          ReceiptID: generatedReceiptId,
          DateReceived: dateReceived,
          Warehouse: row.warehouse,
          Supplier: row.supplier.trim(),
          PurchaseOrderID: row.purchaseOrderID.trim(),
          ItemSNo: idx + 1,
          ItemCode: row.itemCode.trim(),
          ItemName: row.itemName.trim(),
          Serial_No: row.serialNo.trim(),
          QuantityReceived: Number(row.quantityReceived),
          Condition: row.condition.trim() || 'Good',
          ReceivedBy: row.receivedBy.trim() || actor,
          ApprovalStatus: row.approvalStatus.trim() || 'Approved',
          Notes: row.notes.trim(),
          Item_BaseUOM: row.baseUom.trim() || 'PCS',
          created_by: actor,
          modified_by: actor,
        });

        if (!detailRes.success) {
          showToast(
            'Partial Save Error',
            `Row ${idx + 1} (${row.itemCode}): ${detailRes.message}`,
            'error'
          );
        }
      }

      await runReceiptSearch(searchReceiptId, searchDate, searchType);
      showToast(
        'Receipt Saved',
        `Inventory Receipt ${generatedReceiptId} inserted successfully`,
        'success'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (rec: SavedInventoryReceipt) => {
    if (deletingId === rec.receiptId) return;

    setDeletingId(rec.receiptId);
    try {
      const res = await deleteInventoryReceiptApi({
        ReceiptID: rec.receiptId,
        company_code: companyCode,
        location_code: locationCode,
      });

      if (!res.success) {
        showToast('Delete Failed', res.message || 'Could not delete receipt', 'error');
        return;
      }

      await runReceiptSearch(searchReceiptId, searchDate, searchType);
      if (inspectReceipt?.receiptId === rec.receiptId) {
        setInspectReceipt(null);
      }
      showToast('Deleted', `Inventory Receipt ${rec.receiptId} deleted`, 'info');
    } finally {
      setDeletingId(null);
    }
  };

  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(receipts.length / safePageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedReceipts = receipts.slice(
    (safePage - 1) * safePageSize,
    safePage * safePageSize
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 flex-1">
          {/* Receipt ID Search */}
          <div className="lg:flex-1 lg:min-w-[200px] lg:max-w-xs flex items-stretch rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20 overflow-hidden transition-all">
            <input
              type="text"
              value={searchReceiptId}
              onChange={(e) => setSearchReceiptId(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setPage(1);
                  runReceiptSearch(searchReceiptId, searchDate, searchType);
                }
              }}
              placeholder="Search Receipt ID..."
              className="w-full min-w-0 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setPage(1);
                runReceiptSearch(searchReceiptId, searchDate, searchType);
              }}
              title="Search Receipts"
              aria-label="Search Receipts"
              className="shrink-0 bg-pink-600 hover:bg-pink-700 text-white px-3.5 transition-colors flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          {/* Date Filter */}
          <input
            type="date"
            value={searchDate}
            onChange={(e) => setSearchDate(e.target.value)}
            className="w-full lg:w-auto px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          />

          {/* Transaction Type Filter */}
          <select
            value={searchType}
            onChange={(e) => setSearchType(e.target.value)}
            className="w-full lg:w-auto px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <option value="">All Transaction Types</option>
            {transactionTypes.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 lg:flex-initial justify-center px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Inventory Receipt</span>
          </button>
          <button
            type="button"
            disabled={receiptsLoading || mastersLoading}
            onClick={() => {
              loadMasterDropdowns();
              runReceiptSearch(searchReceiptId, searchDate, searchType);
            }}
            title="Refresh Receipts"
            aria-label="Refresh Receipts"
            className="p-2 rounded-xl border border-pink-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 ${receiptsLoading || mastersLoading ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 dark:border-slate-800 overflow-hidden">
        {receiptsLoading && receipts.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
            <span>Loading inventory receipts...</span>
          </div>
        ) : receipts.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 space-y-2">
            <PackagePlus className="w-8 h-8 text-pink-400 mx-auto" />
            <p>No inventory receipts found.</p>
            {(searchReceiptId || searchDate || searchType) && (
              <button
                type="button"
                onClick={() => {
                  setSearchReceiptId('');
                  setSearchDate('');
                  setSearchType('');
                  setPage(1);
                  runReceiptSearch('', '', '');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-pink-600 text-white font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-pink-200 dark:border-slate-800 bg-pink-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Receipt ID</th>
                    <th className="py-3 px-4">Date Received</th>
                    <th className="py-3 px-4">Transaction Type</th>
                    <th className="py-3 px-4">Warehouse</th>
                    <th className="py-3 px-4">Items / Total Qty</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {paginatedReceipts.map((rec) => (
                    <tr
                      key={rec.receiptId}
                      className="hover:bg-pink-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-pink-600 dark:text-pink-400">
                        {rec.receiptId}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-slate-300">
                        {rec.dateReceived}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-pink-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[10px] uppercase">
                          {rec.receiptType}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                        {rec.warehouse}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {rec.totalItems} {rec.totalItems === 1 ? 'Item' : 'Items'}
                        </span>
                        <span className="text-slate-400 ml-1.5">({rec.totalQty} Qty)</span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={viewLoadingId === rec.receiptId}
                            onClick={() => handleViewReceipt(rec.receiptId)}
                            title="View Receipt Details"
                            className="p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 hover:bg-pink-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-50 cursor-pointer"
                          >
                            {viewLoadingId === rec.receiptId ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === rec.receiptId}
                            onClick={() => handleDelete(rec)}
                            title="Delete Receipt"
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === rec.receiptId ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePagination
              currentPage={safePage}
              totalItems={receipts.length}
              pageSize={safePageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              entityLabel="receipts"
            />
          </>
        )}
      </div>

      {/* Add Inventory Receipt Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800 mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PackagePlus className="w-4 h-4 text-pink-600" />
                Add Inventory Receipt
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveReceipt} className="space-y-5 text-xs">
              {/* Header Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="font-semibold block mb-1">Receipt ID</label>
                  <input
                    type="text"
                    readOnly
                    value={receiptId}
                    placeholder="Auto-generated"
                    className="w-full px-3 py-2 rounded-xl bg-pink-100/70 dark:bg-slate-800/70 border border-pink-200 dark:border-slate-700 font-mono font-bold text-pink-700 dark:text-pink-400 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Receipt Date *</label>
                  <input
                    type="date"
                    required
                    disabled={isSaving || Boolean(receiptId)}
                    value={dateReceived}
                    onChange={(e) => setDateReceived(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Transaction Type *</label>
                  <select
                    required
                    disabled={isSaving || mastersLoading || Boolean(receiptId)}
                    value={receiptType}
                    onChange={(e) => setReceiptType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-pink-50 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    {mastersLoading && transactionTypes.length === 0 ? (
                      <option value="">Loading transaction types...</option>
                    ) : transactionTypes.length === 0 ? (
                      <option value="">No transaction types found</option>
                    ) : (
                      <>
                        <option value="">-- Select Transaction Type --</option>
                        {transactionTypes.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Line Items Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
                    Receipt Line Items
                  </span>
                  <button
                    type="button"
                    disabled={isSaving || Boolean(receiptId)}
                    onClick={handleAddLine}
                    className="px-3 py-1.5 rounded-lg bg-pink-100 dark:bg-slate-800 text-pink-700 dark:text-pink-400 hover:bg-pink-200 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Row
                  </button>
                </div>

                <div className="space-y-3">
                  {lines.map((row, index) => (
                    <div
                      key={row.id}
                      className="p-3.5 rounded-xl bg-pink-50/50 dark:bg-slate-800/40 border border-pink-200 dark:border-slate-700 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-pink-600">
                          Item #{index + 1}
                        </span>
                        {lines.length > 1 && !receiptId && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleRemoveLine(row.id)}
                            className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {/* ItemCode Dropdown */}
                        <div>
                          <label className="font-semibold block mb-1">Item Code *</label>
                          <select
                            required
                            disabled={isSaving || mastersLoading || Boolean(receiptId)}
                            value={row.itemCode}
                            onChange={(e) =>
                              handleLineChange(row.id, 'itemCode', e.target.value)
                            }
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                          >
                            <option value="">-- Select Item --</option>
                            {itemOptions.map((item) => (
                              <option key={item.item_code} value={item.item_code}>
                                {item.item_code} - {item.item_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Warehouse Dropdown */}
                        <div>
                          <label className="font-semibold block mb-1">Warehouse *</label>
                          <select
                            required
                            disabled={isSaving || mastersLoading || Boolean(receiptId)}
                            value={row.warehouse}
                            onChange={(e) =>
                              handleLineChange(row.id, 'warehouse', e.target.value)
                            }
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                          >
                            <option value="">-- Select Warehouse --</option>
                            {warehouses.map((w) => (
                              <option key={w.warehouse_code} value={w.warehouse_code}>
                                {w.warehouse_code}
                                {w.warehouse_name && w.warehouse_name !== w.warehouse_code
                                  ? ` - ${w.warehouse_name}`
                                  : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Quantity Received */}
                        <div>
                          <label className="font-semibold block mb-1">Qty Received *</label>
                          <input
                            type="number"
                            min={1}
                            required
                            disabled={isSaving || Boolean(receiptId)}
                            value={row.quantityReceived}
                            onChange={(e) =>
                              handleLineChange(
                                row.id,
                                'quantityReceived',
                                Number(e.target.value)
                              )
                            }
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700 tabular-nums disabled:opacity-60"
                          />
                        </div>

                        {/* Base UOM */}
                        <div>
                          <label className="font-semibold block mb-1">Base UOM</label>
                          <input
                            type="text"
                            disabled={isSaving || Boolean(receiptId)}
                            value={row.baseUom}
                            onChange={(e) =>
                              handleLineChange(row.id, 'baseUom', e.target.value)
                            }
                            placeholder="e.g. PCS, KG"
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700 disabled:opacity-60"
                          />
                        </div>

                        {/* Optional Metadata */}
                        {/* <div>
                          <label className="font-semibold block mb-1">Supplier</label>
                          <input
                            type="text"
                            disabled={isSaving}
                            value={row.supplier}
                            onChange={(e) =>
                              handleLineChange(row.id, 'supplier', e.target.value)
                            }
                            placeholder="Supplier code/name"
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700"
                          />
                        </div>

                        <div>
                          <label className="font-semibold block mb-1">PO Number</label>
                          <input
                            type="text"
                            disabled={isSaving}
                            value={row.purchaseOrderID}
                            onChange={(e) =>
                              handleLineChange(row.id, 'purchaseOrderID', e.target.value)
                            }
                            placeholder="Optional PO ID"
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700"
                          />
                        </div>

                        <div>
                          <label className="font-semibold block mb-1">Condition</label>
                          <input
                            type="text"
                            disabled={isSaving}
                            value={row.condition}
                            onChange={(e) =>
                              handleLineChange(row.id, 'condition', e.target.value)
                            }
                            placeholder="e.g. Good"
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700"
                          />
                        </div>

                        <div>
                          <label className="font-semibold block mb-1">Notes</label>
                          <input
                            type="text"
                            disabled={isSaving}
                            value={row.notes}
                            onChange={(e) =>
                              handleLineChange(row.id, 'notes', e.target.value)
                            }
                            placeholder="Optional remarks"
                            className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-700"
                          />
                        </div> */}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-3 border-t border-pink-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-pink-200 dark:border-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {receiptId ? 'Close' : 'Cancel'}
                </button>
                {receiptId ? (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    + New Receipt
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                  >
                    {isSaving ? 'Saving Receipt...' : 'Save Inventory Receipt'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Receipt Modal (@mode = 'V') */}
      {inspectReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-pink-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 text-xs max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600">
                  Inventory Receipt Details
                </span>
                <h3 className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {inspectReceipt.receiptId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectReceipt(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Date Received
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {inspectReceipt.dateReceived}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Transaction Type
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {inspectReceipt.receiptType}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-pink-50 dark:bg-slate-800/50 border border-pink-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Total Quantity
                </span>
                <span className="font-bold text-pink-600 dark:text-pink-400 tabular-nums">
                  {inspectReceipt.totalQuantity}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-pink-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-pink-50 dark:bg-slate-800/60 text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3">Warehouse</th>
                    <th className="py-2.5 px-3">Qty</th>
                    <th className="py-2.5 px-3">Condition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 dark:divide-slate-800">
                  {inspectReceipt.items.map((it) => (
                    <tr key={it.sNo}>
                      <td className="py-2.5 px-3 font-mono">{it.sNo}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {it.itemName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {it.itemCode}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">{it.warehouse}</td>
                      <td className="py-2.5 px-3 font-bold tabular-nums">{it.qty}</td>
                      <td className="py-2.5 px-3">{it.condition || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};