'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import type { SpeechRecognition } from '@/types/speech-recognition';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  onRecordingChange?: (recording: boolean) => void;
  disabled?: boolean;
  placeholder?: string;
}

// Check for Web Speech API support
const isSpeechSupported = () =>
  typeof window !== 'undefined' &&
  ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

export function VoiceInput({
  onTranscript,
  onRecordingChange,
  disabled = false,
  placeholder = "What's up?",
}: VoiceInputProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [speechSupported, setSpeechSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    setSpeechSupported(isSpeechSupported());
  }, []);

  useEffect(() => {
    onRecordingChange?.(isRecording);
  }, [isRecording, onRecordingChange]);

  const startRecording = useCallback(async () => {
    if (!speechSupported) {
      setError('Voice input not supported in this browser. Please type your message.');
      return;
    }

    try {
      setError(null);
      setTranscript('');

      // Use Web Speech API (client-side, free, instant)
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

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event) => {
        const current = event.resultIndex;
        const result = event.results[current];
        const text = result[0].transcript;

        setTranscript(text);

        if (result.isFinal) {
          onTranscript(text);
          setIsRecording(false);
        }
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setError('Microphone access denied. Please allow microphone access or type your message.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Please try again or type your message.');
        } else {
          setError('Voice recognition failed. Please type your message.');
        }
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Voice input failed. Please type your message.');
      console.error('Speech recognition error:', err);
    }
  }, [speechSupported, onTranscript]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current && isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  }, [isRecording]);

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (textInput.trim() && !disabled) {
      onTranscript(textInput.trim());
      setTextInput('');
      setTranscript('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleTextSubmit(e);
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto">
      {/* Main input area */}
      <div className="relative">
        <form onSubmit={handleTextSubmit}>
          <div className="flex items-center gap-3 p-4 bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl shadow-lg">
            {/* Mic button */}
            {speechSupported && (
              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                disabled={disabled}
                className={`
                  shrink-0 w-14 h-14 rounded-full flex items-center justify-center
                  transition-all duration-300
                  ${
                    isRecording
                      ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                      : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)]'
                  }
                  ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                `}
                aria-label={isRecording ? 'Stop recording' : 'Start recording'}
              >
                {isRecording ? (
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                    <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                  </svg>
                )}
              </button>
            )}

            {/* Text input */}
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled || isRecording}
              rows={1}
              className="flex-1 px-3 py-2 bg-transparent text-[var(--foreground)] placeholder-[var(--muted)] resize-none focus:outline-none text-base leading-relaxed"
              style={{ maxHeight: '120px' }}
            />

            {/* Send button */}
            <button
              type="submit"
              disabled={disabled || !textInput.trim() || isRecording}
              className="shrink-0 p-3 bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label="Send message"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            </button>
          </div>
        </form>

        {/* Recording indicator */}
        {isRecording && (
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 flex items-center gap-2 text-red-500 text-sm">
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            Listening...
          </div>
        )}
      </div>

      {/* Live transcript display */}
      {transcript && isRecording && (
        <div className="mt-4 p-3 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg">
          <p className="text-sm text-[var(--muted)]">Hearing:</p>
          <p className="text-[var(--foreground)] italic">{transcript}</p>
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Helper text */}
      <p className="text-xs text-[var(--muted)] text-center mt-3">
        {speechSupported
          ? 'Tap the mic to speak, or type your question'
          : 'Type your question below'}
      </p>
    </div>
  );
}
