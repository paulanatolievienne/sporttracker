'use client';

import { useState, useMemo } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Trash2 } from 'lucide-react';
import { format, subDays, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { cn } from '@/lib/utils';

type WeightLog = {
  id: string;
  date: string;
  weight_kg: number;
};

type Props = {
  logs: Array<WeightLog>;
  initialWeight: number | null;
};

type ChartPoint = {
  date: string;
  label: string;
  weight_kg: number | null;
};

const RANGES = [
  { label: '30j', days: 30 },
  { label: '90j', days: 90 },
] as const;

function variationColor(diff: number | null): string {
  if (diff === null) return 'text-text-muted';
  if (diff < 0) return 'text-green-400';
  if (diff > 0) return 'text-red-400';
  return 'text-text-secondary';
}

function formatVariation(diff: number | null): string {
  if (diff === null) return '—';
  if (diff === 0) return '0.0 kg';
  return `${diff > 0 ? '+' : ''}${diff.toFixed(1)} kg`;
}

function findWeightDaysAgo(
  logs: WeightLog[],
  days: number
): number | null {
  const cutoff = format(subDays(new Date(), days), 'yyyy-MM-dd');
  let closest: WeightLog | null = null;
  for (const log of logs) {
    if (log.date <= cutoff) {
      if (!closest || log.date > closest.date) {
        closest = log;
      }
    }
  }
  return closest ? closest.weight_kg : null;
}

export function WeightClient({ logs: initialLogs, initialWeight }: Props) {
  const [logs, setLogs] = useState<WeightLog[]>(initialLogs);
  const [range, setRange] = useState<30 | 90>(30);
  const [weightInput, setWeightInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const currentWeight: number | null =
    logs.length > 0 ? logs[logs.length - 1].weight_kg : initialWeight;

  const weight7jAgo = findWeightDaysAgo(logs, 7);
  const weight30jAgo = findWeightDaysAgo(logs, 30);

  const diff7j: number | null =
    currentWeight !== null && weight7jAgo !== null
      ? parseFloat((currentWeight - weight7jAgo).toFixed(1))
      : null;

  const diff30j: number | null =
    currentWeight !== null && weight30jAgo !== null
      ? parseFloat((currentWeight - weight30jAgo).toFixed(1))
      : null;

  const chartData: ChartPoint[] = useMemo(() => {
    const logMap = new Map<string, number>();
    for (const log of logs) {
      logMap.set(log.date, log.weight_kg);
    }
    return Array.from({ length: range }, (_, i) => {
      const d = format(subDays(new Date(), range - 1 - i), 'yyyy-MM-dd');
      return {
        date: d,
        label: format(parseISO(d), 'dd/MM'),
        weight_kg: logMap.get(d) ?? null,
      };
    });
  }, [logs, range]);

  const recentLogs = useMemo(
    () => [...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
    [logs]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseFloat(weightInput.replace(',', '.'));
    if (isNaN(parsed) || parsed <= 0) return;

    setSubmitting(true);
    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const res = await fetch('/api/weight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, weight_kg: parsed }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);

      const newLog: WeightLog = json.log;
      setLogs(prev => {
        const filtered = prev.filter(l => l.date !== newLog.date);
        return [...filtered, newLog].sort((a, b) => a.date.localeCompare(b.date));
      });
      setWeightInput('');
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/weight?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setLogs(prev => prev.filter(l => l.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="space-y-4">
      {/* Entry card */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-3">
          Enregistrer mon poids aujourd'hui
        </p>
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="number"
            step="0.1"
            min="20"
            max="300"
            placeholder="70.5"
            value={weightInput}
            onChange={e => setWeightInput(e.target.value)}
            className={cn(
              'flex-1 rounded-lg border border-border bg-bg-surface px-3 py-2',
              'text-text-primary placeholder:text-text-muted text-sm',
              'focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500'
            )}
          />
          <span className="flex items-center text-sm text-text-secondary px-1 select-none">kg</span>
          <button
            type="submit"
            disabled={submitting || !weightInput}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              'bg-violet-600 text-white hover:bg-violet-700',
              'disabled:opacity-50 disabled:cursor-not-allowed'
            )}
          >
            {submitting ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </form>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Poids actuel</p>
          <p className="text-2xl font-bold text-text-primary">
            {currentWeight !== null ? currentWeight.toFixed(1) : '—'}
          </p>
          {currentWeight !== null && (
            <p className="text-xs text-text-secondary mt-0.5">kg</p>
          )}
        </div>

        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Variation 7j</p>
          <p className={cn('text-2xl font-bold', variationColor(diff7j))}>
            {formatVariation(diff7j)}
          </p>
          {weight7jAgo !== null && (
            <p className="text-xs text-text-muted mt-0.5">
              réf. {weight7jAgo.toFixed(1)} kg
            </p>
          )}
        </div>

        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Variation 30j</p>
          <p className={cn('text-2xl font-bold', variationColor(diff30j))}>
            {formatVariation(diff30j)}
          </p>
          {weight30jAgo !== null && (
            <p className="text-xs text-text-muted mt-0.5">
              réf. {weight30jAgo.toFixed(1)} kg
            </p>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs text-text-muted uppercase tracking-wider">Évolution du poids</p>
          <div className="flex gap-1">
            {RANGES.map(r => (
              <button
                key={r.days}
                onClick={() => setRange(r.days)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                  range === r.days
                    ? 'bg-bg-surface border border-border text-text-primary'
                    : 'text-text-muted hover:text-text-secondary'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {logs.length === 0 ? (
          <div className="flex items-center justify-center h-[220px]">
            <p className="text-sm text-text-muted">Aucune donnée — commence par enregistrer ton poids ci-dessus</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart
              data={chartData}
              margin={{ top: 4, right: 16, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                axisLine={false}
                tickLine={false}
                interval={Math.max(0, Math.floor(chartData.length / 8))}
              />
              <YAxis
                tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                unit=" kg"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  fontSize: 12,
                }}
                formatter={(value: number) => [`${value.toFixed(1)} kg`, 'Poids']}
                labelFormatter={(label: string) => label}
              />
              <Line
                type="monotone"
                dataKey="weight_kg"
                stroke="#7c3aed"
                strokeWidth={2}
                dot={false}
                connectNulls
                activeDot={{ r: 4, fill: '#7c3aed' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Recent entries */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-3">
          Entrées récentes
        </p>

        {logs.length === 0 ? (
          <p className="text-sm text-text-muted py-4 text-center">
            Aucune donnée — commence par enregistrer ton poids ci-dessus
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {recentLogs.map(log => (
              <li
                key={log.id}
                className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm text-text-secondary">
                    {format(parseISO(log.date), 'dd MMM yyyy', { locale: fr })}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-text-primary">
                    {log.weight_kg.toFixed(1)} kg
                  </span>
                  <button
                    onClick={() => handleDelete(log.id)}
                    className={cn(
                      'p-1.5 rounded-lg transition-colors',
                      'text-text-muted hover:text-red-400 hover:bg-bg-hover'
                    )}
                    aria-label="Supprimer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
