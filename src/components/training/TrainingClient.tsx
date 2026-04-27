'use client';

import { useState, useMemo } from 'react';
import { parseISO, format, startOfWeek, subWeeks } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, ComposedChart, Line,
} from 'recharts';
import { TrendingUp, ChevronDown, ChevronUp } from 'lucide-react';
import { cn, formatDuration } from '@/lib/utils';

type Activity = {
  id: string;
  activity_type: string;
  start_time: string;
  duration_s: number | null;
  distance_m: number | null;
  avg_hr: number | null;
  calories: number | null;
  elevation_gain_m: number | null;
};

const TYPE_CONFIG: Record<string, { label: string; emoji: string; color: string }> = {
  running:           { label: 'Course',     emoji: '🏃', color: '#7c3aed' },
  cycling:           { label: 'Vélo',       emoji: '🚴', color: '#2563eb' },
  strength_training: { label: 'Muscu',      emoji: '💪', color: '#dc2626' },
  swimming:          { label: 'Natation',   emoji: '🏊', color: '#0891b2' },
  hiking:            { label: 'Randonnée',  emoji: '🥾', color: '#65a30d' },
  yoga:              { label: 'Yoga',       emoji: '🧘', color: '#db2777' },
  walking:           { label: 'Marche',     emoji: '🚶', color: '#d97706' },
  elliptical:        { label: 'Elliptique', emoji: '🔄', color: '#059669' },
};
const TYPE_DEFAULT = { label: 'Autre', emoji: '🎯', color: '#6b7280' };
const getType = (t: string) => TYPE_CONFIG[t?.toLowerCase()] ?? TYPE_DEFAULT;

const PERIODS = [
  { label: '7j',  days: 7 },
  { label: '30j', days: 30 },
  { label: '90j', days: 90 },
  { label: 'Tout', days: 9999 },
];

