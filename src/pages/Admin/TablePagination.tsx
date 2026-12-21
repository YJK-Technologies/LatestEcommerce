// TablePagination.tsx
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface TablePaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  entityLabel?: string;
  showPageSize?: boolean;
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  entityLabel = 'items',
  showPageSize = false,
}) => {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * safePageSize + 1;
  const endIndex = Math.min(totalItems, safePage * safePageSize);

  return (
    <div className="px-3 sm:px-4 py-3 border-t border-pink-200 dark:border-slate-800 flex flex-row flex-nowrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500">
      <div className="min-w-0 flex items-center">
        <span className="tabular-nums truncate">
          Showing {startIndex}–{endIndex} of {totalItems} {entityLabel}
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          disabled={safePage <= 1 || totalItems === 0}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          aria-label="Previous page"
          className="p-1 sm:p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="px-1.5 sm:px-2 font-bold text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={safePage >= totalPages || totalItems === 0}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          aria-label="Next page"
          className="p-1 sm:p-1.5 rounded-lg border border-pink-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};