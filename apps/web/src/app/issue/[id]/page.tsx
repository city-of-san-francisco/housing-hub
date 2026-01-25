'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { CategoryBadge } from '@/components/CategoryBadge';
import { ParticipantCounter } from '@/components/collective/ParticipantCounter';
import { ContributionEditor } from '@/components/collective/ContributionEditor';
import { ContributionList } from '@/components/collective/ContributionList';
import { CollectiveBrief } from '@/components/collective/CollectiveBrief';
import { ActivityFeed } from '@/components/collective/ActivityFeed';
import { ActionCTA } from '@/components/collective/ActionCTA';
import type {
  CollectiveIssue,
  CollectiveContribution,
  CollectiveIssueActivity,
  Category,
  ContributionType,
} from '@/lib/types';

// GraphQL query function
async function fetchCollectiveIssue(id: string): Promise<CollectiveIssue | null> {
  const query = `
    query GetCollectiveIssue($id: ID!) {
      collectiveIssue(id: $id) {
        id
        issueId
        issue {
          id
          title
          summary
          category
          locationScope
          location
          status
          createdAt
          updatedAt
        }
        aggregatedSummary
        participantCount
        complaintCount
        lastUpdated
        lastActivity
        momentum
        verified
        recentContributions {
          id
          content
          type
          createdAt
          isAnonymous
          authorDisplayName
        }
        recentActivity {
          id
          type
          description
          timestamp
        }
        stats {
          totalParticipants
          totalContributions
          activityLast24h
          activityLast7d
        }
      }
    }
  `;

  const response = await fetch('/api/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { id } }),
  });

  const data = await response.json();
  if (data.errors) {
    console.error('GraphQL errors:', data.errors);
    return null;
  }

  return data.data?.collectiveIssue || null;
}

async function joinIssue(collectiveIssueId: string): Promise<boolean> {
  const mutation = `
    mutation JoinCollectiveIssue($collectiveIssueId: ID!) {
      joinCollectiveIssue(collectiveIssueId: $collectiveIssueId) {
        id
        participantCount
      }
    }
  `;

  const response = await fetch('/api/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mutation, variables: { collectiveIssueId } }),
  });

  const data = await response.json();
  return !data.errors;
}

async function addContribution(input: {
  collectiveIssueId: string;
  content: string;
  type: ContributionType;
  isAnonymous: boolean;
}): Promise<CollectiveContribution | null> {
  const mutation = `
    mutation AddContribution($input: CreateContributionInput!) {
      addContribution(input: $input) {
        id
        content
        type
        createdAt
        isAnonymous
        authorDisplayName
      }
    }
  `;

  const response = await fetch('/api/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: mutation,
      variables: {
        input: {
          ...input,
          type: input.type.toUpperCase(),
        },
      },
    }),
  });

  const data = await response.json();
  if (data.errors) {
    console.error('GraphQL errors:', data.errors);
    return null;
  }

  return data.data?.addContribution || null;
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function CollectiveIssuePage({ params }: PageProps) {
  const resolvedParams = use(params);
  const [collectiveIssue, setCollectiveIssue] = useState<CollectiveIssue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasJoined, setHasJoined] = useState(false);
  const [contributions, setContributions] = useState<CollectiveContribution[]>([]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);

      const data = await fetchCollectiveIssue(resolvedParams.id);
      if (data) {
        setCollectiveIssue(data);
        setContributions(data.recentContributions || []);
      } else {
        setError('Issue not found');
      }

      setLoading(false);
    }

    load();
  }, [resolvedParams.id]);

  const handleJoin = async () => {
    if (!collectiveIssue) return;

    const success = await joinIssue(collectiveIssue.id);
    if (success) {
      setHasJoined(true);
      setCollectiveIssue((prev) =>
        prev
          ? { ...prev, participantCount: prev.participantCount + 1 }
          : null
      );
    }
  };

  const handleContribute = async (
    content: string,
    type: ContributionType,
    isAnonymous: boolean
  ) => {
    if (!collectiveIssue) return;

    const newContribution = await addContribution({
      collectiveIssueId: collectiveIssue.id,
      content,
      type,
      isAnonymous,
    });

    if (newContribution) {
      setContributions((prev) => [newContribution, ...prev]);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)]" />
      </div>
    );
  }

  if (error || !collectiveIssue) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-red-500">Issue Not Found</h1>
        <p className="text-[var(--muted)]">{error || 'This collective issue does not exist.'}</p>
        <Link
          href="/"
          className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)]"
        >
          Go Home
        </Link>
      </div>
    );
  }

  const { issue } = collectiveIssue;
  const category = issue.category.toLowerCase() as Category;

  return (
    <div className="min-h-screen bg-[var(--background)]">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-[var(--card-bg)] border-b border-[var(--border)]">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <Link
              href="/chat"
              className="p-2 text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--background)] rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <CategoryBadge category={category} size="sm" />
                {collectiveIssue.verified && (
                  <span className="px-2 py-0.5 text-xs bg-green-500/10 text-green-400 border border-green-500/30 rounded-full">
                    Verified
                  </span>
                )}
                <span className={`px-2 py-0.5 text-xs rounded-full ${
                  collectiveIssue.momentum === 'rising'
                    ? 'bg-orange-500/10 text-orange-400 border border-orange-500/30'
                    : collectiveIssue.momentum === 'declining'
                    ? 'bg-gray-500/10 text-gray-400 border border-gray-500/30'
                    : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                }`}>
                  {collectiveIssue.momentum === 'rising' ? 'Rising' : collectiveIssue.momentum === 'declining' ? 'Declining' : 'Stable'}
                </span>
              </div>
              <h1 className="font-semibold text-lg">{issue.title}</h1>
              {issue.location && (
                <p className="text-sm text-[var(--muted)]">{issue.location}</p>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Participant Counter - Prominent */}
        <section className="mb-8">
          <ParticipantCounter
            count={collectiveIssue.participantCount}
            complaintCount={collectiveIssue.complaintCount}
            momentum={collectiveIssue.momentum}
            activityLast24h={collectiveIssue.stats?.activityLast24h || 0}
          />
        </section>

        {/* Action CTA */}
        <section className="mb-8">
          <ActionCTA
            hasJoined={hasJoined}
            onJoin={handleJoin}
            participantCount={collectiveIssue.participantCount}
          />
        </section>

        {/* Collective Brief (Living Document) */}
        <section className="mb-8">
          <CollectiveBrief
            summary={collectiveIssue.aggregatedSummary}
            lastUpdated={new Date(collectiveIssue.lastUpdated)}
            isEditable={hasJoined}
          />
        </section>

        {/* Two-column layout for contributions and activity */}
        <div className="grid md:grid-cols-3 gap-6">
          {/* Contributions - Main Column */}
          <div className="md:col-span-2 space-y-6">
            {/* Contribution Editor */}
            {hasJoined && (
              <section>
                <ContributionEditor onSubmit={handleContribute} />
              </section>
            )}

            {/* Contribution List */}
            <section>
              <h2 className="text-lg font-semibold mb-4">
                Contributions ({contributions.length})
              </h2>
              <ContributionList contributions={contributions} />
            </section>
          </div>

          {/* Activity Feed - Sidebar */}
          <div className="md:col-span-1">
            <ActivityFeed
              activities={collectiveIssue.recentActivity || []}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
