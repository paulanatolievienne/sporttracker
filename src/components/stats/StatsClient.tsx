'use client';

import { useState, useMemo } from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Cell,
} from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

type DayPoint = {
  date: string;
  sleep_h: number | null;
  sleep_score: number | null;
  hrv: number | null;
  rhr: number | null;
  bb: number | null;
  steps: number | null;
  km: number;
  habits: number;
  total_habits: number;
};

const VARS: { key: keyof DayPoint; label: string; unit: string; color: string }[] = [
  { key: 'sleep_h',     label: 'Sommeil (h)',   unit: 'h',    color: '#7c3aed' },
  { key: 'sleep_score', label: 'Score sommeil', unit: '/100', color: '#a78bfa' },
  { key: 'hrv',         label: 'HRV',           unit: 'ms',   color: '#f43f5e' },
  { key: 'rhr',         label: 'FC repos',      unit: 'bpm',  color: '#ef4444' },
  { key: 'bb',          label: 'Body Battery',  unit: '%',    color: '#f59e0b' },
  { key: 'km',          label: 'Distance',      unit: 'km',   color: '#22c55e' },
  { key: 'steps',       label: 'Pas',           unit: '',     color: '#0891b2' },
  { key: 'habits',      label: 'Habitudes',     unit: '',     color: '#db2777' },
];

const MIN_PAIRS = 3;

function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < MIN_PAIRS) return null;
  const mx = xs.reduce((a, b) => a + b) / n;
  const my = ys.reduce((a, b) => a + b) / n;
  const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
  const dx = Math.sqrt(xs.reduce((s, x) => s + (x - mx) ** 2, 0));
  const dy = Math.sqrt(ys.reduce((s, y) => s + (y - my) ** 2, 0));
  if (dx === 0 || dy === 0) return null;
  return num / (dx * dy);
}

function corrColor(r: number | null, nPairs: number): string {
  if (r === null || nPairs < MIN_PAIRS) return 'transparent';
  const abs = Math.abs(r);
  if (abs < 0.15) return 'var(--bg-hover)';
  // Weak data (3–9 pairs): lighter shade
  const weak = nPairs < 10;
  if (r > 0) return abs >= 0.5 ? (weak ? '#4ade80' : '#22c55e') : (weak ? '#bbf7d0' : '#86efac');
  return abs >= 0.5 ? (weak ? '#f87171' : '#ef4444') : (weak ? '#fecaca' : '#fca5a5');
}

function corrTextColor(r: number | null, nPairs: number): string {
  if (r === null || nPairs < MIN_PAIRS) return 'var(--text-muted)';
  const abs = Math.abs(r);
  if (abs < 0.15) return 'var(--text-muted)';
  const weak = nPairs < 10;
  if (r > 0) return abs >= 0.5 ? '#fff' : (weak ? '#166534' : '#fff');
  return abs >= 0.5 ? '#fff' : (weak ? '#991b1b' : '#fff');
}

