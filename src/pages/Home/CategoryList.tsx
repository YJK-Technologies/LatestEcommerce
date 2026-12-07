// CategoryList.tsx
import React from 'react';
import { Category } from '../../types';
import { ProductImage } from '../../components/Common/ProductImage';

interface CategoryListProps {
  categories: Category[];
  loading?: boolean;
  limit?: number;
  onSelectCategory: (cat: Category) => void;
  className?: string;
}

const CategoryCardItem: React.FC<{
  cat: Category;
  onSelect: (cat: Category) => void;
}> = ({ cat, onSelect }) => {
  const count = cat.productCount ?? 0;

  return (
    <div
      onClick={() => onSelect(cat)}
      className="group p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40 hover:shadow-lg transition-all duration-300 text-center cursor-pointer flex flex-col items-center"
    >
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden mb-2.5 relative bg-slate-100 dark:bg-slate-800 shadow-inner group-hover:scale-105 transition-transform duration-300">
        <ProductImage
          src={cat.image}
          alt={cat.name}
          className="w-full h-full object-cover"
        />
      </div>
      <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1">
        {cat.name}
      </h3>
      <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
        {count} {count === 1 ? 'Product' : 'Products'}
      </span>
    </div>
  );
};

export const CategoryList: React.FC<CategoryListProps> = ({
  categories,
  loading = false,
  limit = 12,
  onSelectCategory,
  className = '',
}) => {
  if (loading) {
    return (
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4 ${className}`}
      >
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={`cat-skeleton-${idx}`}
            className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center"
          >
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl mb-2.5 bg-slate-200 dark:bg-slate-800 animate-pulse blur-sm" />
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800 animate-pulse mb-1" />
            <div className="h-2.5 w-14 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  const visibleCategories = categories
    .filter((c) => c.status !== 'Hidden')
    .slice(0, limit);

  if (visibleCategories.length === 0) {
    return null;
  }

  return (
    <div
      className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4 ${className}`}
    >
      {visibleCategories.map((cat) => (
        <CategoryCardItem key={cat.id} cat={cat} onSelect={onSelectCategory} />
      ))}
    </div>
  );
};