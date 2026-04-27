'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

export function CoachTipWidget() {
  const [tip, setTip] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/coach-tip')
      .then(r => r.json())
      .then(d => setTip(d.tip ?? null))
      .catch(() => setTip(null))
      .finally(() => setLoading(false));
  }, []);

  if (!loading && !tip) return null;

  return (
    <div className="rounded-xl border border-accent/30 bg-accent/5 p-4 flex gap-3 items-start">
      <div className="shrink-0 mt-0.5">
        <Sparkles className="w-4 h-4 text-accent" />
      </div>
      <div className="flex-1">
        <p className="text-xs text-accent font-semibold uppercase tracking-wider mb-1.5">Coach · Recommandation du jour</p>
        {loading ? (
          <div className="space-y-2">
            <div className="h-3 bg-accent/10 rounded animate-pulse w-full" />
            <div className="h-3 bg-accent/10 rounded animate-pulse w-4/5" />
          </div>
        ) : (
          <p className="text-sm text-text-primary leading-relaxed">{tip}</p>
        )}
      </div>
    </div>
  );
}
