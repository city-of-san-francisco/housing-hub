'use client';

import type { SearchResult } from '@/lib/types';

interface SearchResultsProps {
  results: SearchResult[];
  query: string;
  source: 'local' | 'database';
  timing?: number;
}

export function SearchResults({
  results,
  query,
  source,
  timing,
}: SearchResultsProps) {
  if (results.length === 0) {
    return (
      <div className="text-center py-8 text-[var(--muted)]">
        <p>No results found for "{query}"</p>
        <p className="text-sm mt-2">Try different keywords or check your spelling</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl">
      <div className="flex items-center justify-between mb-4 text-sm text-[var(--muted)]">
        <span>
          Found {results.length} result{results.length !== 1 ? 's' : ''}
        </span>
        <span className="flex items-center gap-2">
          {source === 'database' ? (
            <span className="px-2 py-0.5 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 rounded text-xs">
              GB10 Database
            </span>
          ) : (
            <span className="px-2 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 rounded text-xs">
              Local Cache
            </span>
          )}
          {timing && <span>{timing}ms</span>}
        </span>
      </div>

      <div className="space-y-4">
        {results.map((result, index) => (
          <div
            key={result.id || index}
            className="p-4 bg-[var(--card-bg)] border border-[var(--border)] rounded-lg hover:border-[var(--primary)] transition-colors"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                {result.title && (
                  <h3 className="font-medium text-[var(--foreground)] truncate mb-1">
                    {result.title}
                  </h3>
                )}
                <p className="text-sm text-[var(--muted)] line-clamp-3">
                  {result.preview || result.content || 'No preview available'}
                </p>
                {result.keywords && result.keywords.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {result.keywords.slice(0, 5).map((keyword, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 bg-[var(--background)] text-[var(--muted)] text-xs rounded"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-right text-xs text-[var(--muted)] shrink-0">
                <div>Score: {result.score?.toFixed(2) || 'N/A'}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
