'use client';

import { useState } from 'react';
import type { ContributionType } from '@/lib/types';

interface ContributionEditorProps {
  onSubmit: (content: string, type: ContributionType, isAnonymous: boolean) => void;
}

const CONTRIBUTION_TYPES: { value: ContributionType; label: string; description: string }[] = [
  { value: 'fact', label: 'Fact', description: 'Verifiable information or data' },
  { value: 'anecdote', label: 'Story', description: 'Personal experience' },
  { value: 'evidence', label: 'Evidence', description: 'Documentation or proof' },
  { value: 'proposal', label: 'Proposal', description: 'Suggested action or solution' },
];

export function ContributionEditor({ onSubmit }: ContributionEditorProps) {
  const [content, setContent] = useState('');
  const [type, setType] = useState<ContributionType>('anecdote');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onSubmit(content.trim(), type, isAnonymous);
      setContent('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl p-4">
      <h3 className="font-medium mb-3">Add your experience or evidence</h3>

      <form onSubmit={handleSubmit}>
        {/* Contribution type selector */}
        <div className="flex flex-wrap gap-2 mb-3">
          {CONTRIBUTION_TYPES.map((ct) => (
            <button
              key={ct.value}
              type="button"
              onClick={() => setType(ct.value)}
              className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                type === ct.value
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[var(--background)] border-[var(--border)] hover:border-[var(--primary)]'
              }`}
              title={ct.description}
            >
              {ct.label}
            </button>
          ))}
        </div>

        {/* Content textarea */}
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            type === 'fact'
              ? 'Share a verifiable fact or data point...'
              : type === 'anecdote'
              ? 'Share your personal experience...'
              : type === 'evidence'
              ? 'Describe documentation or evidence you have...'
              : 'Propose an action or solution...'
          }
          rows={4}
          className="w-full px-3 py-2 bg-[var(--background)] border border-[var(--border)] rounded-lg text-[var(--foreground)] placeholder-[var(--muted)] focus:outline-none focus:border-[var(--primary)] resize-none"
        />

        {/* Options and submit */}
        <div className="mt-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="rounded border-[var(--border)]"
            />
            <span className="text-[var(--muted)]">Post anonymously</span>
          </label>

          <button
            type="submit"
            disabled={!content.trim() || isSubmitting}
            className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </button>
        </div>
      </form>
    </div>
  );
}
