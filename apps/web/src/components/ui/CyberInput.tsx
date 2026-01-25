'use client';

import { motion } from 'framer-motion';
import { forwardRef, InputHTMLAttributes, TextareaHTMLAttributes, ReactNode } from 'react';

interface CyberInputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  variant?: 'default' | 'search';
}

export const CyberInput = forwardRef<HTMLInputElement, CyberInputProps>(
  ({ icon, iconPosition = 'left', variant = 'default', className = '', ...props }, ref) => {
    const variantClasses = {
      default: 'cyber-input',
      search: 'search-bar'
    };

    return (
      <div className={`relative ${variantClasses[variant]} flex items-center`}>
        {icon && iconPosition === 'left' && (
          <span className="absolute left-4 text-[var(--text-muted)]">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          className={`
            w-full bg-transparent px-4 py-3
            ${icon && iconPosition === 'left' ? 'pl-12' : ''}
            ${icon && iconPosition === 'right' ? 'pr-12' : ''}
            text-[var(--text-primary)] placeholder-[var(--text-muted)]
            focus:outline-none
            ${className}
          `}
          {...props}
        />
        {icon && iconPosition === 'right' && (
          <span className="absolute right-4 text-[var(--text-muted)]">
            {icon}
          </span>
        )}
      </div>
    );
  }
);

CyberInput.displayName = 'CyberInput';

// Textarea variant
interface CyberTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  variant?: 'default' | 'chat';
}

export const CyberTextarea = forwardRef<HTMLTextAreaElement, CyberTextareaProps>(
  ({ variant = 'default', className = '', ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={`
          w-full bg-transparent px-4 py-3 resize-none
          text-[var(--text-primary)] placeholder-[var(--text-muted)]
          focus:outline-none
          ${variant === 'chat' ? 'text-sm leading-relaxed' : ''}
          ${className}
        `}
        {...props}
      />
    );
  }
);

CyberTextarea.displayName = 'CyberTextarea';

// Search bar with icon
interface SearchBarProps extends InputHTMLAttributes<HTMLInputElement> {
  onSearch?: (value: string) => void;
}

export function SearchBar({ onSearch, className = '', ...props }: SearchBarProps) {
  return (
    <motion.div
      className={`search-bar flex items-center px-4 py-3 ${className}`}
      whileFocus={{ scale: 1.01 }}
    >
      <svg className="w-5 h-5 text-[var(--text-muted)] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="text"
        className="flex-1 bg-transparent px-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSearch) {
            onSearch((e.target as HTMLInputElement).value);
          }
        }}
        {...props}
      />
    </motion.div>
  );
}
