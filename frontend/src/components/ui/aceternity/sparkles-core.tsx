"use client";
import React from "react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

// Simplified Sparkles component using CSS animations instead of particles
export const SimplifiedSparkles = ({
  className,
  particleCount = 20,
}: {
  className?: string;
  particleCount?: number;
}) => {
  return (
    <div className={cn("relative w-full h-full overflow-hidden", className)}>
      {Array.from({ length: particleCount }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 bg-blue-400 rounded-full"
          initial={{
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            opacity: 0,
          }}
          animate={{
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            opacity: [0, 1, 0],
          }}
          transition={{
            duration: Math.random() * 3 + 2,
            repeat: Infinity,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
};