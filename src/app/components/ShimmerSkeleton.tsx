import React from 'react';

interface ShimmerSkeletonProps {
  className?: string;
  count?: number;
}

export function ShimmerSkeleton({ className = '', count = 1 }: ShimmerSkeletonProps) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className={`relative overflow-hidden bg-gray-200 dark:bg-gray-800 rounded-lg ${className}`}
        >
          <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/20 dark:via-white/5 to-transparent" />
        </div>
      ))}
    </>
  );
}

export function ProductSkeleton() {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-3xl p-3 border border-gray-100 dark:border-gray-800 space-y-4">
      <ShimmerSkeleton className="aspect-square w-full rounded-2xl" />
      <div className="space-y-2 px-1">
        <ShimmerSkeleton className="h-4 w-1/2" />
        <ShimmerSkeleton className="h-6 w-3/4" />
        <div className="flex justify-between items-center pt-2">
          <ShimmerSkeleton className="h-6 w-20" />
          <ShimmerSkeleton className="h-9 w-9 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
