'use client';

import { useState } from 'react';
import { parseISO, format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Area, AreaChart,
} from 'recharts';
import { Moon, Heart, Zap, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

type SleepRow = {
  date: string;
  duration_total_s: number | null;
  duration_deep_s: number | null;
  duration_rem_s: number | null;
  sleep_score: number | null;
};

type StatsRow = {
  date: string;
  hrv_last_night: number | null;
  resting_hr: number | null;
  body_battery_morning: number | null;
  body_battery_high: number | null;
};

type Props = {
  sleepData: SleepRow[];
  statsData: StatsRow[];
  today: string;
};

const RANGE = [
  { label: '14j', days: 14 },
  { label: '30j', days: 30 },
  { label: '60j', days: 60 },
];

const TABS = ['Sommeil', 'HRV', 'Body Battery'] as const;
type Tab = typeof TABS[number];

function avg(arr: number[]) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
}

function KPI({ label, value, unit, icon: Icon, accent, sub }: {
  label: string; value: string | number | null; unit?: string;
  icon: React.ElementType; accent: string; sub?: string;
}) {
  return (
    <div className="bg-bg-card border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-text-muted uppercase tracking-wider">{label}</p>
        <Icon className="w-4 h-4" style={{ color: accent }} />
      </div>
      <div className="flex items-end gap-1.5">
        <span className="text-2xl font-bold text-text-primary">{value ?? '—'}</span>
        {unit && value !== null && <span className="text-sm text-text-secondary mb-0.5">{unit}</span>}
      </div>
      {sub && <p className="text-xs text-text-muted mt-1">{sub}</p>}
    </div>
  );
}

function scoreColor(s: number | null) {
  if (!s) return 'text-text-muted';
  if (s >= 80) return 'text-green-500';
  if (s >= 60) return 'text-yellow-500';
  return 'text-red-400';
}

