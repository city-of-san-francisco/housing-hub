'use client';

import type { CollectiveContribution, ContributionType } from '@/lib/types';

interface ContributionListProps {
  contributions: CollectiveContribution[];
}

const TYPE_STYLES: Record<ContributionType, { bg: string; text: string; label: string }> = {
  fact: { bg: 'bg-blue-500/10', text: 'text-blue-400', label: 'Fact' },
  anecdote: { bg: 'bg-purple-500/10', text: 'text-purple-400', label: 'Story' },
  evidence: { bg: 'bg-green-500/10', text: 'text-green-400', label: 'Evidence' },
  proposal: { bg: 'bg-amber-500/10', text: 'text-amber-400', label: 'Proposal' },
};

export function ContributionList({ contributions }: ContributionListProps) {
  if (contributions.length === 0) {
    return (
      <div className="text-center py-8 text-[var(--muted)]">
        <p>No contributions yet.</p>
        <p className="text-sm mt-1">Be the first to share your experience.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {contributions.map((contribution) => {
        const type = (contribution.type?.toLowerCase() || 'anecdote') as ContributionType;
        const style = TYPE_STYLES[type] || TYPE_STYLES.anecdote;

        return (
          <div
            key={contribution.id}
            className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl p-4"
          >
            {/* Header */}
            <div className="flex items-center gap-2 mb-2">
              <span className={`px-2 py-0.5 text-xs rounded ${style.bg} ${style.text}`}>
                {style.label}
              </span>
              <span className="text-sm text-[var(--muted)]">
                {contribution.authorDisplayName || 'Anonymous'}
              </span>
              <span className="text-xs text-[var(--muted)]">
                {formatDate(new Date(contribution.createdAt))}
              </span>
            </div>

            {/* Content */}
            <p className="text-[var(--foreground)] whitespace-pre-wrap">
              {contribution.content}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function formatDate(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);

  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
