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
  CreditCard,
  BookOpen,
  Search,
  Filter,
  Plus,
  User,
  Bell,
  HelpCircle,
  LogOut,
  Wallet
} from 'lucide-react';

const mainNavigation = [
  { name: 'Dashboard', href: '/', icon: Home },
  { name: 'Accounts', href: '/accounts', icon: CreditCard },
  { name: 'Transactions', href: '/transactions', icon: Receipt },
  { name: 'Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Upload', href: '/upload', icon: Upload },
];

const bottomNavigation = [
  { name: 'Settings', href: '/settings', icon: Settings },
  { name: 'Help', href: '/help', icon: HelpCircle },
];

export function SidebarNavigation() {
  const pathname = usePathname();

  return (
    <div className="flex h-screen w-64 flex-col bg-[#0A0A0F] border-r border-gray-800">
      {/* Logo/Header */}
      <div className="flex h-16 items-center px-6 border-b border-gray-800">
        <div className="flex items-center space-x-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600">
            <Wallet className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">Finance Hub</h1>
            <p className="text-xs text-gray-400">Personal Finance</p>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-4 py-4 border-b border-gray-800">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search knowledge base..."
            className="w-full rounded-lg bg-gray-800/50 py-2 pl-10 pr-4 text-sm text-white placeholder-gray-400 border border-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="px-4 py-4 border-b border-gray-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <span className="text-sm text-gray-300">Quick Actions</span>
          </div>
          <button className="rounded-md bg-emerald-600/20 p-1.5 text-emerald-400 hover:bg-emerald-600/30 transition-colors">
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto">
        <nav className="px-4 py-4 space-y-1">
          {mainNavigation.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "group flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200",
                  isActive
                    ? "bg-emerald-600/20 text-emerald-400 border border-emerald-600/30"
                    : "text-gray-300 hover:bg-gray-800/50 hover:text-white"
                )}
              >
                <Icon className={cn(
                  "mr-3 h-5 w-5 flex-shrink-0",
                  isActive ? "text-emerald-400" : "text-gray-400 group-hover:text-white"
                )} />
                {item.name}
                {isActive && (
                  <div className="ml-auto h-2 w-2 rounded-full bg-emerald-400" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Stats Section */}
        <div className="px-4 py-6 border-t border-gray-800 mt-6">
          <div className="space-y-4">
            <div className="text-sm text-gray-400">Quick Stats</div>
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="h-2 w-2 rounded-full bg-orange-400" />
                  <span className="text-sm text-gray-300">Active</span>
                </div>
                <span className="text-sm text-orange-400 font-medium">1,247</span>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="text-sm text-gray-300">Income</span>
                </div>
                <span className="text-sm text-emerald-400 font-medium">$5,429</span>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="h-2 w-2 rounded-full bg-red-400" />
                  <span className="text-sm text-gray-300">Expenses</span>
                </div>
                <span className="text-sm text-red-400 font-medium">$3,241</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="border-t border-gray-800 p-4 space-y-1">
        {bottomNavigation.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                isActive
                  ? "bg-emerald-600/20 text-emerald-400"
                  : "text-gray-400 hover:bg-gray-800/50 hover:text-white"
              )}
            >
              <Icon className="mr-3 h-4 w-4" />
              {item.name}
            </Link>
          );
        })}
        
        {/* User Profile */}
        <div className="mt-4 pt-4 border-t border-gray-800">
          <div className="flex items-center px-3 py-2">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center">
              <User className="h-4 w-4 text-white" />
            </div>
            <div className="ml-3 flex-1">
              <p className="text-sm font-medium text-white">John Doe</p>
              <p className="text-xs text-gray-400">john@example.com</p>
            </div>
            <button className="text-gray-400 hover:text-white transition-colors">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}