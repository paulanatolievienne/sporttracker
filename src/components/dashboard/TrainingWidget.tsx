'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type Plan = {
  session_type: 'run_ef' | 'run_interval' | 'upper_body' | 'rest';
  title: string;
  duration_min: number | null;
  intensity: string | null;
  details: string | null;
  reason: string | null;
};

const SESSION_CONFIG = {
  run_ef: {
    emoji: '🏃',
    label: 'Course EF',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10 border-emerald-500/20',
    bar: '#22c55e',
  },
  run_interval: {
    emoji: '⚡',
    label: 'Course Fractionné',
    color: 'text-blue-400',
    bg: 'bg-blue-500/10 border-blue-500/20',
    bar: '#3b82f6',
  },
  upper_body: {
    emoji: '💪',
    label: 'Muscu haut',
    color: 'text-violet-400',
    bg: 'bg-violet-500/10 border-violet-500/20',
    bar: '#7c3aed',
  },
  rest: {
    emoji: '😴',
    label: 'Repos',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10 border-amber-500/20',
    bar: '#f59e0b',
  },
};

export function TrainingWidget() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/training-today')
      .then(r => r.json())
      .then(d => { if (d.ok) setPlan(d); })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  if (!loading && !plan) return null;

  const cfg = plan ? SESSION_CONFIG[plan.session_type] : null;

  return (
    <div className={cn(
      'rounded-xl border p-4',
      cfg ? cfg.bg : 'bg-bg-card border-border'
    )}>
      {loading ? (
        <div className="flex items-center gap-3">
          <Loader2 className="w-4 h-4 animate-spin text-text-muted" />
          <div className="space-y-2 flex-1">
            <div className="h-3 bg-bg-surface rounded animate-pulse w-1/3" />
            <div className="h-3 bg-bg-surface rounded animate-pulse w-2/3" />
          </div>
        </div>
      ) : plan && cfg ? (
        <div className="space-y-2">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xl">{cfg.emoji}</span>
              <div>
                <p className={cn('text-xs font-semibold uppercase tracking-wider', cfg.color)}>
                  Séance du jour
                </p>
                <p className="text-base font-bold text-text-primary leading-tight">{plan.title}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              {plan.duration_min && (
                <p className="text-xl font-bold text-text-primary">{plan.duration_min}<span className="text-xs text-text-muted ml-0.5">min</span></p>
              )}
              {plan.intensity && (
                <p className={cn('text-xs', cfg.color)}>{plan.intensity}</p>
              )}
            </div>
          </div>

          {/* Details */}
          {plan.details && (
            <p className="text-sm text-text-secondary leading-snug">{plan.details}</p>
          )}

          {/* Reason */}
          {plan.reason && (
            <p className="text-xs text-text-muted border-t border-white/5 pt-2">{plan.reason}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
