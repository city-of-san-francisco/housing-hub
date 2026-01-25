'use client';

import type { CollectiveIssueActivity } from '@/lib/types';

interface ActivityFeedProps {
  activities: CollectiveIssueActivity[];
}

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  join: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
    </svg>
  ),
  contribution: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
    </svg>
  ),
  update: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  ),
  escalation: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
    </svg>
  ),
};

const ACTIVITY_COLORS: Record<string, string> = {
  join: 'bg-blue-500/20 text-blue-400',
  contribution: 'bg-purple-500/20 text-purple-400',
  update: 'bg-amber-500/20 text-amber-400',
  escalation: 'bg-red-500/20 text-red-400',
};

export function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-[var(--background)] border-b border-[var(--border)]">
        <h3 className="font-medium">Recent Activity</h3>
      </div>

      {activities.length === 0 ? (
        <div className="p-4 text-sm text-[var(--muted)] text-center">
          No recent activity
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {activities.map((activity) => {
            const type = activity.type?.toLowerCase() || 'update';
            const icon = ACTIVITY_ICONS[type] || ACTIVITY_ICONS.update;
            const color = ACTIVITY_COLORS[type] || ACTIVITY_COLORS.update;

            return (
              <div key={activity.id} className="p-3 flex items-start gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${color}`}>
                  {icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[var(--foreground)]">
                    {activity.description}
                  </p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {formatTimestamp(new Date(activity.timestamp))}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatTimestamp(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
