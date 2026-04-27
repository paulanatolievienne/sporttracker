'use client';

import { useState } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Area, BarChart,
} from 'recharts';
import {
  TrendingUp, TrendingDown, Minus, Moon,
  Dumbbell, Target, ChevronRight,
} from 'lucide-react';
import { cn, formatDuration, formatDistance } from '@/lib/utils';
import { HabitsWidget } from './HabitsWidget';
import { DeepWorkWidget } from './DeepWorkWidget';
import { CoachTipWidget } from './CoachTipWidget';
import { TrainingWidget } from './TrainingWidget';
import { GarminSyncButton } from '@/components/sync/GarminSyncButton';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

/* ── Types ─────────────────────────────────────────────────────────────────── */
type ChartPoint = {
  date: string; label: string;
  km: number; hrv: number | null; sleep: number | null; bb: number | null;
};

type ScoreDetails = {
  hrv:    { value: number | null; avg30: number | null; score: number | null };
  bb:     { value: number | null; score: number | null };
  sleep:  { hours: number | null; score: number | null };
  habits: { done: number; total: number; score: number | null };
};

type DashboardData = {
  today: string;
  sleep: { duration_total_s: number | null; duration_deep_s: number | null; duration_rem_s: number | null; sleep_score: number | null } | null;
  stats: { resting_hr: number | null; hrv_last_night: number | null; body_battery_high: number | null; body_battery_morning: number | null; steps: number | null; calories_active: number | null; vo2max: number | null } | null;
  weekStats: { total_km: number; total_duration_s: number; session_count: number };
  weeklySleepH: number;
  lastWeekKm: number;
  kmTrend: number | null;
  recentActivities: Array<{ id: string; activity_type: string; start_time: string; duration_s: number | null; distance_m: number | null; avg_hr: number | null; calories: number | null; elevation_gain_m: number | null }>;
  avg30: { sleep_h: number | null; resting_hr: number | null; hrv: number | null; body_battery: number | null };
  syncedDays: number;
  scoreForm: number | null;
  scoreTrend: number | null;
  scoreDetails: ScoreDetails;
  chartData: ChartPoint[];
  completionsByDay: Record<string, number>;
  streak: number;
  habits: Array<{ id: string; name: string; icon: string; color: string }>;
  habitCompletions: Record<string, boolean>;
  settings: { weekly_km_goal: number; weekly_sleep_goal_h: number };
  deepWorkToday: number;
  deepWorkWeek: Array<{ date: string; deep_work_min: number }>;
} | null;

/* ── KPI Card ───────────────────────────────────────────────────────────────── */
function KPICard({
  label, value, unit, trend, trendLabel, icon: Icon, accent, large,
}: {
  label: string; value: string | number | null; unit?: string;
  trend?: number | null; trendLabel?: string;
  icon?: React.ElementType; accent?: string; large?: boolean;
}) {
  const has = value !== null && value !== undefined;
  const trendUp = trend !== null && trend !== undefined && trend > 0;
  const trendDown = trend !== null && trend !== undefined && trend < 0;
  const neutral = trend === 0;

  return (
    <div className={cn(
      'bg-bg-card border border-border rounded-xl p-4 flex flex-col justify-between gap-3',
      large && 'lg:col-span-1'
    )}>
      <div className="flex items-center justify-between">
        <p className="text-xs text-text-muted font-medium uppercase tracking-wider">{label}</p>
        {Icon && <Icon className="w-4 h-4" style={{ color: accent ?? 'var(--text-muted)' }} />}
      </div>
      <div>
        <div className="flex items-end gap-1.5">
          <span className={cn('font-bold leading-none', has ? 'text-text-primary' : 'text-text-muted', large ? 'text-4xl' : 'text-2xl')}>
            {has ? value : '—'}
          </span>
          {unit && has && <span className="text-sm text-text-secondary mb-0.5">{unit}</span>}
        </div>
        {trend !== null && trend !== undefined && (
          <div className={cn(
            'flex items-center gap-1 mt-1.5 text-xs font-medium',
            trendUp ? 'text-success' : trendDown ? 'text-danger' : 'text-text-muted'
          )}>
            {trendUp ? <TrendingUp className="w-3 h-3" /> : trendDown ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
            {trendUp ? '+' : ''}{Math.round(trend)}%{trendLabel && ` ${trendLabel}`}
          </div>
        )}
        {trend === null && trendLabel && (
          <p className="text-xs text-text-muted mt-1.5">{trendLabel}</p>
        )}
      </div>
    </div>
  );
}

/* ── Score gauge ────────────────────────────────────────────────────────────── */
function ScoreDetailRow({ label, value, score, weight, color }: {
  label: string; value: string; score: number | null; weight: number; color: string;
}) {
  const pct = score !== null ? Math.min(100, score) : null;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-0.5">
        <span className="text-text-muted">{label}</span>
        <span className="text-text-secondary font-medium">{value}</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-bg-surface rounded-full h-1">
          <div className="h-1 rounded-full transition-all" style={{
            width: pct !== null ? `${pct}%` : '0%',
            backgroundColor: pct !== null ? color : 'transparent',
          }} />
        </div>
        <span className="text-xs text-text-muted w-12 text-right shrink-0">
          {score !== null ? `${Math.round(score)}% × ${weight}` : '— non dispo'}
        </span>
      </div>
    </div>
  );
}

