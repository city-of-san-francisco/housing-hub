'use client';

import { useState, useCallback, useEffect, useRef, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { classifyInput } from '@/lib/classify';
import type { SpeechRecognition } from '@/types/speech-recognition';
import { MicButton, IconButton } from '@/components/ui/CyberButton';
import { GlassCard } from '@/components/ui/GlassCard';
import { WaveformVisualizer } from '@/components/ui/WaveformVisualizer';

// Dynamically import 3D mesh to avoid SSR issues
const AnimatedMesh = dynamic(
  () => import('@/components/ui/AnimatedMesh').then(mod => mod.AnimatedMesh),
  {
    ssr: false,
    loading: () => (
      <div className="w-64 h-64 rounded-full bg-gradient-to-br from-[var(--bridge-red)]/30 to-[var(--teal)]/30 animate-pulse" />
    )
  }
);

// Check for Web Speech API support
const isSpeechSupported = () =>
  typeof window !== 'undefined' &&
  ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

// Menu items for the side panel
const MENU_ITEMS = [
  {
    id: 'housing',
    title: 'Housing Issue',
    description: 'Rent increases, evictions, permits',
    icon: '🏠',
    query: 'I have a housing issue'
  },
  {
    id: 'report',
    title: 'Report Problem',
    description: 'Streets, safety, noise complaints',
    icon: '⚠️',
    query: 'I want to report a problem'
  },
  {
    id: 'services',
    title: 'Find Services',
    description: 'Benefits, assistance, resources',
    icon: '🔍',
    query: 'I need to find city services'
  },
  {
    id: 'transport',
    title: 'Transportation',
    description: 'Muni, parking, bike lanes',
    icon: '🌉',
    query: 'I have a transportation question'
  },
  {
    id: 'search',
    title: 'Explore Data',
    description: 'Search all city datasets',
    icon: '📊',
    route: '/search'
  },
];

function HomePage() {
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    setSpeechSupported(isSpeechSupported());
  }, []);

  const handleTranscript = useCallback(
    async (text: string) => {
      setIsProcessing(true);
      setError(null);

      try {
        const result = await classifyInput(text);
        const params = new URLSearchParams({
          q: text,
          category: result.category,
        });
        router.push(`/chat?${params.toString()}`);
      } catch (err) {
        setError('Failed to process your request. Please try again.');
        console.error('Processing error:', err);
        setIsProcessing(false);
      }
    },
    [router]
  );

  const startRecording = useCallback(async () => {
    if (!speechSupported) {
      setError('Voice input not supported. Please type your message.');
      return;
    }

    try {
      setError(null);
      setTranscript('');

      const SpeechRecognitionCtor =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionCtor) {
        setError('Voice input not supported.');
        return;
      }
      const recognition = new SpeechRecognitionCtor();

      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsRecording(true);

      recognition.onresult = (event) => {
        const current = event.resultIndex;
        const result = event.results[current];
        const text = result[0].transcript;
        setTranscript(text);

        if (result.isFinal) {
          handleTranscript(text);
          setIsRecording(false);
        }
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setError('Microphone access denied.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Try again.');
        } else {
          setError('Voice recognition failed.');
        }
        setIsRecording(false);
      };

      recognition.onend = () => setIsRecording(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Voice input failed.');
      console.error('Speech recognition error:', err);
    }
  }, [speechSupported, handleTranscript]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current && isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  }, [isRecording]);

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (textInput.trim() && !isProcessing) {
      handleTranscript(textInput.trim());
      setTextInput('');
    }
  };

  const handleMenuAction = (item: typeof MENU_ITEMS[0]) => {
    setShowMenu(false);
    if (item.route) {
      router.push(item.route);
    } else if (item.query) {
      handleTranscript(item.query);
    }
  };

  const micState = isProcessing ? 'processing' : isRecording ? 'listening' : 'idle';

  return (
    <main className="min-h-screen flex flex-col cyber-gradient-bg relative overflow-hidden">
      {/* Decorative glows */}
      <div className="absolute top-0 right-0 w-96 h-96 bridge-glow pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-80 h-80 nature-gradient-orb pointer-events-none" />

      {/* Header */}
      <header className="shrink-0 flex items-center justify-between px-6 py-5 relative z-10">
        <motion.button
          onClick={() => setShowMenu(true)}
          className="w-14 h-14 rounded-2xl bg-[var(--bridge-red)] flex items-center justify-center shadow-lg"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          style={{ boxShadow: '0 8px 32px var(--bridge-red-glow)' }}
        >
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </motion.button>

        <div className="text-sm text-[var(--text-muted)] tracking-wide">
          San Francisco
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 relative z-10">
        {/* Welcome text */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.6 }}
        >
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-heading gradient-text mb-4 leading-tight">
            Welcome to Clanker City
          </h1>
          <p className="text-3xl sm:text-4xl font-heading text-white">
            What&apos;s up?
          </p>
        </motion.div>

        {/* Mic button with mesh */}
        <motion.div
          className="relative mb-12"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          {/* 3D Animated mesh */}
          <AnimatePresence>
            {(isRecording || isProcessing) && (
              <motion.div
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1.3 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                <AnimatedMesh
                  isActive={isRecording}
                  size="lg"
                  className="absolute"
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mic button */}
          <MicButton
            state={micState}
            onClick={isRecording ? stopRecording : startRecording}
            size="lg"
          />
        </motion.div>

        {/* Waveform visualizer when recording */}
        <AnimatePresence>
          {isRecording && (
            <motion.div
              className="mb-8"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <WaveformVisualizer isActive={isRecording} barCount={9} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live transcript */}
        <AnimatePresence>
          {transcript && isRecording && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mb-8"
            >
              <GlassCard className="max-w-lg">
                <p className="text-white text-lg text-center font-light italic">{transcript}</p>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Status */}
        <motion.p
          className="text-base text-[var(--text-secondary)] tracking-wide"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {isRecording
            ? 'Listening...'
            : isProcessing
            ? 'Processing your request...'
            : 'Tap to speak or type below'}
        </motion.p>

        {/* Error message */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-6"
            >
              <GlassCard className="border-[var(--bridge-red)]/50 max-w-md">
                <p className="text-[var(--bridge-red)] text-center font-medium">{error}</p>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom input bar */}
      <div className="shrink-0 p-6 relative z-10">
        <form onSubmit={handleTextSubmit} className="max-w-2xl mx-auto">
          <div className="glass-card px-5 py-4 flex items-center gap-4">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type your situation here..."
              disabled={isProcessing || isRecording}
              className="flex-1 bg-transparent text-white text-lg placeholder-[var(--text-muted)] focus:outline-none"
            />
            <motion.button
              type="submit"
              disabled={isProcessing || !textInput.trim() || isRecording}
              className="w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                background: textInput.trim() && !isProcessing
                  ? 'linear-gradient(135deg, var(--bridge-red) 0%, var(--bridge-red-light) 100%)'
                  : 'var(--card-bg)'
              }}
              whileHover={!isProcessing && textInput.trim() ? { scale: 1.05 } : undefined}
              whileTap={!isProcessing && textInput.trim() ? { scale: 0.95 } : undefined}
            >
              <svg
                className={`w-6 h-6 ${textInput.trim() ? 'text-white' : 'text-[var(--text-muted)]'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </motion.button>
          </div>
        </form>
      </div>

      {/* Slide-out side panel */}
      <AnimatePresence>
        {showMenu && (
          <>
            {/* Backdrop */}
            <motion.div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMenu(false)}
            />

            {/* Side panel */}
            <motion.div
              className="fixed inset-y-0 left-0 w-96 max-w-[90vw] bg-[var(--background-secondary)] z-50 flex flex-col"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            >
              {/* Panel header */}
              <div className="flex items-center justify-between p-6 border-b border-[var(--card-border)]">
                <h2 className="text-2xl font-heading gradient-text">Clanker City</h2>
                <IconButton
                  icon={
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  }
                  variant="ghost"
                  onClick={() => setShowMenu(false)}
                />
              </div>

              {/* Menu items */}
              <div className="flex-1 overflow-y-auto p-4">
                <p className="text-sm text-[var(--text-muted)] px-4 mb-4 tracking-wide uppercase">
                  Quick Actions
                </p>
                <div className="space-y-2">
                  {MENU_ITEMS.map((item, i) => (
                    <motion.button
                      key={item.id}
                      onClick={() => handleMenuAction(item)}
                      className="w-full p-4 rounded-2xl text-left hover:bg-[var(--bridge-red)]/10 transition-all duration-300 group"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      whileHover={{ x: 8 }}
                    >
                      <div className="flex items-center gap-4">
                        <span className="text-3xl">{item.icon}</span>
                        <div className="flex-1">
                          <h3 className="text-lg font-medium text-white group-hover:text-[var(--bridge-red)] transition-colors">
                            {item.title}
                          </h3>
                          <p className="text-sm text-[var(--text-muted)]">
                            {item.description}
                          </p>
                        </div>
                        <svg
                          className="w-5 h-5 text-[var(--text-muted)] group-hover:text-[var(--teal)] transition-colors"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Panel footer */}
              <div className="p-6 border-t border-[var(--card-border)]">
                <p className="text-xs text-[var(--text-muted)] text-center">
                  Powered by San Francisco Open Data
                </p>
              </div>

              {/* Decorative gradient at bottom */}
              <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-[var(--nature-green)]/10 to-transparent pointer-events-none" />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center cyber-gradient-bg">
        <motion.div
          className="w-20 h-20 rounded-full bg-gradient-to-br from-[var(--bridge-red)] to-[var(--teal)]"
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
      </div>
    }>
      <HomePage />
    </Suspense>
  );
}
