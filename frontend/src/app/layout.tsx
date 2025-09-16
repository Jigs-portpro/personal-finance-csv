import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Toaster } from 'react-hot-toast'
import { FloatingNavigation } from '@/components/ui/floating-navigation'
import '@/utils/errorSuppression'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Finance Hub - Personal Finance Tracker',
  description: 'Smart financial categorization and tracking with AI-powered insights',
  keywords: ['finance', 'budgeting', 'expenses', 'categorization', 'CSV', 'bank statements'],
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full dark">
      <body className={`${inter.className} h-full bg-black text-white antialiased`}>
        <div className="relative min-h-screen bg-white dark:bg-black overflow-hidden">
          {/* Fixed full-page background grid that doesn't scroll */}
          <div className="fixed inset-0 neon-grid pointer-events-none z-0" />

          {/* Floating Navigation */}
          <div className="fixed left-6 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-4">
            <FloatingNavigation />
          </div>

          {/* Main Content Area - matches Archon layout exactly */}
          <div className="relative flex-1 pl-[100px] z-10">
            <div className="container mx-auto px-8 relative">
              <div className="min-h-screen pt-8 pb-16">
                {children}
              </div>
            </div>
          </div>
        </div>
        
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#1F2937',
              color: '#fff',
              border: '1px solid #374151',
            },
          }}
        />
      </body>
    </html>
  )
}