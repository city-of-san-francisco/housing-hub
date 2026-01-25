'use client';

import { useState } from 'react';

interface CollectiveBriefProps {
  summary: string;
  lastUpdated: Date;
  isEditable?: boolean;
}

export function CollectiveBrief({
  summary,
  lastUpdated,
  isEditable = false,
}: CollectiveBriefProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Simple markdown-like rendering
  const renderContent = (text: string) => {
    return text.split('\n').map((line, i) => {
      // Headers
      if (line.startsWith('**') && line.endsWith('**')) {
        return (
          <h4 key={i} className="font-semibold mt-4 mb-2">
            {line.replace(/\*\*/g, '')}
          </h4>
        );
      }
      // List items
      if (line.startsWith('- ')) {
        return (
          <li key={i} className="ml-4 list-disc">
            {line.slice(2)}
          </li>
        );
      }
      // Empty lines
      if (line.trim() === '') {
        return <br key={i} />;
      }
      // Regular text
      return <p key={i}>{line}</p>;
    });
  };

  const previewLength = 300;
  const needsTruncation = summary.length > previewLength;
  const displayText = isExpanded ? summary : summary.slice(0, previewLength);

  return (
    <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 bg-[var(--background)] border-b border-[var(--border)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-[var(--primary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="font-medium">Collective Issue Brief</span>
          <span className="px-2 py-0.5 text-xs bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded">
            Living Document
          </span>
        </div>
        {isEditable && (
          <button className="text-sm text-[var(--muted)] hover:text-[var(--foreground)] transition-colors">
            Suggest edit
          </button>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="prose prose-sm dark:prose-invert max-w-none text-[var(--foreground)]">
          {renderContent(displayText)}
          {needsTruncation && !isExpanded && '...'}
        </div>

        {needsTruncation && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="mt-3 text-sm text-[var(--primary)] hover:underline"
          >
            {isExpanded ? 'Show less' : 'Read full brief'}
          </button>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 bg-[var(--background)] border-t border-[var(--border)] text-xs text-[var(--muted)]">
        Last updated: {lastUpdated.toLocaleDateString()} at {lastUpdated.toLocaleTimeString()}
      </div>
    </div>
  );
}
