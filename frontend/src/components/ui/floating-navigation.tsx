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
  Wallet
} from 'lucide-react';

interface NavigationItem {
  path: string;
  icon: React.ReactNode;
  label: string;
  enabled?: boolean;
}

interface NavigationProps {
  className?: string;
}

export function FloatingNavigation({ className }: NavigationProps) {
  const pathname = usePathname();

  const navigationItems: NavigationItem[] = [
    {
      path: "/",
      icon: <Home className="h-5 w-5" />,
      label: "Dashboard",
      enabled: true,
    },
    {
      path: "/accounts",
      icon: <CreditCard className="h-5 w-5" />,
      label: "Accounts", 
      enabled: true,
    },
    {
      path: "/transactions",
      icon: <Receipt className="h-5 w-5" />,
      label: "Transactions",
      enabled: true,
    },
    {
      path: "/analytics", 
      icon: <BarChart3 className="h-5 w-5" />,
      label: "Analytics",
      enabled: true,
    },
    {
      path: "/upload",
      icon: <Upload className="h-5 w-5" />,
      label: "Upload",
      enabled: true,
    },
    {
      path: "/settings",
      icon: <Settings className="h-5 w-5" />,
      label: "Settings",
      enabled: true,
    },
  ];

  return (
    <nav
      className={cn(
        "flex flex-col items-center gap-6 py-6 px-3",
        "rounded-xl w-[72px]",
        // Glassmorphism background from Archon
        "backdrop-blur-md bg-gradient-to-b from-white/80 to-white/60 dark:from-white/10 dark:to-black/30",
        "border border-gray-200 dark:border-zinc-800/50",
        "shadow-[0_10px_30px_-15px_rgba(0,0,0,0.1)] dark:shadow-[0_10px_30px_-15px_rgba(0,0,0,0.7)]",
        className,
      )}
    >
      {/* Logo */}
      <div className="relative p-2 rounded-lg transition-all duration-300 flex items-center justify-center">
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
          <Wallet className="h-5 w-5 text-white" />
        </div>
      </div>

      {/* Separator */}
      <div className="w-8 h-px bg-gradient-to-r from-transparent via-gray-300 dark:via-gray-700 to-transparent" />

      {/* Navigation Items */}
      <nav className="flex flex-col gap-4">
        {navigationItems.map((item) => {
          const isActive = pathname === item.path;
          const isEnabled = item.enabled !== false;

          return (
            <div key={item.path} className="group relative">
              <Link
                href={isEnabled ? item.path : "#"}
                className={cn(
                  "relative p-3 rounded-lg transition-all duration-300",
                  "flex items-center justify-center",
                  isActive
                    ? [
                        "bg-gradient-to-b from-white/20 to-white/5 dark:from-white/10 dark:to-black/20",
                        "text-blue-600 dark:text-blue-400",
                        "shadow-[0_5px_15px_-5px_rgba(59,130,246,0.3)] dark:shadow-[0_5px_15px_-5px_rgba(59,130,246,0.5)]",
                      ]
                    : [
                        "text-gray-500 dark:text-zinc-500",
                        "hover:text-blue-600 dark:hover:text-blue-400",
                        "hover:bg-white/10 dark:hover:bg-white/5",
                      ],
                  !isEnabled && "opacity-50 cursor-not-allowed pointer-events-none",
                )}
                onClick={(e) => {
                  if (!isEnabled) {
                    e.preventDefault();
                  }
                }}
              >
                {item.icon}
                {/* Active state decorations with neon line */}
                {isActive && (
                  <>
                    <span className="absolute inset-0 rounded-lg border border-blue-300 dark:border-blue-500/30" />
                    <span className="absolute bottom-0 left-[15%] right-[15%] w-[70%] mx-auto h-[2px] bg-blue-500 shadow-[0_0_10px_2px_rgba(59,130,246,0.4)] dark:shadow-[0_0_20px_5px_rgba(59,130,246,0.7)]" />
                  </>
                )}
              </Link>
              
              {/* Tooltip */}
              <div className="absolute left-full ml-4 top-1/2 -translate-y-1/2 px-3 py-2 bg-gray-800 dark:bg-gray-900 text-white text-sm rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50">
                {item.label}
                <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-gray-800 dark:border-r-gray-900"></div>
              </div>
            </div>
          );
        })}
      </nav>
    </nav>
  );
}