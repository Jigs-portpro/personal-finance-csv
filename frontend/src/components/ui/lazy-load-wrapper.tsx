'use client';

import React, { lazy, Suspense } from 'react';

interface LazyLoadWrapperProps {
  children: React.ReactNode;
  fallback?: React.ComponentType;
  className?: string;
}

const DefaultFallback = () => (
  <div className="animate-pulse bg-gray-200 rounded-lg h-64 w-full flex items-center justify-center">
    <div className="text-gray-500">Loading...</div>
  </div>
);

export const LazyLoadWrapper: React.FC<LazyLoadWrapperProps> = ({
  children,
  fallback: Fallback = DefaultFallback,
  className = ''
}) => {
  return (
    <Suspense fallback={<Fallback />}>
      <div className={className}>
        {children}
      </div>
    </Suspense>
  );
};

export const createLazyComponent = <T extends Record<string, any>>(
  importFn: () => Promise<{ default: React.ComponentType<T> }>
) => {
  return lazy(importFn);
};