'use client';

interface ParticipantCounterProps {
  count: number;
  complaintCount: number;
  momentum: 'rising' | 'stable' | 'declining';
  activityLast24h: number;
}

export function ParticipantCounter({
  count,
  complaintCount,
  momentum,
  activityLast24h,
}: ParticipantCounterProps) {
  return (
    <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl p-6">
      {/* Main count - large and prominent */}
      <div className="text-center mb-6">
        <div className="text-6xl font-bold text-[var(--primary)] mb-2">
          {count}
        </div>
        <div className="text-lg text-[var(--muted)]">
          people affected
        </div>
        {momentum === 'rising' && activityLast24h > 0 && (
          <div className="mt-2 text-sm text-orange-400 flex items-center justify-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
            +{activityLast24h} in the last 24 hours
          </div>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="p-3 bg-[var(--background)] rounded-lg">
          <div className="text-2xl font-semibold">{complaintCount}</div>
          <div className="text-xs text-[var(--muted)]">Complaints</div>
        </div>
        <div className="p-3 bg-[var(--background)] rounded-lg">
          <div className="text-2xl font-semibold capitalize">{momentum}</div>
          <div className="text-xs text-[var(--muted)]">Momentum</div>
        </div>
        <div className="p-3 bg-[var(--background)] rounded-lg">
          <div className="text-2xl font-semibold">{activityLast24h}</div>
          <div className="text-xs text-[var(--muted)]">Today</div>
        </div>
      </div>

      {/* Confidence cue */}
      {count >= 10 && (
        <div className="mt-4 pt-4 border-t border-[var(--border)]">
          <div className="flex items-center gap-2 text-sm text-green-400">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span>Multiple verified sources</span>
          </div>
        </div>
      )}
    </div>
  );
}
