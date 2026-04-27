'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type Habit = {
  id: string;
  name: string;
  icon: string;
  color: string;
};

export function HabitsWidget({
  habits,
  completions,
  date,
}: {
  habits: Habit[];
  completions: Record<string, boolean>;
  date: string;
}) {
  const [state, setState] = useState<Record<string, boolean>>(completions);

  const toggle = async (id: string) => {
    const next = !state[id];
    setState(prev => ({ ...prev, [id]: next }));

    const res = await fetch('/api/habits/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ habit_id: id, date, completed: next }),
    });

    if (!res.ok) {
      setState(prev => ({ ...prev, [id]: !next }));
    }
  };

  const doneCount = Object.values(state).filter(Boolean).length;

  return (
    <div className="bg-bg-card border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-text-muted uppercase tracking-wider">Habitudes du jour</p>
        <span className="text-xs font-medium text-text-secondary">
          {doneCount}/{habits.length}
        </span>
      </div>

      <div className="w-full bg-bg-surface rounded-full h-1 mb-3">
        <div
          className="h-1 rounded-full transition-all duration-500"
          style={{
            width: habits.length ? `${(doneCount / habits.length) * 100}%` : '0%',
            backgroundColor: '#7c3aed',
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-0.5">
        {habits.map(h => (
          <button
            key={h.id}
            onClick={() => toggle(h.id)}
            className="flex items-center gap-3 w-full px-2 py-1.5 rounded-lg transition-colors text-left hover:bg-bg-hover"
          >
            <div
              className="w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all"
              style={{
                borderColor: state[h.id] ? h.color : undefined,
                backgroundColor: state[h.id] ? h.color : undefined,
              }}
            >
              {state[h.id] && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
            </div>
            <span className={cn(
              'text-sm transition-colors',
              state[h.id] ? 'text-text-muted line-through' : 'text-text-primary'
            )}>
              {h.icon} {h.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
