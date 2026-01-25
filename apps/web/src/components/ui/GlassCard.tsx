'use client';

import { motion, HTMLMotionProps } from 'framer-motion';
import { ReactNode } from 'react';

interface GlassCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode;
  variant?: 'default' | 'elevated' | 'bordered';
  glow?: boolean;
  glowColor?: 'red' | 'teal' | 'green';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function GlassCard({
  children,
  variant = 'default',
  glow = false,
  glowColor = 'red',
  padding = 'md',
  className = '',
  ...motionProps
}: GlassCardProps) {
  const paddingClasses = {
    none: '',
    sm: 'p-3',
    md: 'p-5',
    lg: 'p-8'
  };

  const glowClasses = {
    red: 'glow-red',
    teal: 'glow-teal',
    green: 'glow-green'
  };

  const variantClasses = {
    default: 'glass-card',
    elevated: 'glass-card shadow-xl shadow-black/20',
    bordered: 'glass-card border-[var(--card-border-hover)]'
  };

  return (
    <motion.div
      className={`
        ${variantClasses[variant]}
        ${paddingClasses[padding]}
        ${glow ? glowClasses[glowColor] : ''}
        ${className}
      `}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
      whileHover={{ scale: 1.01 }}
      {...motionProps}
    >
      {children}
    </motion.div>
  );
}

// Feature card variant with icon and arrow
interface FeatureCardProps {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  onClick?: () => void;
}

export function FeatureCard({ icon, title, subtitle, onClick }: FeatureCardProps) {
  return (
    <motion.button
      onClick={onClick}
      className="feature-card w-full text-left flex items-center gap-4"
      whileHover={{ scale: 1.02, y: -4 }}
      whileTap={{ scale: 0.98 }}
    >
      {icon && (
        <div className="shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--bridge-red)] to-[var(--teal)] flex items-center justify-center text-white">
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-[var(--text-primary)] truncate">{title}</p>
        {subtitle && (
          <p className="text-sm text-[var(--text-muted)] truncate">{subtitle}</p>
        )}
      </div>
      <svg className="w-5 h-5 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M17 7H7M17 7V17" />
      </svg>
    </motion.button>
  );
}

// History item variant
interface HistoryItemProps {
  icon?: ReactNode;
  iconColor?: string;
  title: string;
  subtitle: string;
  onClick?: () => void;
}

export function HistoryItem({ icon, iconColor = 'var(--bridge-red)', title, subtitle, onClick }: HistoryItemProps) {
  return (
    <motion.button
      onClick={onClick}
      className="history-item w-full text-left"
      whileHover={{ x: 4 }}
      whileTap={{ scale: 0.98 }}
    >
      <div
        className="history-item-icon shrink-0 mr-4"
        style={{ borderColor: iconColor }}
      >
        {icon || (
          <svg className="w-5 h-5" style={{ color: iconColor }} fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-[var(--text-primary)] truncate">{title}</p>
        <p className="text-sm text-[var(--text-muted)] truncate">{subtitle}</p>
      </div>
      <svg className="w-5 h-5 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </motion.button>
  );
}
