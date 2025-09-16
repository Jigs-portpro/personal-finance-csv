'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  Home,
  CreditCard,
  BarChart3,
  Upload,
  Settings,
  Grid3X3,
  Building
} from 'lucide-react'

const navItems = [
  { href: '/', icon: Home, label: 'Dashboard' },
  { href: '/transactions', icon: Grid3X3, label: 'Transactions' },
  { href: '/accounts', icon: CreditCard, label: 'Accounts' },
  { href: '/merchants', icon: Building, label: 'Merchants' },
  { href: '/analytics', icon: BarChart3, label: 'Analytics' },
  { href: '/upload', icon: Upload, label: 'Upload' },
  { href: '/settings', icon: Settings, label: 'Settings' },
]

export function FloatingNavigation() {
  const pathname = usePathname()

  return (
    <div className="flex flex-col bg-black/80 backdrop-blur-sm border border-gray-800 rounded-xl p-2 gap-1">
      {navItems.map((item) => {
        const Icon = item.icon
        const isActive = pathname === item.href
        
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center justify-center w-12 h-12 rounded-lg transition-all duration-200 hover:scale-110 group relative',
              isActive
                ? 'bg-white/20 text-white'
                : 'text-gray-400 hover:text-white hover:bg-white/10'
            )}
          >
            <Icon className="w-5 h-5" />
            
            {/* Tooltip */}
            <div className="absolute left-full ml-3 px-2 py-1 bg-black border border-gray-700 rounded text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap">
              {item.label}
            </div>
          </Link>
        )
      })}
    </div>
  )
}