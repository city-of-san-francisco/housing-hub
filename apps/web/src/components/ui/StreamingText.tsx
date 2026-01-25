'use client';

import { motion } from 'framer-motion';
import { useMemo } from 'react';

interface StreamingTextProps {
  text: string;
  isStreaming?: boolean;
  className?: string;
}

export function StreamingText({ text, isStreaming = false, className = '' }: StreamingTextProps) {
  // Parse markdown-like formatting
  const formattedContent = useMemo(() => {
    if (!text) return null;

    // Split by markdown patterns
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\n)/g);

    return parts.map((part, i) => {
      if (!part) return null;

      // Bold
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-[var(--text-primary)]">
            {part.slice(2, -2)}
          </strong>
        );
      }

      // Italic
      if (part.startsWith('*') && part.endsWith('*')) {
        return (
          <em key={i} className="italic text-[var(--neon-purple)]">
            {part.slice(1, -1)}
          </em>
        );
      }

      // Code
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={i} className="px-1.5 py-0.5 bg-[var(--background)] rounded text-[var(--neon-cyan)] font-mono text-sm">
            {part.slice(1, -1)}
          </code>
        );
      }

      // Newline
      if (part === '\n') {
        return <br key={i} />;
      }

      // Regular text
      return <span key={i}>{part}</span>;
    });
  }, [text]);

  return (
    <motion.div
      className={`whitespace-pre-wrap leading-relaxed ${isStreaming ? 'streaming-cursor' : ''} ${className}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {formattedContent}
    </motion.div>
  );
}

// Animated typewriter effect for dramatic reveals
interface TypewriterProps {
  text: string;
  speed?: number;
  className?: string;
  onComplete?: () => void;
}

export function Typewriter({ text, speed = 30, className = '', onComplete }: TypewriterProps) {
  return (
    <motion.span
      className={className}
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      onAnimationComplete={onComplete}
    >
      {text.split('').map((char, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            duration: 0.05,
            delay: i * (speed / 1000)
          }}
        >
          {char}
        </motion.span>
      ))}
    </motion.span>
  );
}
