import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  icon?: React.ElementType;
}

export const Card = ({ children, className, title, subtitle, icon: Icon }: CardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "bg-card text-card-foreground p-6 rounded-2xl border border-border/50 shadow-sm hover:shadow-md transition-all duration-300",
        className
      )}
    >
      {(title || Icon) && (
        <div className="flex items-center justify-between mb-4">
          <div>
            {title && <h3 className="text-lg font-semibold tracking-tight">{title}</h3>}
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {Icon && (
            <div className="p-2 bg-primary/10 rounded-xl">
              <Icon className="w-5 h-5 text-primary" />
            </div>
          )}
        </div>
      )}
      {children}
    </motion.div>
  );
};