function ScoreCard({ score, trend, details }: { score: number | null; trend: number | null; details: ScoreDetails }) {
  const [open, setOpen] = useState(false);
  const color = score === null ? '#555' : score >= 80 ? '#22c55e' : score >= 60 ? '#7c3aed' : score >= 40 ? '#f59e0b' : '#ef4444';
  const label = score === null ? '' : score >= 80 ? 'Excellent' : score >= 60 ? 'Bien' : score >= 40 ? 'Moyen' : 'Faible';

  return (
    <div
      className="bg-bg-card border border-border rounded-xl p-4 flex flex-col gap-3 cursor-pointer select-none"
      onClick={() => setOpen(o => !o)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs text-text-muted font-medium uppercase tracking-wider">Score forme</p>
        <span className="text-xs text-text-muted">{open ? '▲' : '▼'}</span>
      </div>
      <div>
        {score === null ? (
          <p className="text-sm text-text-muted">Sync Garmin pour calculer</p>
        ) : (
          <>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-bold leading-none" style={{ color }}>{score}</span>
              <span className="text-sm mb-0.5" style={{ color }}>{label}</span>
            </div>
            <div className="mt-2 bg-bg-surface rounded-full h-1.5">
              <div className="h-1.5 rounded-full transition-all" style={{ width: `${score}%`, backgroundColor: color }} />
            </div>
            {trend !== null && (
              <div className={cn('flex items-center gap-1 mt-1.5 text-xs font-medium', trend >= 0 ? 'text-success' : 'text-danger')}>
                {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {trend >= 0 ? '+' : ''}{trend}% HRV vs moy. 30j
              </div>
            )}
          </>
        )}
      </div>

      {open && (
        <div className="border-t border-border pt-3 space-y-2.5" onClick={e => e.stopPropagation()}>
          <ScoreDetailRow
            label="HRV"
            value={details.hrv.value !== null
              ? `${Math.round(details.hrv.value)} ms${details.hrv.avg30 ? ` (moy. ${Math.round(details.hrv.avg30)})` : ''}`
              : 'non disponible'}
            score={details.hrv.score}
            weight={35}
            color="#22c55e"
          />
          <ScoreDetailRow
            label="Body Battery"
            value={details.bb.value !== null ? `${Math.round(details.bb.value)}%` : 'non disponible'}
            score={details.bb.score}
            weight={25}
            color="#3b82f6"
          />
          <ScoreDetailRow
            label="Sommeil"
            value={details.sleep.hours !== null ? `${details.sleep.hours}h / 8h` : 'non disponible'}
            score={details.sleep.score}
            weight={25}
            color="#6366f1"
          />
          <ScoreDetailRow
            label="Habitudes"
            value={details.habits.total > 0 ? `${details.habits.done}/${details.habits.total}` : 'non configuré'}
            score={details.habits.score}
            weight={15}
            color="#f59e0b"
          />
        </div>
      )}
    </div>
  );
}

/* ── Tooltip chart ──────────────────────────────────────────────────────────── */
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-card border border-border rounded-xl p-3 text-xs shadow-lg space-y-1 min-w-28">
      <p className="text-text-secondary font-medium mb-1.5">{label}</p>
      {payload.map((p: any) => p.value !== null && (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-medium text-text-primary">{typeof p.value === 'number' ? p.value.toFixed(1) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Activity labels ────────────────────────────────────────────────────────── */
const ACT_LABELS: Record<string, string> = {
  running: '🏃 Course', cycling: '🚴 Vélo', swimming: '🏊 Natation',
  walking: '🚶 Marche', strength_training: '🏋️ Muscu',
  trail_running: '⛰️ Trail', hiit: '⚡ HIIT', yoga: '🧘 Yoga', unknown: '💪 Séance',
};

/* ── Main component ─────────────────────────────────────────────────────────── */
export function DashboardClient({ data }: { data: DashboardData }) {
  const [range, setRange] = useState<7 | 14 | 30>(30);

  if (!data) {
    return (
      <div className="bg-bg-card border border-border rounded-xl p-8 text-center text-text-muted text-sm">
        Aucune donnée. Lance une sync Garmin 👆
      </div>
    );
  }

  const { sleep, stats, weekStats, weeklySleepH, kmTrend, recentActivities,
    avg30, scoreForm, scoreTrend, scoreDetails, chartData, completionsByDay, streak,
    habits, habitCompletions, settings, today, syncedDays } = data;

  const sleepH   = sleep?.duration_total_s ? (sleep.duration_total_s / 3600).toFixed(1) : null;
  const sleepTrend = sleepH && avg30.sleep_h
    ? Math.round(((parseFloat(sleepH) - avg30.sleep_h) / avg30.sleep_h) * 100) : null;
  const doneToday = Object.values(habitCompletions).filter(Boolean).length;

  const visibleData = chartData.slice(-(range));
  const hasHRV = visibleData.some(d => d.hrv !== null);

  const today_label = format(new Date(), 'EEEE d MMMM yyyy', { locale: fr });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-text-secondary text-sm capitalize">{today_label}</p>
          <h1 className="text-2xl font-bold text-text-primary mt-0.5">Vue d'ensemble</h1>
        </div>
        <GarminSyncButton />
      </div>

      {/* ── Séance du jour ── */}
      <TrainingWidget />

      {/* ── Coach tip ── */}
      <CoachTipWidget />

      {/* ── KPI Row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <ScoreCard score={scoreForm} trend={scoreTrend} details={scoreDetails} />
        <KPICard
          label="Course semaine" icon={Dumbbell} accent="#7c3aed"
          value={weekStats.total_km.toFixed(1)} unit="km"
          trend={kmTrend} trendLabel="vs sem. dern."
        />
        <KPICard
          label="Sommeil" icon={Moon} accent="#6366f1"
          value={sleepH} unit="h"
          trend={sleepTrend} trendLabel="vs moy. 30j"
        />
      </div>

      {/* ── Graphique charge 30j ── */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-sm font-semibold text-text-primary">Charge d'entraînement</p>
            <p className="text-xs text-text-muted mt-0.5">km/jour{hasHRV ? ' · HRV (ms)' : ''}</p>
          </div>
          <div className="flex gap-1">
            {([7, 14, 30] as const).map(r => (
              <button key={r} onClick={() => setRange(r)}
                className={cn('px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                  range === r ? 'bg-accent text-white' : 'text-text-secondary hover:bg-bg-hover'
                )}>
                {r}j
              </button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={visibleData} margin={{ top: 4, right: hasHRV ? 40 : 8, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
            <YAxis yAxisId="km" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
            {hasHRV && (
              <YAxis yAxisId="hrv" orientation="right" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
            )}
            <Tooltip content={<ChartTooltip />} />
            <Bar yAxisId="km" dataKey="km" name="km" fill="#7c3aed" opacity={0.85} radius={[3, 3, 0, 0]} maxBarSize={24} />
            {hasHRV && (
              <Line yAxisId="hrv" dataKey="hrv" name="HRV" stroke="#22c55e" strokeWidth={1.5} dot={false} connectNulls />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── Objectifs semaine ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Objectifs km */}
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs text-text-muted uppercase tracking-wider">Objectif km course</p>
            <Target className="w-4 h-4 text-text-muted" />
          </div>
          <p className="text-2xl font-bold text-text-primary">{weekStats.total_km.toFixed(1)}</p>
          <p className="text-xs text-text-secondary mb-2">sur {settings.weekly_km_goal} km</p>
          <div className="bg-bg-surface rounded-full h-1.5">
            <div className="h-1.5 rounded-full" style={{
              width: `${Math.min(100, (weekStats.total_km / settings.weekly_km_goal) * 100)}%`,
              backgroundColor: '#7c3aed'
            }} />
          </div>
        </div>
        {/* Objectif sommeil */}
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs text-text-muted uppercase tracking-wider">Sommeil 7 nuits</p>
            <Moon className="w-4 h-4 text-text-muted" />
          </div>
          <p className="text-2xl font-bold text-text-primary">{weeklySleepH.toFixed(1)}</p>
          <p className="text-xs text-text-secondary mb-2">sur {settings.weekly_sleep_goal_h} h</p>
          <div className="bg-bg-surface rounded-full h-1.5">
            <div className="h-1.5 rounded-full" style={{
              width: `${Math.min(100, (weeklySleepH / settings.weekly_sleep_goal_h) * 100)}%`,
              backgroundColor: '#6366f1'
            }} />
          </div>
        </div>
        {/* Deep Work */}
        <DeepWorkWidget initialMin={data.deepWorkToday} initialWeek={data.deepWorkWeek} />
      </div>

      {/* ── Habitudes ── */}
      {habits.length > 0 && (
        <HabitsWidget habits={habits} completions={habitCompletions} date={today} />
      )}

      {/* ── Séances récentes ── */}
      {recentActivities.length > 0 && (
        <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <p className="text-xs text-text-muted uppercase tracking-wider">Séances récentes</p>
            <p className="text-xs text-text-secondary">{weekStats.session_count} cette semaine</p>
          </div>
          <div className="divide-y divide-border">
            {recentActivities.map(act => (
              <div key={act.id} className="flex items-center gap-3 px-4 py-3 hover:bg-bg-hover transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary">
                    {ACT_LABELS[act.activity_type] ?? `💪 ${act.activity_type}`}
                  </p>
                  <p className="text-xs text-text-muted">
                    {new Date(act.start_time).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-text-secondary shrink-0">
                  {act.distance_m && act.distance_m > 100 && (
                    <span className="font-semibold text-text-primary">{formatDistance(act.distance_m)}</span>
                  )}
                  {act.duration_s && <span>{formatDuration(act.duration_s)}</span>}
                  {act.avg_hr && <span>{act.avg_hr} bpm</span>}
                  {act.elevation_gain_m && act.elevation_gain_m > 10 && (
                    <span>↑{Math.round(act.elevation_gain_m)}m</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Sommeil détail ── */}
      {sleep && (
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: 'Profond', value: sleep.duration_deep_s, color: '#6366f1' },
            { label: 'Léger',   value: sleep.duration_total_s && sleep.duration_deep_s != null && sleep.duration_rem_s != null
                ? sleep.duration_total_s - sleep.duration_deep_s - sleep.duration_rem_s : null, color: '#3b82f6' },
            { label: 'REM',     value: sleep.duration_rem_s, color: '#8b5cf6' },
            { label: 'Score',   value: sleep.sleep_score ? `${sleep.sleep_score}/100` : null, color: '#22c55e' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-bg-card border border-border rounded-xl p-3 text-center">
              <p className="text-xs text-text-muted mb-1">{label}</p>
              <p className="text-lg font-bold" style={{ color }}>
                {value != null ? (typeof value === 'number' ? formatDuration(value) : value) : '—'}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-text-muted text-center">{syncedDays} nuits · {today}</p>
    </div>
  );
}
