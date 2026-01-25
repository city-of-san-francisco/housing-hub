'use client';

import Link from 'next/link';
import type { Category } from '@/lib/types';

interface ComplaintCTAProps {
  category?: Category;
  issueId?: string; // If we find an existing collective issue
  participantCount?: number;
  issueTitle?: string;
  onReportIssue?: () => void;
}

export function ComplaintCTA({
  category,
  issueId,
  participantCount = 0,
  issueTitle,
  onReportIssue,
}: ComplaintCTAProps) {
  const hasExistingIssue = !!issueId && participantCount > 0;

  return (
    <div className="mt-4 p-4 bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/30 rounded-xl">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
        <div className="flex-1">
          {hasExistingIssue ? (
            <>
              <h4 className="font-medium text-[var(--foreground)] mb-1">
                Others are experiencing this too
              </h4>
              <p className="text-sm text-[var(--muted)] mb-3">
                <strong className="text-blue-400">{participantCount} people</strong> have joined together on{' '}
                <span className="text-[var(--foreground)]">&quot;{issueTitle}&quot;</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/issue/${issueId}`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                  Join this collective
                </Link>
                <button
                  onClick={onReportIssue}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] rounded-lg hover:bg-[var(--card-bg)] transition-colors"
                >
                  Report separately
                </button>
              </div>
            </>
          ) : (
            <>
              <h4 className="font-medium text-[var(--foreground)] mb-1">
                Experiencing an issue?
              </h4>
              <p className="text-sm text-[var(--muted)] mb-3">
                Report this issue and connect with others who may be affected. Your voice is stronger together.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/issue/demo-rent-increase?from=chat${category ? `&category=${category}` : ''}`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  Report this issue
                </Link>
                <button
                  onClick={() => {
                    // In a real implementation, this would search for related issues
                    alert('Searching for related issues...');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] rounded-lg hover:bg-[var(--card-bg)] transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Find related issues
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-[var(--muted)]">
        Your identity remains anonymous unless you choose otherwise.
      </p>
    </div>
  );
}
