'use client';

import { useState, useRef, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { ChatMessage } from '@/components/ChatMessage';
import { ChatInput } from '@/components/ChatInput';
import { SourceModal } from '@/components/SourceModal';
import { CategoryBadge } from '@/components/CategoryBadge';
import { ComplaintCTA } from '@/components/ComplaintCTA';
import { IconButton, CyberButton } from '@/components/ui/CyberButton';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  CATEGORY_LABELS,
  CATEGORY_DESCRIPTIONS,
  type Message,
  type SearchResult,
  type Category,
} from '@/lib/types';

// Dynamically import 3D mesh to avoid SSR issues
const AnimatedMesh = dynamic(
  () => import('@/components/ui/AnimatedMesh').then(mod => mod.AnimatedMesh),
  { ssr: false }
);

function getWelcomeMessage(category?: Category): Message {
  if (category) {
    return {
      id: 'welcome',
      role: 'assistant',
      content: `Welcome! I'm ready to help you with **${CATEGORY_LABELS[category]}** data.

${CATEGORY_DESCRIPTIONS[category]}

What would you like to know?`,
      timestamp: new Date(),
    };
  }

  return {
    id: 'welcome',
    role: 'assistant',
    content: `Welcome to SF City Data! I can help you find information across 10 categories:

- **Housing & Buildings** - Permits, rent control, evictions
- **Transportation** - Muni, bike lanes, parking, traffic
- **Public Safety** - Crime, fire, 911 data
- **Economy & Community** - Business licenses, development
- And more...

What would you like to know?`,
    timestamp: new Date(),
  };
}

function ChatPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQuery = searchParams.get('q');
  const initialCategory = searchParams.get('category') as Category | null;

  const [category, setCategory] = useState<Category | undefined>(
    initialCategory || undefined
  );
  const [messages, setMessages] = useState<Message[]>([
    getWelcomeMessage(category),
  ]);
  const [loading, setLoading] = useState(false);
  const [selectedSource, setSelectedSource] = useState<SearchResult | null>(
    null
  );
  const [hasProcessedInitial, setHasProcessedInitial] = useState(false);
  const [showMesh, setShowMesh] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = useCallback(
    async (content: string, useCategory?: Category) => {
      const effectiveCategory = useCategory ?? category;

      const userMsg: Message = {
        id: `u-${Date.now()}`,
        role: 'user',
        content,
        timestamp: new Date(),
      };

      const placeholder: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isStreaming: true,
      };

      setMessages((prev) => [...prev, userMsg, placeholder]);
      setLoading(true);
      setShowMesh(true);

      try {
        const history = messages
          .filter((m) => m.role !== 'system' && m.id !== 'welcome')
          .map((m) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          }));

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: content,
            history,
            category: effectiveCategory,
          }),
        });

        if (!res.ok) throw new Error('Request failed');

        const data = await res.json();

        // Update category if returned from API
        if (data.category && !category) {
          setCategory(data.category);
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === placeholder.id
              ? {
                  ...m,
                  content: data.message,
                  sources: data.sources,
                  isStreaming: false,
                  complaint: data.complaint,
                }
              : m
          )
        );
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === placeholder.id
              ? {
                  ...m,
                  content: 'Something went wrong. Please try again.',
                  isStreaming: false,
                }
              : m
          )
        );
      } finally {
        setLoading(false);
        setShowMesh(false);
      }
    },
    [messages, category]
  );

  // Process initial query from URL
  useEffect(() => {
    if (initialQuery && !hasProcessedInitial) {
      setHasProcessedInitial(true);
      // Small delay to ensure UI is ready
      const timer = setTimeout(() => {
        send(initialQuery, initialCategory || undefined);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [initialQuery, initialCategory, hasProcessedInitial, send]);

  const handleClear = () => {
    setMessages([getWelcomeMessage(category)]);
  };

  const handleCategoryChange = (newCategory: Category | undefined) => {
    setCategory(newCategory);
    setMessages([getWelcomeMessage(newCategory)]);
  };

  return (
    <div className="flex flex-col h-screen cyber-gradient-bg">
      {/* Header */}
      <motion.header
        className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-[var(--card-border)] bg-[var(--background)]/80 backdrop-blur-lg"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex items-center gap-3">
          <Link href="/">
            <IconButton
              icon={
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              }
              variant="ghost"
            />
          </Link>
          <div>
            <h1 className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-[var(--neon-pink)] to-[var(--neon-purple)] flex items-center justify-center">
                <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </span>
              SF City Data
            </h1>
            <div className="flex items-center gap-2 mt-0.5">
              {category ? (
                <CategoryBadge category={category} size="sm" />
              ) : (
                <p className="text-xs text-[var(--text-muted)]">All categories</p>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {category && (
            <CyberButton
              variant="ghost"
              size="sm"
              onClick={() => handleCategoryChange(undefined)}
            >
              All
            </CyberButton>
          )}
          <IconButton
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
              </svg>
            }
            variant="ghost"
            onClick={handleClear}
            tooltip="Clear chat"
          />
        </div>
      </motion.header>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto">
          <AnimatePresence>
            {messages.map((m) => (
              <div key={m.id}>
                <ChatMessage
                  message={m}
                  onSourceClick={setSelectedSource}
                />
                {/* Show complaint CTA after assistant messages that detect a complaint */}
                {m.role === 'assistant' && m.complaint?.isComplaint && !m.isStreaming && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                  >
                    <ComplaintCTA
                      category={category}
                      issueId="demo-rent-increase"
                      participantCount={23}
                      issueTitle="Unreasonable Rent Increases in Mission District"
                    />
                  </motion.div>
                )}
              </div>
            ))}
          </AnimatePresence>

          {/* Loading mesh visualization */}
          <AnimatePresence>
            {showMesh && (
              <motion.div
                className="flex justify-center py-8"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                <AnimatedMesh isActive={true} size="sm" />
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={endRef} />
        </div>
      </div>

      {/* Input area */}
      <motion.div
        className="shrink-0 px-4 py-4 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/95 to-transparent"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="max-w-3xl mx-auto">
          <ChatInput
            onSend={(content) => send(content)}
            disabled={loading}
            placeholder={
              category
                ? `Ask about ${CATEGORY_LABELS[category].toLowerCase()}...`
                : 'Ask about SF city data...'
            }
          />
        </div>
      </motion.div>

      {/* Source modal */}
      <AnimatePresence>
        {selectedSource && (
          <SourceModal
            source={selectedSource}
            onClose={() => setSelectedSource(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-screen cyber-gradient-bg">
          <motion.div
            className="w-16 h-16 rounded-full bg-gradient-to-br from-[var(--neon-pink)] to-[var(--neon-purple)]"
            animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
        </div>
      }
    >
      <ChatPageContent />
    </Suspense>
  );
}
