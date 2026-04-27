'use client';

import { useState, useEffect, useRef } from 'react';
import { Brain, Plus, Minus, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type WeekDay = { date: string; deep_work_min: number };

function fmt(min: number) {
  if (min === 0) return '0 min';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

const PRESETS = [
  { label: '+25', value: 25, title: 'Pomodoro' },
  { label: '+45', value: 45 },
  { label: '+60', value: 60 },
];

export function DeepWorkWidget({ initialMin = 0, initialWeek = [] }: {
  initialMin?: number;
  initialWeek?: WeekDay[];
}) {
  const [minutes, setMinutes] = useState(initialMin);
  const [week, setWeek] = useState<WeekDay[]>(initialWeek);
  const [editing, setEditing] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) inputRef.current?.focus(); }, [editing]);

  const save = async (val: number) => {
    const clamped = Math.max(0, Math.min(val, 960)); // max 16h
    setMinutes(clamped);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);

    await fetch('/api/daily-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deep_work_min: clamped }),
    });

    // Update week data
    const today = new Date().toISOString().slice(0, 10);
    setWeek(prev => {
      const existing = prev.find(d => d.date === today);
      if (existing) return prev.map(d => d.date === today ? { ...d, deep_work_min: clamped } : d);
      return [...prev, { date: today, deep_work_min: clamped }];
    });
  };

  const add = (delta: number) => save(minutes + delta);

  const commitInput = () => {
    const parsed = parseInt(inputVal, 10);
    if (!isNaN(parsed)) save(parsed);
    setEditing(false);
    setInputVal('');
  };

  const weekTotal = week.reduce((s, d) => s + (d.deep_work_min ?? 0), 0);
  const maxMin = Math.max(...week.map(d => d.deep_work_min ?? 0), 60);

  // Last 7 days for mini-chart
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const isToday = i === 6;
    const found = week.find(w => w.date === key);
    const val = isToday ? minutes : (found?.deep_work_min ?? 0);
    return { key, val, isToday, label: d.toLocaleDateString('fr-FR', { weekday: 'short' }).slice(0, 2) };
  });

  return (
    <div className="bg-bg-card border border-border rounded-xl p-4 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-500/15 flex items-center justify-center">
            <Brain className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-primary">Deep Work</p>
            <p className="text-xs text-text-muted">{fmt(weekTotal)} cette semaine</p>
          </div>
        </div>
        {saved && (
          <div className="flex items-center gap-1 text-xs text-green-400">
            <Check className="w-3 h-3" /> Enregistré
          </div>
        )}
      </div>

      {/* Time display + controls */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => add(-25)}
          disabled={minutes === 0}
          className="w-8 h-8 rounded-lg border border-border flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-bg-hover disabled:opacity-30 transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        {editing ? (
          <input
            ref={inputRef}
            type="number"
            value={inputVal}
            onChange={e => setInputVal(e.target.value)}
            onBlur={commitInput}
            onKeyDown={e => e.key === 'Enter' && commitInput()}
            placeholder={String(minutes)}
            className="flex-1 text-center text-2xl font-bold bg-transparent text-text-primary focus:outline-none border-b border-violet-500"
          />
        ) : (
          <button
            onClick={() => { setEditing(true); setInputVal(String(minutes)); }}
            className="flex-1 text-center text-2xl font-bold text-text-primary hover:text-violet-400 transition-colors"
            title="Cliquer pour saisir manuellement"
          >
            {fmt(minutes)}
          </button>
        )}

        <button
          onClick={() => add(25)}
          className="w-8 h-8 rounded-lg border border-border flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Preset buttons */}
      <div className="flex gap-2">
        {PRESETS.map(p => (
          <button
            key={p.value}
            onClick={() => add(p.value)}
            title={p.title}
            className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-bg-surface border border-border text-text-secondary hover:border-blue-400/50 hover:text-blue-400 hover:bg-blue-500/5 transition-all"
          >
            {p.label}<span className="text-[10px] ml-0.5 opacity-60">min</span>
          </button>
        ))}
        {minutes > 0 && (
          <button
            onClick={() => save(0)}
            className="px-2 py-1.5 rounded-lg text-xs text-text-muted hover:text-red-400 hover:bg-red-500/5 border border-border transition-all"
            title="Remettre à zéro"
          >
            ✕
          </button>
        )}
      </div>

      {/* Mini bar chart — 7 days */}
      <div className="flex items-end gap-1 h-10">
        {days.map(({ key, val, isToday, label }) => (
          <div key={key} className="flex-1 flex flex-col items-center gap-0.5">
            <div className="w-full flex items-end justify-center" style={{ height: 28 }}>
              <div
                className={cn(
                  'w-full rounded-sm transition-all',
                  isToday ? 'bg-blue-400' : 'bg-blue-400/30'
                )}
                style={{ height: `${Math.max(2, (val / maxMin) * 28)}px` }}
              />
            </div>
            <span className={cn('text-[9px]', isToday ? 'text-blue-400 font-semibold' : 'text-text-muted')}>
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
