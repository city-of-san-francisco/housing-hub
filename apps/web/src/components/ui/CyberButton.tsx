'use client';

import { motion, HTMLMotionProps } from 'framer-motion';
import { ReactNode } from 'react';

interface CyberButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  glow?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
}

export function CyberButton({
  children,
  variant = 'primary',
  size = 'md',
  glow = false,
  loading = false,
  icon,
  iconPosition = 'left',
  disabled,
  className = '',
  ...motionProps
}: CyberButtonProps) {
  const sizeClasses = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-3 text-base',
    lg: 'px-8 py-4 text-lg'
  };

  const variantClasses = {
    primary: 'gradient-button',
    secondary: 'bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-primary)] hover:border-[var(--neon-pink)] hover:text-[var(--neon-pink)]',
    outline: 'gradient-button-outline',
    ghost: 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--neon-pink)] hover:bg-[var(--neon-pink)]/10'
  };

  return (
    <motion.button
      className={`
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${glow ? 'glow-pink' : ''}
        rounded-2xl font-medium transition-all duration-300
        disabled:opacity-50 disabled:cursor-not-allowed
        flex items-center justify-center gap-2
        ${className}
      `}
      disabled={disabled || loading}
      whileHover={!disabled ? { scale: 1.02 } : undefined}
      whileTap={!disabled ? { scale: 0.98 } : undefined}
      {...motionProps}
    >
      {loading ? (
        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : (
        <>
          {icon && iconPosition === 'left' && icon}
          {children}
          {icon && iconPosition === 'right' && icon}
        </>
      )}
    </motion.button>
  );
}

// Specialized mic button with animated states
interface MicButtonProps {
  state: 'idle' | 'listening' | 'processing';
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
}

export function MicButton({ state, onClick, size = 'lg' }: MicButtonProps) {
  const sizeClasses = {
    sm: 'w-16 h-16',
    md: 'w-24 h-24',
    lg: 'w-32 h-32 sm:w-40 sm:h-40'
  };

  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-16 h-16 sm:w-20 sm:h-20'
  };

  const stateClasses = {
    idle: 'mic-button-idle',
    listening: 'mic-button-idle mic-button-listening',
    processing: 'mic-button-idle mic-button-processing'
  };

  return (
    <div className="relative">
      {/* Pulse rings when listening */}
      {state === 'listening' && (
        <>
          <div
            className="ring-pulse"
            style={{
              width: '100%',
              height: '100%',
              top: 0,
              left: 0
            }}
          />
          <div
            className="ring-pulse"
            style={{
              width: '100%',
              height: '100%',
              top: 0,
              left: 0,
              animationDelay: '0.5s'
            }}
          />
        </>
      )}

      <motion.button
        type="button"
        onClick={onClick}
        disabled={state === 'processing'}
        className={`
          ${sizeClasses[size]}
          ${stateClasses[state]}
          rounded-full flex items-center justify-center
          disabled:cursor-not-allowed relative z-10
        `}
        whileHover={state !== 'processing' ? { scale: 1.05 } : undefined}
        whileTap={state !== 'processing' ? { scale: 0.95 } : undefined}
        aria-label={state === 'listening' ? 'Stop recording' : 'Start recording'}
      >
        {state === 'listening' ? (
          // Stop icon
          <svg className={iconSizes[size] + ' text-white'} fill="currentColor" viewBox="0 0 24 24">
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        ) : state === 'processing' ? (
          // Spinner
          <svg className={iconSizes[size] + ' text-white animate-spin'} fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : (
          // Mic icon
          <svg className={iconSizes[size] + ' text-white'} fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        )}
      </motion.button>
    </div>
  );
}

// Icon button for actions
interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  icon: ReactNode;
  tooltip?: string;
  variant?: 'default' | 'ghost';
}

export function IconButton({ icon, tooltip, variant = 'default', className = '', ...motionProps }: IconButtonProps) {
  return (
    <motion.button
      className={`
        ${variant === 'default' ? 'action-icon' : 'p-2 text-[var(--text-secondary)] hover:text-[var(--neon-pink)] rounded-lg transition-colors'}
        ${className}
      `}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      title={tooltip}
      {...motionProps}
    >
      {icon}
    </motion.button>
  );
}
