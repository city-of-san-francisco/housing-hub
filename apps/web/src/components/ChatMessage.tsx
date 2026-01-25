'use client';

import { motion } from 'framer-motion';
import type { Message, SearchResult } from '@/lib/types';
import { StreamingText } from '@/components/ui/StreamingText';
import { TypingIndicator } from '@/components/ui/WaveformVisualizer';
import { IconButton } from '@/components/ui/CyberButton';

interface Props {
  message: Message;
  onSourceClick?: (source: SearchResult) => void;
}

export function ChatMessage({ message, onSourceClick }: Props) {
  const isUser = message.role === 'user';

  if (message.role === 'system') {
    return (
      <motion.div
        className="flex justify-center my-4"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="px-4 py-2 text-sm text-[var(--text-muted)] glass-card">
          {message.content}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-6`}
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      {/* Avatar for assistant */}
      {!isUser && (
        <motion.div
          className="shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-[var(--neon-pink)] to-[var(--neon-purple)] flex items-center justify-center mr-3 mt-1"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
        </motion.div>
      )}

      <div
        className={`max-w-[80%] ${
          isUser ? 'chat-bubble-user px-5 py-4' : 'chat-bubble-assistant px-5 py-4'
        }`}
      >
        {/* Streaming indicator */}
        {message.isStreaming && !message.content ? (
          <TypingIndicator />
        ) : (
          <>
            {/* Message content */}
            <StreamingText
              text={message.content}
              isStreaming={message.isStreaming}
              className={`text-sm ${isUser ? 'text-white' : 'text-[var(--text-primary)]'}`}
            />

            {/* Sources */}
            {message.sources && message.sources.length > 0 && (
              <motion.div
                className="mt-4 pt-4 border-t border-[var(--card-border)]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
              >
                <p className="text-xs text-[var(--text-muted)] mb-3 flex items-center gap-2">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  Sources
                </p>
                <div className="flex flex-wrap gap-2">
                  {message.sources.slice(0, 3).map((source, i) => (
                    <motion.button
                      key={source.id || i}
                      onClick={() => onSourceClick?.(source)}
                      className="px-3 py-1.5 text-xs bg-[var(--background)] hover:bg-[var(--neon-pink)]/10 border border-[var(--card-border)] hover:border-[var(--neon-pink)] rounded-xl transition-all duration-200 truncate max-w-[180px] text-[var(--text-secondary)] hover:text-[var(--neon-pink)]"
                      title={source.title || source.preview}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {source.title || source.preview?.slice(0, 30) || `Source ${i + 1}`}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Action buttons for assistant messages */}
            {!isUser && !message.isStreaming && message.content && (
              <motion.div
                className="mt-4 pt-3 border-t border-[var(--card-border)] flex items-center gap-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
              >
                <IconButton
                  icon={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  }
                  variant="ghost"
                  tooltip="Copy"
                  onClick={() => navigator.clipboard.writeText(message.content)}
                />
                <IconButton
                  icon={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                    </svg>
                  }
                  variant="ghost"
                  tooltip="Good response"
                />
                <IconButton
                  icon={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    </svg>
                  }
                  variant="ghost"
                  tooltip="Read aloud"
                />
                <IconButton
                  icon={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  }
                  variant="ghost"
                  tooltip="Regenerate"
                />
              </motion.div>
            )}
          </>
        )}

        {/* Timestamp */}
        <div
          className={`text-xs mt-3 ${
            isUser ? 'text-white/50' : 'text-[var(--text-muted)]'
          }`}
        >
          {message.timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
      </div>

      {/* User avatar */}
      {isUser && (
        <motion.div
          className="shrink-0 w-8 h-8 rounded-xl overflow-hidden ml-3 mt-1"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <div className="w-full h-full bg-gradient-to-br from-[var(--neon-cyan)] to-[var(--neon-purple)] flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
