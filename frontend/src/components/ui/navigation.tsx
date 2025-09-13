'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { 
  Home, 
  Upload, 
  Receipt, 
  BarChart3, 
  DollarSign, 
  Settings,
  Menu,
  X,
  CreditCard
} from 'lucide-react';
import { useState } from 'react';
import { FloatingNav } from './aceternity/floating-nav';

const navigation = [
  { name: 'Dashboard', href: '/', icon: Home },
  { name: 'Accounts', href: '/accounts', icon: CreditCard },
  { name: 'Upload', href: '/upload', icon: Upload },
  { name: 'Transactions', href: '/transactions', icon: Receipt },
  { name: 'Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Subscriptions', href: '/subscriptions', icon: DollarSign },
];

export function Navigation() {
  const floatingNavItems = navigation.map((item) => {
    const Icon = item.icon;
    return {
      name: item.name,
      link: item.href,
      icon: <Icon className="h-4 w-4 text-neutral-500" />,
    };
  });

  return (
    <>
      {/* Floating Navigation */}
      <FloatingNav navItems={floatingNavItems} />
      
      {/* Optional: Traditional navigation for fallback or special cases */}
      {/* You can keep this hidden or remove it entirely */}
    </>
  );
}