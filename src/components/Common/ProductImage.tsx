// ProductImage.tsx
import React, { useState, useEffect, useRef } from 'react';
import { ShoppingBag } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  category?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  className = '',
  category,
}) => {
  const cleanSrc = typeof src === 'string' ? src.trim() : '';
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(!cleanSrc);

  useEffect(() => {
    if (!cleanSrc) {
      setLoaded(false);
      setError(true);
      return;
    }

    setError(false);

    // If already completed/cached by browser (e.g., base64 or fast load), show immediately
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [cleanSrc]);

  const showFallback = error || !cleanSrc;

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}
    >
      {/* Loading Skeleton */}
      {!showFallback && !loaded && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 dark:from-slate-800 dark:via-slate-700 dark:to-slate-800" />
      )}

      {/* Styled Fallback if missing or fails */}
      {showFallback ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-1.5 text-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400">
          <div className="w-7 h-7 mb-1 rounded-full bg-slate-200/80 dark:bg-slate-700/80 flex items-center justify-center text-slate-700 dark:text-slate-300">
            <ShoppingBag className="w-3.5 h-3.5" />
          </div>
          <span className="text-[10px] font-medium line-clamp-1 leading-tight">
            {alt || category || 'YJK Luxury'}
          </span>
        </div>
      ) : (
        <img
          ref={imgRef}
          key={cleanSrc}
          src={cleanSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onLoad={() => {
            setError(false);
            setLoaded(true);
          }}
          onError={() => {
            setLoaded(false);
            setError(true);
          }}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};