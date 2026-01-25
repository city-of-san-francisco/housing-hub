'use client';

import { motion } from 'framer-motion';

interface WaveformVisualizerProps {
  isActive?: boolean;
  barCount?: number;
  className?: string;
}

export function WaveformVisualizer({ isActive = false, barCount = 5, className = '' }: WaveformVisualizerProps) {
  const bars = Array.from({ length: barCount }, (_, i) => i);

  return (
    <div className={`wave-container ${className}`}>
      {bars.map((i) => (
        <motion.div
          key={i}
          className="wave-bar"
          style={{
            height: 16 + (i % 3) * 8 + Math.sin(i) * 4
          }}
          animate={isActive ? {
            scaleY: [0.5, 1.5, 0.5],
          } : {
            scaleY: 0.5
          }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: i * 0.1,
            ease: 'easeInOut'
          }}
        />
      ))}
    </div>
  );
}

// Dots indicator for loading/thinking
export function ThinkingDots({ className = '' }: { className?: string }) {
  return (
    <div className={`cyber-dots ${className}`}>
      <div className="cyber-dot" />
      <div className="cyber-dot" />
      <div className="cyber-dot" />
    </div>
  );
}

// Typing indicator
export function TypingIndicator({ className = '' }: { className?: string }) {
  return (
    <motion.div
      className={`flex items-center gap-1.5 ${className}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-2 h-2 rounded-full bg-gradient-to-r from-[var(--neon-pink)] to-[var(--neon-purple)]"
          animate={{
            y: [0, -8, 0],
            opacity: [0.5, 1, 0.5]
          }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: i * 0.15,
            ease: 'easeInOut'
          }}
        />
      ))}
    </motion.div>
  );
}