function fmt(m: number | null) {
  if (!m) return null;
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`;
}

function pace(dur: number, dist: number) {
  const spk = dur / (dist / 1000);
  return `${Math.floor(spk / 60)}:${String(Math.round(spk % 60)).padStart(2, '0')}/km`;
}

function ActivityCard({ a, expanded, onToggle }: {
  a: Activity; expanded: boolean; onToggle: () => void;
}) {
  const tc = getType(a.activity_type);
  const date = format(parseISO(a.start_time), 'EEE d MMM', { locale: fr });
  const time = format(parseISO(a.start_time), 'HH:mm');
  const isRun = a.activity_type?.toLowerCase().includes('running');
  const hasDist = a.distance_m && a.distance_m > 100;

  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 py-3 hover:bg-bg-hover/50 transition-colors text-left px-1 rounded-lg"
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
          style={{ backgroundColor: `${tc.color}20` }}
        >
          {tc.emoji}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text-primary capitalize">{tc.label}</p>
          <p className="text-xs text-text-muted">{date} · {time}</p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          {hasDist && (
            <div className="text-right">
              <p className="text-sm font-semibold text-text-primary">{fmt(a.distance_m)}</p>
              {isRun && a.duration_s && hasDist &&
                <p className="text-xs text-text-muted">{pace(a.duration_s, a.distance_m!)}</p>}
            </div>
          )}
          {a.duration_s && (
            <div className="text-right">
              <p className="text-sm font-medium text-text-secondary">{formatDuration(a.duration_s)}</p>
            </div>
          )}
          {expanded ? <ChevronUp className="w-4 h-4 text-text-muted" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
        </div>
      </button>

      {expanded && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 px-1 pb-3">
          {a.avg_hr && (
            <div className="bg-bg-surface rounded-lg p-2.5">
              <p className="text-[10px] text-text-muted uppercase tracking-wider">FC moy.</p>
              <p className="text-sm font-semibold text-text-primary mt-0.5">{a.avg_hr} <span className="text-xs font-normal">bpm</span></p>
            </div>
          )}
          {a.calories && (
            <div className="bg-bg-surface rounded-lg p-2.5">
              <p className="text-[10px] text-text-muted uppercase tracking-wider">Calories</p>
              <p className="text-sm font-semibold text-text-primary mt-0.5">{a.calories} <span className="text-xs font-normal">kcal</span></p>
            </div>
          )}
          {a.elevation_gain_m && a.elevation_gain_m > 0 && (
            <div className="bg-bg-surface rounded-lg p-2.5">
              <p className="text-[10px] text-text-muted uppercase tracking-wider">Dénivelé</p>
              <p className="text-sm font-semibold text-text-primary mt-0.5">{Math.round(a.elevation_gain_m)} <span className="text-xs font-normal">m</span></p>
            </div>
          )}
          {hasDist && a.duration_s && (
            <div className="bg-bg-surface rounded-lg p-2.5">
              <p className="text-[10px] text-text-muted uppercase tracking-wider">Vitesse moy.</p>
              <p className="text-sm font-semibold text-text-primary mt-0.5">
                {((a.distance_m! / 1000) / (a.duration_s / 3600)).toFixed(1)} <span className="text-xs font-normal">km/h</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TrainingClient({ activities: allActivities }: { activities: Activity[] }) {
  const [period, setPeriod] = useState(30);
  const [typeFilter, setTypeFilter] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  const now = new Date();
  const cutoff = period === 9999
    ? new Date(0)
    : new Date(now.getTime() - period * 86400_000);

  const filtered = useMemo(() =>
    allActivities.filter(a => {
      const d = parseISO(a.start_time);
      if (d < cutoff) return false;
      if (typeFilter !== 'all' && a.activity_type?.toLowerCase() !== typeFilter) return false;
      return true;
    }),
    [allActivities, period, typeFilter, cutoff]
  );

  const types = useMemo(() => {
    const seen = new Set<string>();
    allActivities.forEach(a => seen.add(a.activity_type?.toLowerCase() ?? 'other'));
    return Array.from(seen);
  }, [allActivities]);

  const totalKm = filtered.reduce((s, a) => s + (a.distance_m ?? 0) / 1000, 0);
  const totalH  = filtered.reduce((s, a) => s + (a.duration_s ?? 0) / 3600, 0);
  const totalCal = filtered.reduce((s, a) => s + (a.calories ?? 0), 0);

  // Weekly chart: last 12 weeks
  const weeklyData = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const weekStart = format(startOfWeek(subWeeks(now, 11 - i), { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const weekEnd   = format(startOfWeek(subWeeks(now, 10 - i), { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const km = allActivities
        .filter(a => {
          const d = a.start_time.slice(0, 10);
          return d >= weekStart && d < weekEnd;
        })
        .reduce((s, a) => s + (a.distance_m ?? 0) / 1000, 0);
      return {
        label: format(parseISO(weekStart), 'dd/MM'),
        km: parseFloat(km.toFixed(1)),
      };
    });
  }, [allActivities]);

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Entraînements</h1>
        <p className="text-sm text-text-secondary mt-1">Historique et analyse de tes séances</p>
      </div>

      {/* Period selector */}
      <div className="flex gap-1.5">
        {PERIODS.map(p => (
          <button
            key={p.days}
            onClick={() => setPeriod(p.days)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              period === p.days
                ? 'bg-violet-600 text-white'
                : 'bg-bg-card border border-border text-text-secondary hover:border-violet-500'
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Distance', value: totalKm.toFixed(1), unit: 'km' },
          { label: 'Durée totale', value: `${Math.floor(totalH)}h${String(Math.round((totalH % 1) * 60)).padStart(2, '0')}`, unit: '' },
          { label: 'Séances', value: filtered.length, unit: '' },
        ].map(k => (
          <div key={k.label} className="bg-bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-text-muted uppercase tracking-wider">{k.label}</p>
            <p className="text-2xl font-bold text-text-primary mt-1">
              {k.value} <span className="text-sm font-normal text-text-secondary">{k.unit}</span>
            </p>
            {totalCal > 0 && k.label === 'Séances' && (
              <p className="text-xs text-text-muted mt-0.5">{Math.round(totalCal).toLocaleString('fr-FR')} kcal brûlées</p>
            )}
          </div>
        ))}
      </div>

      {/* Weekly volume chart */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-violet-400" />
          <p className="text-xs text-text-muted uppercase tracking-wider">Volume hebdo — 12 semaines</p>
        </div>
        <ResponsiveContainer width="100%" height={140}>
          <BarChart data={weeklyData} barSize={16} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit=" km" />
            <Tooltip
              contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
              formatter={(v: number) => [`${v} km`, 'Distance']}
            />
            <Bar dataKey="km" fill="#7c3aed" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Type filter + activity list */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <button
            onClick={() => setTypeFilter('all')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
              typeFilter === 'all'
                ? 'bg-bg-surface text-text-primary border border-border'
                : 'text-text-muted hover:text-text-secondary'
            )}
          >
            Tous ({allActivities.filter(a => {
              const d = parseISO(a.start_time);
              return d >= cutoff;
            }).length})
          </button>
          {types.map(t => {
            const tc = getType(t);
            const count = allActivities.filter(a => {
              const d = parseISO(a.start_time);
              return d >= cutoff && a.activity_type?.toLowerCase() === t;
            }).length;
            return (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors flex items-center gap-1',
                  typeFilter === t
                    ? 'bg-bg-surface text-text-primary border border-border'
                    : 'text-text-muted hover:text-text-secondary'
                )}
              >
                {tc.emoji} {tc.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-border">
          {filtered.length === 0 && (
            <p className="text-sm text-text-muted text-center py-8">Aucune séance sur cette période</p>
          )}
          {filtered.map(a => (
            <ActivityCard
              key={a.id}
              a={a}
              expanded={expanded === a.id}
              onToggle={() => setExpanded(expanded === a.id ? null : a.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
