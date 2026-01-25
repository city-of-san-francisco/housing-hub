'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { SearchBar } from '@/components/SearchBar';
import { SearchResults } from '@/components/SearchResults';
import type { SearchResponse } from '@/lib/types';

const EXAMPLES = [
  'eviction notices mission',
  'rent controlled buildings',
  'building permit kitchen',
  'housing code violations',
  'property tax assessment',
];

export default function SearchPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = useCallback(async (query: string) => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&content=true`);
      if (!res.ok) throw new Error((await res.json()).error || 'Search failed');
      setResult(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An error occurred');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <main className="min-h-screen flex flex-col items-center px-4 py-16">
      <div className="flex flex-col items-center gap-8 w-full max-w-4xl">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-2">SF Housing Search</h1>
          <p className="text-[var(--muted)]">Search 800,000+ housing records</p>
        </div>

        <div className="flex items-center gap-2 p-1 bg-[var(--card-bg)] border border-[var(--border)] rounded-full">
          <Link
            href="/"
            className="px-4 py-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)] rounded-full transition-colors"
          >
            Voice
          </Link>
          <span className="px-4 py-2 text-sm font-medium bg-[var(--primary)] text-white rounded-full">
            Search
          </span>
          <Link
            href="/chat"
            className="px-4 py-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)] rounded-full transition-colors"
          >
            Chat
          </Link>
        </div>

        <SearchBar onSearch={handleSearch} isLoading={loading} />

        {error && (
          <div className="w-full max-w-2xl p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {result && (
          <SearchResults
            results={result.results}
            query={result.query}
            source={result.source}
            timing={result.timing}
          />
        )}

        {!result && !error && (
          <div className="text-center mt-8">
            <h2 className="text-lg font-medium mb-4">Example queries</h2>
            <div className="flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  onClick={() => handleSearch(ex)}
                  className="px-3 py-1.5 text-sm bg-[var(--card-bg)] border border-[var(--border)] rounded-full hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
                >
                  {ex}
                </button>
              ))}
            </div>

            <div className="mt-12 p-6 bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl max-w-md mx-auto">
              <h3 className="font-semibold mb-2">Try the AI Chat</h3>
              <p className="text-sm text-[var(--muted)] mb-4">
                Ask questions in natural language about SF city data.
              </p>
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-white text-sm font-medium rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
              >
                Start chatting
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
        )}

        <footer className="mt-16 text-center text-sm text-[var(--muted)]">
          <p>City of San Francisco Civic Technology</p>
          <p className="mt-1">
            Data from{' '}
            <a href="https://datasf.org" className="underline hover:text-[var(--primary)]" target="_blank" rel="noopener noreferrer">
              DataSF
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
