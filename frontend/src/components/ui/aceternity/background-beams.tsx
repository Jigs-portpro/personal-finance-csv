"use client";
import React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export const BackgroundBeams = ({ 
  className,
  children 
}: { 
  className?: string;
  children?: React.ReactNode;
}) => {
  const beams = Array.from({ length: 6 }, (_, i) => (
    <motion.div
      key={i}
      className="absolute bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-cyan-500/20 blur-sm"
      style={{
        left: `${Math.random() * 100}%`,
        top: `${Math.random() * 100}%`,
        width: `${Math.random() * 300 + 100}px`,
        height: '2px',
        transform: `rotate(${Math.random() * 360}deg)`,
      }}
      animate={{
        opacity: [0, 1, 0],
        x: [0, Math.random() * 100 - 50],
        y: [0, Math.random() * 100 - 50],
      }}
      transition={{
        duration: Math.random() * 3 + 2,
        repeat: Infinity,
        delay: Math.random() * 2,
      }}
    />
  ));

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <div className="absolute inset-0">
        {beams}
      </div>
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};