'use client';

interface ActionCTAProps {
  hasJoined: boolean;
  onJoin: () => void;
  participantCount: number;
}

export function ActionCTA({ hasJoined, onJoin, participantCount }: ActionCTAProps) {
  if (hasJoined) {
    return (
      <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
            <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1">
            <div className="font-medium text-green-400">You've joined this issue</div>
            <div className="text-sm text-[var(--muted)]">
              Your voice is part of {participantCount} affected people
            </div>
          </div>
        </div>

        {/* Secondary actions */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="px-3 py-1.5 text-sm bg-[var(--background)] border border-[var(--border)] rounded-lg hover:border-[var(--primary)] transition-colors">
            Follow updates
          </button>
          <button className="px-3 py-1.5 text-sm bg-[var(--background)] border border-[var(--border)] rounded-lg hover:border-[var(--primary)] transition-colors">
            Share
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl p-6">
      <h3 className="text-lg font-semibold mb-2">You're not alone</h3>
      <p className="text-[var(--muted)] text-sm mb-4">
        Join {participantCount} others who are affected by this issue.
        Your participation strengthens the collective voice.
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={onJoin}
          className="px-6 py-3 bg-[var(--primary)] text-white font-medium rounded-xl hover:bg-[var(--primary-hover)] transition-colors"
        >
          Join this issue
        </button>
        <button className="px-6 py-3 border border-[var(--border)] text-[var(--foreground)] font-medium rounded-xl hover:border-[var(--primary)] transition-colors">
          Follow updates
        </button>
      </div>

      <p className="mt-4 text-xs text-[var(--muted)]">
        Anonymous by default. You control your visibility.
      </p>
    </div>
  );
}
