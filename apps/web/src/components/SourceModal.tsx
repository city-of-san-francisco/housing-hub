'use client';

import { motion } from 'framer-motion';
import type { SearchResult } from '@/lib/types';
import { IconButton } from '@/components/ui/CyberButton';

interface SourceModalProps {
  source: SearchResult | null;
  onClose: () => void;
}

export function SourceModal({ source, onClose }: SourceModalProps) {
  if (!source) return null;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="w-full max-w-2xl max-h-[80vh] glass-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 20 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[var(--card-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--neon-pink)] to-[var(--neon-purple)] flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h2 className="font-semibold text-[var(--text-primary)] truncate max-w-md">
                {source.title || 'Source Document'}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Relevance: {source.score ? `${(source.score * 100).toFixed(0)}%` : 'N/A'}
              </p>
            </div>
          </div>
          <IconButton
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            }
            variant="ghost"
            onClick={onClose}
          />
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto max-h-[60vh]">
          {/* Metadata */}
          {source.metadata && Object.keys(source.metadata).length > 0 && (
            <motion.div
              className="mb-5 p-4 bg-[var(--background)] rounded-xl border border-[var(--card-border)]"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <p className="text-xs text-[var(--text-muted)] mb-3 flex items-center gap-2">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                Metadata
              </p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {Object.entries(source.metadata).map(([key, value]) => (
                  <div key={key} className="flex flex-col">
                    <span className="text-xs text-[var(--text-muted)] capitalize">{key}</span>
                    <span className="text-[var(--text-primary)] truncate">{String(value) || '-'}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Main content */}
          <motion.div
            className="prose prose-sm max-w-none"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
              {source.content || source.preview || 'No content available'}
            </p>
          </motion.div>

          {/* Keywords */}
          {source.keywords && source.keywords.length > 0 && (
            <motion.div
              className="mt-5 pt-5 border-t border-[var(--card-border)]"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <p className="text-xs text-[var(--text-muted)] mb-3 flex items-center gap-2">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                </svg>
                Keywords
              </p>
              <div className="flex flex-wrap gap-2">
                {source.keywords.map((keyword, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 text-xs bg-[var(--neon-pink)]/10 text-[var(--neon-pink)] border border-[var(--neon-pink)]/20 rounded-lg"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </motion.div>
          )}

          {/* Footer info */}
          <motion.div
            className="mt-5 pt-5 border-t border-[var(--card-border)] flex items-center justify-between text-xs text-[var(--text-muted)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <span>ID: {source.id}</span>
            <span>Score: {source.score?.toFixed(3) || 'N/A'}</span>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}