function fmtH(s: number | null) {
  if (!s) return null;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h${String(m).padStart(2, '0')}`;
}

export function SleepClient({ sleepData, statsData, today }: Props) {
  const [range, setRange] = useState(30);
  const [tab, setTab] = useState<Tab>('Sommeil');

  const cutoff = new Date(Date.now() - range * 86400_000);
  const cutoffStr = format(cutoff, 'yyyy-MM-dd');

  const sleepFiltered = sleepData.filter(r => r.date >= cutoffStr);
  const statsFiltered = statsData.filter(r => r.date >= cutoffStr);

  // Latest values (today or yesterday)
  const latestSleep = sleepData[0] ?? null;
  const latestStats = statsData[0] ?? null;

  // 30d averages for reference
  const sleep30 = sleepData.filter(r => r.date >= format(new Date(Date.now() - 30 * 86400_000), 'yyyy-MM-dd'));
  const stats30 = statsData.filter(r => r.date >= format(new Date(Date.now() - 30 * 86400_000), 'yyyy-MM-dd'));
  const avgSleep = avg(sleep30.map(r => r.duration_total_s ?? 0).filter(Boolean));
  const avgHRV   = avg(stats30.map(r => r.hrv_last_night ?? 0).filter(Boolean));
  const avgRHR   = avg(stats30.map(r => r.resting_hr ?? 0).filter(Boolean));

  const todayHRV = latestStats?.hrv_last_night ?? null;
  const hrvAlert = todayHRV && avgHRV ? todayHRV < avgHRV * 0.8 : false;
  const hrvGreat = todayHRV && avgHRV ? todayHRV > avgHRV * 1.1 : false;

  // Chart data
  const dates = Array.from(new Set([
    ...sleepFiltered.map(r => r.date),
    ...statsFiltered.map(r => r.date),
  ])).sort();

  const chartData = dates.map(d => {
    const sl = sleepFiltered.find(r => r.date === d);
    const st = statsFiltered.find(r => r.date === d);
    return {
      label: format(parseISO(d), 'dd/MM'),
      sleep_h: sl?.duration_total_s ? parseFloat((sl.duration_total_s / 3600).toFixed(1)) : null,
      deep_h:  sl?.duration_deep_s  ? parseFloat((sl.duration_deep_s  / 3600).toFixed(1)) : null,
      rem_h:   sl?.duration_rem_s   ? parseFloat((sl.duration_rem_s   / 3600).toFixed(1)) : null,
      score:   sl?.sleep_score ?? null,
      hrv:     st?.hrv_last_night ?? null,
      rhr:     st?.resting_hr ?? null,
      bb:      st?.body_battery_morning ?? st?.body_battery_high ?? null,
    };
  });

  const bb = latestStats?.body_battery_morning ?? latestStats?.body_battery_high;

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Sommeil & Récupération</h1>
        <p className="text-sm text-text-secondary mt-1">Analyse de la qualité du sommeil et de la récupération</p>
      </div>

      {/* HRV alert banner */}
      {hrvAlert && (
        <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl px-4 py-3">
          <AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0" />
          <div>
            <p className="text-sm font-medium text-yellow-400">Récupération incomplète</p>
            <p className="text-xs text-text-muted">
              HRV ce matin : {Math.round(todayHRV!)} ms — {Math.round(((todayHRV! / avgHRV!) - 1) * 100)}% sous ta moyenne 30j ({Math.round(avgHRV!)} ms). Envisage une séance légère aujourd'hui.
            </p>
          </div>
        </div>
      )}
      {hrvGreat && (
        <div className="flex items-center gap-3 bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3">
          <TrendingUp className="w-5 h-5 text-green-500 shrink-0" />
          <div>
            <p className="text-sm font-medium text-green-400">Excellente récupération</p>
            <p className="text-xs text-text-muted">
              HRV ce matin : {Math.round(todayHRV!)} ms — +{Math.round(((todayHRV! / avgHRV!) - 1) * 100)}% au-dessus de ta moyenne 30j. Séance intensive possible.
            </p>
          </div>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPI
          label="Durée cette nuit"
          icon={Moon}
          accent="#7c3aed"
          value={fmtH(latestSleep?.duration_total_s ?? null)}
          sub={avgSleep ? `Moy. 30j : ${fmtH(avgSleep)}` : undefined}
        />
        <KPI
          label="Score sommeil"
          icon={Moon}
          accent="#a78bfa"
          value={latestSleep?.sleep_score ?? null}
          unit="/100"
          sub={latestSleep?.sleep_score ? (
            latestSleep.sleep_score >= 80 ? 'Excellent' :
            latestSleep.sleep_score >= 60 ? 'Bon' : 'Insuffisant'
          ) : undefined}
        />
        <KPI
          label="HRV"
          icon={Heart}
          accent="#f43f5e"
          value={todayHRV ? Math.round(todayHRV) : null}
          unit="ms"
          sub={avgHRV ? `Moy. 30j : ${Math.round(avgHRV)} ms` : undefined}
        />
        <KPI
          label="Body Battery"
          icon={Zap}
          accent="#f59e0b"
          value={bb ? Math.round(bb) : null}
          unit="%"
          sub={bb ? (bb >= 75 ? 'Plein' : bb >= 50 ? 'Chargé' : bb >= 25 ? 'Fatigué' : 'Épuisé') : undefined}
        />
      </div>

      {/* Sleep phases mini-card (if data available) */}
      {latestSleep?.duration_deep_s && latestSleep.duration_total_s && (
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-3">Phases de sommeil — cette nuit</p>
          <div className="flex gap-1 h-3 rounded-full overflow-hidden mb-3">
            {(() => {
              const total = latestSleep.duration_total_s!;
              const deep  = latestSleep.duration_deep_s ?? 0;
              const rem   = latestSleep.duration_rem_s  ?? 0;
              const light = Math.max(0, total - deep - rem);
              return (
                <>
                  <div style={{ width: `${(light / total) * 100}%`, backgroundColor: '#4f46e5' }} title="Léger" />
                  <div style={{ width: `${(deep  / total) * 100}%`, backgroundColor: '#7c3aed' }} title="Profond" />
                  <div style={{ width: `${(rem   / total) * 100}%`, backgroundColor: '#a78bfa' }} title="REM" />
                </>
              );
            })()}
          </div>
          <div className="flex gap-4 text-xs text-text-muted">
            {[
              { label: 'Léger',   key: 'light', color: '#4f46e5' },
              { label: 'Profond', key: 'deep',  color: '#7c3aed' },
              { label: 'REM',     key: 'rem',   color: '#a78bfa' },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                <span>{label}</span>
              </div>
            ))}
            <span className="ml-auto text-text-secondary">
              {fmtH(latestSleep.duration_deep_s)} profond · {fmtH(latestSleep.duration_rem_s)} REM
            </span>
          </div>
        </div>
      )}

      {/* Trend charts */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div className="flex gap-1">
            {TABS.map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                  tab === t
                    ? 'bg-violet-600 text-white'
                    : 'text-text-muted hover:text-text-secondary'
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {RANGE.map(r => (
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

        {tab === 'Sommeil' && (
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={chartData} margin={{ top: 0, right: 30, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval={Math.floor(chartData.length / 8)} />
              <YAxis yAxisId="h" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit="h" domain={[0, 12]} />
              <YAxis yAxisId="s" orientation="right" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} domain={[0, 100]} unit="" />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                formatter={(v: number, name: string) => [
                  name === 'score' ? `${v}/100` : `${v}h`,
                  name === 'score' ? 'Score' : 'Sommeil',
                ]}
              />
              <Bar yAxisId="h" dataKey="sleep_h" fill="#7c3aed" radius={[3, 3, 0, 0]} barSize={range <= 14 ? 20 : 8} />
              <Line yAxisId="s" type="monotone" dataKey="score" stroke="#a78bfa" strokeWidth={2} dot={false} connectNulls />
            </ComposedChart>
          </ResponsiveContainer>
        )}

        {tab === 'HRV' && (
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval={Math.floor(chartData.length / 8)} />
              <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit=" ms" />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                formatter={(v: number, name: string) => [
                  `${Math.round(v)} ms`,
                  name === 'hrv' ? 'HRV' : 'FC repos',
                ]}
              />
              {avgHRV && (
                <Line type="monotone" dataKey={() => Math.round(avgHRV)} stroke="#6b7280" strokeWidth={1} strokeDasharray="4 4" dot={false} name="avg" />
              )}
              <Area type="monotone" dataKey="hrv" stroke="#f43f5e" fill="#f43f5e20" strokeWidth={2} dot={false} connectNulls />
            </ComposedChart>
          </ResponsiveContainer>
        )}

        {tab === 'Body Battery' && (
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval={Math.floor(chartData.length / 8)} />
              <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                formatter={(v: number) => [`${Math.round(v)}%`, 'Body Battery']}
              />
              <Area type="monotone" dataKey="bb" stroke="#f59e0b" fill="#f59e0b20" strokeWidth={2} dot={false} connectNulls />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Averages summary */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-3">Moyennes — {range} derniers jours</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Sommeil', value: fmtH(avg(sleepFiltered.map(r => r.duration_total_s ?? 0).filter(Boolean))), unit: '' },
            { label: 'Score sommeil', value: Math.round(avg(sleepFiltered.map(r => r.sleep_score ?? 0).filter(Boolean)) ?? 0) || null, unit: '/100' },
            { label: 'HRV', value: Math.round(avg(statsFiltered.map(r => r.hrv_last_night ?? 0).filter(Boolean)) ?? 0) || null, unit: 'ms' },
            { label: 'FC repos', value: Math.round(avg(statsFiltered.map(r => r.resting_hr ?? 0).filter(Boolean)) ?? 0) || null, unit: 'bpm' },
          ].map(k => (
            <div key={k.label}>
              <p className="text-xs text-text-muted">{k.label}</p>
              <p className="text-lg font-bold text-text-primary mt-0.5">
                {k.value ?? '—'} {k.value && <span className="text-xs font-normal text-text-secondary">{k.unit}</span>}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