export function StatsClient({ data }: { data: DayPoint[] }) {
  const [xVar, setXVar] = useState<keyof DayPoint>('sleep_h');
  const [yVar, setYVar] = useState<keyof DayPoint>('hrv');

  // Data coverage per variable (% of days with non-null data)
  const coverage = useMemo(() =>
    VARS.map(v => {
      const nonNull = data.filter(d => d[v.key] !== null && (d[v.key] as number) !== undefined).length;
      // km and habits are always 0, not null — count days with > 0 as "active" but all days as coverage
      const total = data.length;
      return { key: v.key, label: v.label, count: nonNull, pct: Math.round((nonNull / total) * 100) };
    }), [data]);

  // Build correlation matrix with pair counts
  const matrix = useMemo(() => {
    return VARS.map(row =>
      VARS.map(col => {
        const pairs = data.filter(d => d[row.key] !== null && d[col.key] !== null);
        const n = pairs.length;
        const r = n >= MIN_PAIRS
          ? pearson(pairs.map(d => d[row.key] as number), pairs.map(d => d[col.key] as number))
          : null;
        return { r, n };
      })
    );
  }, [data]);

  // Scatter data
  const scatterData = useMemo(() =>
    data
      .filter(d => d[xVar] !== null && d[yVar] !== null)
      .map(d => ({ x: d[xVar] as number, y: d[yVar] as number, date: d.date })),
    [data, xVar, yVar]);

  const selectedCorr = useMemo(() => {
    const pairs = data.filter(d => d[xVar] !== null && d[yVar] !== null);
    if (pairs.length < MIN_PAIRS) return null;
    return pearson(pairs.map(d => d[xVar] as number), pairs.map(d => d[yVar] as number));
  }, [data, xVar, yVar]);

  const xConf = VARS.find(v => v.key === xVar)!;
  const yConf = VARS.find(v => v.key === yVar)!;

  const topCorrs = useMemo(() => {
    const results: { a: string; b: string; r: number; n: number }[] = [];
    VARS.forEach((row, i) => {
      VARS.forEach((col, j) => {
        if (j <= i) return;
        const { r, n } = matrix[i][j];
        if (r !== null && Math.abs(r) >= 0.3) results.push({ a: row.label, b: col.label, r, n });
      });
    });
    return results.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 5);
  }, [matrix]);

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Stats & Corrélations</h1>
        <p className="text-sm text-text-secondary mt-1">
          Analyse des relations entre tes variables de santé sur {data.length} jours
        </p>
      </div>

      {/* Data coverage */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-3">Couverture des données</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {coverage.map(({ key, label, count, pct }) => (
            <div key={key as string}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-text-secondary">{label}</span>
                <span className="text-[10px] font-medium text-text-primary">{count}j</span>
              </div>
              <div className="h-1.5 bg-bg-base rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: pct >= 70 ? '#22c55e' : pct >= 40 ? '#f59e0b' : '#ef4444',
                  }}
                />
              </div>
              <span className="text-[9px] text-text-muted">{pct}% des jours</span>
            </div>
          ))}
        </div>
      </div>

      {/* Top insights */}
      {topCorrs.length > 0 && (
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-3">Corrélations significatives</p>
          <div className="space-y-2">
            {topCorrs.map(({ a, b, r, n }) => (
              <div key={`${a}-${b}`} className="flex items-center gap-3">
                <div className={cn(
                  'flex items-center gap-1 text-xs font-medium shrink-0',
                  r > 0 ? 'text-green-500' : 'text-red-400'
                )}>
                  {r > 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  {r > 0 ? '+' : ''}{r.toFixed(2)}
                </div>
                <p className="text-sm text-text-secondary flex-1">
                  <span className="text-text-primary font-medium">{a}</span>
                  {' '}et{' '}
                  <span className="text-text-primary font-medium">{b}</span>
                  {' '}— corrélation {Math.abs(r) >= 0.7 ? 'forte' : Math.abs(r) >= 0.5 ? 'modérée' : 'faible'}
                  {' '}{r > 0 ? 'positive' : 'négative'}
                </p>
                <span className="text-[10px] text-text-muted shrink-0">{n} pts</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Correlation matrix */}
      <div className="bg-bg-card border border-border rounded-xl p-4 overflow-x-auto">
        <p className="text-xs text-text-muted uppercase tracking-wider mb-4">Matrice de corrélation</p>
        <table className="text-xs border-collapse">
          <thead>
            <tr>
              <th className="w-20" />
              {VARS.map(v => (
                <th key={v.key as string} className="pb-2 px-1 text-center font-normal min-w-[56px]">
                  <div className="text-[9px] leading-tight" style={{ color: v.color }}>
                    {v.label.split(' ').map((w, i) => <div key={i}>{w}</div>)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {VARS.map((row, i) => (
              <tr key={row.key as string}>
                <td className="pr-2 py-0.5 text-right text-[9px] text-text-muted leading-tight w-20">
                  {row.label}
                </td>
                {VARS.map((col, j) => {
                  if (i === j) {
                    return (
                      <td key={col.key as string} className="px-0.5 py-0.5">
                        <div className="w-14 h-8 rounded flex items-center justify-center text-[9px] text-text-muted"
                          style={{ backgroundColor: 'var(--border)' }}>
                          —
                        </div>
                      </td>
                    );
                  }
                  const { r, n } = matrix[i][j];
                  const isSelected = (row.key === xVar && col.key === yVar) || (row.key === yVar && col.key === xVar);
                  const bg = corrColor(r, n);
                  const textCol = corrTextColor(r, n);
                  const label = r !== null && Math.abs(r) >= 0.1
                    ? `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(2)}`
                    : '';

                  return (
                    <td key={col.key as string} className="px-0.5 py-0.5">
                      <button
                        onClick={() => { setXVar(row.key); setYVar(col.key); }}
                        className={cn(
                          'w-14 h-8 rounded flex flex-col items-center justify-center transition-all hover:opacity-80 cursor-pointer',
                          isSelected && 'ring-2 ring-violet-500 ring-offset-1 ring-offset-bg-card',
                          !label && n < MIN_PAIRS && 'border border-dashed border-border'
                        )}
                        style={{ backgroundColor: bg, color: textCol }}
                        title={n >= MIN_PAIRS
                          ? (r !== null ? `r = ${r.toFixed(3)} · ${n} jours` : `Pas de variance · ${n} jours`)
                          : `Données insuffisantes (${n}/${MIN_PAIRS} jours min.)`}
                      >
                        {label ? (
                          <>
                            <span className="text-[9px] font-semibold leading-none">{label}</span>
                            <span className="text-[8px] leading-none mt-0.5 opacity-70">{n}j</span>
                          </>
                        ) : (
                          <span className="text-[9px] opacity-50">{n > 0 ? `${n}j` : ''}</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[9px] text-text-muted">
          <span>Clique sur une cellule pour voir le graphique.</span>
          <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-sm bg-green-500" /> corrélation positive</span>
          <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-sm bg-red-400" /> corrélation négative</span>
          <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-sm border border-dashed border-border" /> données insuffisantes</span>
          <span>* couleur pâle = moins de 10 points</span>
        </div>
      </div>

      {/* Scatter plot */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <p className="text-xs text-text-muted uppercase tracking-wider">Graphique de dispersion</p>
          {selectedCorr !== null && (
            <span className={cn(
              'ml-auto text-xs font-medium flex items-center gap-1',
              selectedCorr > 0.3 ? 'text-green-500' : selectedCorr < -0.3 ? 'text-red-400' : 'text-text-muted'
            )}>
              {selectedCorr > 0 ? <TrendingUp className="w-3 h-3" /> :
               selectedCorr < 0 ? <TrendingDown className="w-3 h-3" /> :
               <Minus className="w-3 h-3" />}
              r = {selectedCorr.toFixed(3)} ({scatterData.length} pts)
            </span>
          )}
        </div>

        <div className="flex gap-4 mb-4 flex-wrap">
          {(['Axe X', 'Axe Y'] as const).map((label, axis) => {
            const current = axis === 0 ? xVar : yVar;
            const setter = axis === 0 ? setXVar : setYVar;
            return (
              <div key={label}>
                <p className="text-[10px] text-text-muted mb-1">{label}</p>
                <div className="flex gap-1 flex-wrap">
                  {VARS.map(v => (
                    <button
                      key={v.key as string}
                      onClick={() => setter(v.key)}
                      className={cn(
                        'px-2 py-0.5 rounded text-[10px] transition-colors',
                        current === v.key ? 'text-white' : 'text-text-muted hover:text-text-secondary bg-bg-surface'
                      )}
                      style={current === v.key ? { backgroundColor: v.color } : {}}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {scatterData.length >= MIN_PAIRS ? (
          <ResponsiveContainer width="100%" height={240}>
            <ScatterChart margin={{ top: 10, right: 10, left: -10, bottom: 10 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="x" type="number" name={xConf.label} unit={xConf.unit}
                tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                axisLine={false} tickLine={false} domain={['auto', 'auto']}
              />
              <YAxis
                dataKey="y" type="number" name={yConf.label} unit={yConf.unit}
                tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                axisLine={false} tickLine={false} domain={['auto', 'auto']}
              />
              <Tooltip
                content={({ payload }) => {
                  if (!payload?.length) return null;
                  const p = payload[0].payload;
                  return (
                    <div className="bg-bg-card border border-border rounded-lg px-3 py-2 text-xs shadow-lg">
                      <p className="text-text-muted mb-1">{p.date}</p>
                      <p>{xConf.label} : <strong>{typeof p.x === 'number' ? p.x.toFixed(1) : p.x}</strong> {xConf.unit}</p>
                      <p>{yConf.label} : <strong>{typeof p.y === 'number' ? p.y.toFixed(1) : p.y}</strong> {yConf.unit}</p>
                    </div>
                  );
                }}
              />
              <Scatter data={scatterData} fill={xConf.color} fillOpacity={0.7}>
                {scatterData.map((_, i) => <Cell key={i} fill={xConf.color} />)}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-60 flex flex-col items-center justify-center gap-2 text-sm text-text-muted">
            <span>Pas assez de données pour ce graphique</span>
            <span className="text-xs">{scatterData.length} point{scatterData.length > 1 ? 's' : ''} disponible{scatterData.length > 1 ? 's' : ''} · minimum {MIN_PAIRS}</span>
          </div>
        )}
      </div>
    </div>
  );
}
