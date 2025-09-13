"use client";
import React from "react";
import { motion } from "framer-motion";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line
} from "recharts";
import { cn } from "@/lib/utils";

interface AnimatedPieChartProps {
  data: any[];
  colors: string[];
  className?: string;
}

export const AnimatedPieChart = ({ data, colors, className }: AnimatedPieChartProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
      className={cn("w-full h-full", className)}
    >
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            outerRadius={100}
            fill="#8884d8"
            dataKey="amount"
            animationBegin={0}
            animationDuration={1500}
            label={({ category, amount }) => `${category}: ${amount}`}
          >
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={colors[index % colors.length]}
              />
            ))}
          </Pie>
          <Tooltip 
            formatter={(value: any) => [value, 'Amount']}
            contentStyle={{
              backgroundColor: 'rgba(17, 25, 40, 0.9)',
              border: '1px solid rgba(255, 255, 255, 0.125)',
              borderRadius: '8px',
              color: '#fff'
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </motion.div>
  );
};

interface AnimatedBarChartProps {
  data: any[];
  className?: string;
  xKey: string;
  yKey: string;
  color?: string;
}

export const AnimatedBarChart = ({ 
  data, 
  className, 
  xKey, 
  yKey, 
  color = "#3B82F6" 
}: AnimatedBarChartProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.2 }}
      className={cn("w-full h-full", className)}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis 
            dataKey={xKey} 
            stroke="#9CA3AF"
            fontSize={12}
          />
          <YAxis 
            stroke="#9CA3AF"
            fontSize={12}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 25, 40, 0.9)',
              border: '1px solid rgba(255, 255, 255, 0.125)',
              borderRadius: '8px',
              color: '#fff'
            }}
          />
          <Bar 
            dataKey={yKey} 
            fill={color}
            animationDuration={1500}
            animationBegin={200}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </motion.div>
  );
};

interface AnimatedLineChartProps {
  data: any[];
  className?: string;
  xKey: string;
  yKey: string;
  color?: string;
}

export const AnimatedLineChart = ({ 
  data, 
  className, 
  xKey, 
  yKey, 
  color = "#10B981" 
}: AnimatedLineChartProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.8, delay: 0.4 }}
      className={cn("w-full h-full", className)}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis 
            dataKey={xKey} 
            stroke="#9CA3AF"
            fontSize={12}
          />
          <YAxis 
            stroke="#9CA3AF"
            fontSize={12}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 25, 40, 0.9)',
              border: '1px solid rgba(255, 255, 255, 0.125)',
              borderRadius: '8px',
              color: '#fff'
            }}
          />
          <Line 
            type="monotone" 
            dataKey={yKey} 
            stroke={color}
            strokeWidth={3}
            dot={{ fill: color, strokeWidth: 2, r: 6 }}
            activeDot={{ r: 8, stroke: color, strokeWidth: 2 }}
            animationDuration={2000}
            animationBegin={0}
          />
        </LineChart>
      </ResponsiveContainer>
    </motion.div>
  );
};