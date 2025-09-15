"use client";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const FloatingNav = ({
  navItems,
  className,
}: {
  navItems: {
    name: string;
    link: string;
    icon?: JSX.Element;
  }[];
  className?: string;
}) => {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isScrollingDown, setIsScrollingDown] = useState(false);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const updatePosition = () => {
      const window = globalThis.window;
      if (window !== undefined) {
        const scrollY = window.scrollY;
        const scrollingDown = scrollY > lastScrollY;
        
        setIsScrollingDown(scrollingDown);
        
        // Always show at top of page
        if (scrollY < 100) {
          setVisible(true);
        } 
        // Hide when scrolling down past 200px with some momentum
        else if (scrollingDown && scrollY > 200 && scrollY - lastScrollY > 10) {
          setVisible(false);
        }
        // Show when scrolling up with some momentum or when hovering near top
        else if (!scrollingDown && (scrollY - lastScrollY < -10 || scrollY < 150)) {
          setVisible(true);
        }
        
        // Auto-show after 2 seconds of no scrolling (for UX)
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          setVisible(true);
        }, 2000);
        
        setLastScrollY(scrollY);
      }
    };

    const window = globalThis.window;
    if (window !== undefined) {
      window.addEventListener("scroll", updatePosition, { passive: true });
      return () => {
        window.removeEventListener("scroll", updatePosition);
        clearTimeout(timeoutId);
      };
    }
  }, [lastScrollY]);

  return (
    <AnimatePresence mode="wait">
      <motion.nav
        role="navigation"
        aria-label="Main navigation"
        initial={{
          opacity: 1,
          y: -100,
        }}
        animate={{
          y: visible ? 0 : -100,
          opacity: visible ? 1 : 0,
        }}
        transition={{
          duration: 0.2,
        }}
        className={cn(
          "flex max-w-fit fixed top-4 sm:top-10 inset-x-0 mx-auto border border-white/[0.2] rounded-full bg-black/80 backdrop-blur-md shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.1),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.08)] z-[5000] px-2 sm:pr-2 sm:pl-8 py-2 items-center justify-center space-x-1 sm:space-x-4",
          className
        )}
        style={{
          backdropFilter: "blur(16px) saturate(180%)",
          backgroundColor: "rgba(17, 25, 40, 0.75)",
          borderRadius: "12px",
          border: "1px solid rgba(255, 255, 255, 0.125)",
        }}
      >
        {navItems.map((navItem, idx) => (
          <Link
            key={`link-${idx}`}
            href={navItem.link}
            className={cn(
              "relative flex items-center space-x-1 px-2 py-1 rounded-full text-neutral-50 hover:text-neutral-300 transition-colors duration-200 min-h-[44px] min-w-[44px] justify-center sm:justify-start",
              pathname === navItem.link && "text-blue-400"
            )}
            aria-label={`Navigate to ${navItem.name}`}
            aria-current={pathname === navItem.link ? 'page' : undefined}
          >
            <span className="block sm:hidden text-lg">{navItem.icon}</span>
            <span className="text-sm !cursor-pointer hidden sm:block">{navItem.name}</span>
            <span className="text-xs !cursor-pointer block sm:hidden">{navItem.name.slice(0, 4)}</span>
            {pathname === navItem.link && (
              <motion.div
                layoutId="active-nav"
                className="absolute inset-0 bg-blue-500/20 rounded-full -z-10"
                transition={{ type: "spring", bounce: 0.3, duration: 0.6 }}
              />
            )}
          </Link>
        ))}
      </motion.nav>
    </AnimatePresence>
  );
};