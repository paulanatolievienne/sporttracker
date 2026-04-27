'use client';

import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  TrendingUp, TrendingDown, Minus,
  Sparkles, Loader2, Moon, Dumbbell, Heart, CheckSquare, Utensils,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  ResponsiveContainer, Tooltip,
} from 'recharts';

type WeekData = {
  weekLabel: string;
  weekStart: string;
  weekEnd: string;

  // Training
  km: number;
  sessions: number;
  totalH: number;
  bestActivity: { type: string; km: number; date: string } | null;
  prevKm: number;

  // Sleep
  avgSleep: number | null;
  avgSleepScore: number | null;
  sleepDays: number;
  sleepGoalH: number;

  // Recovery
  avgHrv: number | null;
  avgRhr: number | null;
  avgBb: number | null;
  prevAvgHrv: number | null;

  // Habits
  habitRate: number;
  habitDays: number;
  habitDetails: { name: string; icon: string; color: string; rate: number }[];

  // Nutrition
  avgCal: number | null;
  avgProtein: number | null;
  calGoal: number;

  // Score
  scoreForm: number | null;
  prevScoreForm: number | null;

  // Radar
  radarData: { metric: string; value: number; fullMark: number }[];
};

function Trend({ value, invert = false, unit = '%' }: { value: number | null; invert?: boolean; unit?: string }) {
  if (value === null) return null;
  const positive = invert ? value < 0 : value > 0;
  const negative = invert ? value > 0 : value < 0;
  return (
    <span className={cn(
      'flex items-center gap-0.5 text-xs font-medium',
      positive ? 'text-green-500' : negative ? 'text-red-400' : 'text-text-muted'
    )}>
      {positive ? <TrendingUp className="w-3 h-3" /> : negative ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
      {value > 0 ? '+' : ''}{value.toFixed(0)}{unit}
    </span>
  );
}

function ScoreMeter({ score }: { score: number | null }) {
  if (!score) return <p className="text-4xl font-bold text-text-muted">—</p>;
  const color = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-28 h-28">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r="40" fill="none" stroke="var(--bg-surface)" strokeWidth="10" />
          <circle
            cx="50" cy="50" r="40" fill="none"
            stroke={color} strokeWidth="10"
            strokeDasharray={`${(score / 100) * 251.2} 251.2`}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-text-primary">{score}</span>
          <span className="text-[10px] text-text-muted">/100</span>
        </div>
      </div>
      <p className="text-xs font-medium" style={{ color }}>
        {score >= 80 ? 'Excellente semaine' : score >= 65 ? 'Bonne semaine' : score >= 50 ? 'Semaine correcte' : 'Semaine difficile'}
      </p>
    </div>
  );
}

function StatRow({ label, value, unit, sub, color }: {
  label: string; value: string | number | null; unit?: string; sub?: string; color?: string;
}) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <div className="text-right">
        <span className="text-sm font-semibold text-text-primary" style={color ? { color } : {}}>
          {value ?? '—'}{value !== null && unit ? ` ${unit}` : ''}
        </span>
        {sub && <p className="text-[10px] text-text-muted">{sub}</p>}
      </div>
    </div>
  );
}

export function ReportClient({ data, insightData }: { data: WeekData; insightData: object }) {
  const [insight, setInsight] = useState<string | null>(null);
  const [loadingInsight, setLoadingInsight] = useState(false);

  const fetchInsight = async () => {
    setLoadingInsight(true);
    try {
      const res = await fetch('/api/report/insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(insightData),
      });
      const json = await res.json();
      if (json.ok) setInsight(json.insight);
    } finally {
      setLoadingInsight(false);
    }
  };

  const kmTrend = data.prevKm > 0.5
    ? Math.round(((data.km - data.prevKm) / data.prevKm) * 100)
    : null;
  const hrvTrend = data.prevAvgHrv && data.avgHrv
    ? Math.round(((data.avgHrv - data.prevAvgHrv) / data.prevAvgHrv) * 100)
    : null;
  const scoreTrend = data.prevScoreForm && data.scoreForm
    ? data.scoreForm - data.prevScoreForm
    : null;

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Rapport hebdomadaire</h1>
          <p className="text-sm text-text-secondary mt-1 capitalize">
            {format(parseISO(data.weekStart), 'd MMM', { locale: fr })} — {format(parseISO(data.weekEnd), 'd MMM yyyy', { locale: fr })}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-text-muted">Semaine</p>
          <p className="text-lg font-bold text-text-primary">{data.weekLabel}</p>
        </div>
      </div>

      {/* Score + Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-bg-card border border-border rounded-xl p-5 flex flex-col items-center justify-center gap-3">
          <p className="text-xs text-text-muted uppercase tracking-wider self-start">Score Forme</p>
          <ScoreMeter score={data.scoreForm} />
          {scoreTrend !== null && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-muted">vs semaine préc.</span>
              <Trend value={scoreTrend} unit=" pts" />
            </div>
          )}
        </div>

        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-2">Équilibre</p>
          <ResponsiveContainer width="100%" height={200}>
            <RadarChart data={data.radarData}>
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
              <Radar dataKey="value" stroke="#7c3aed" fill="#7c3aed" fillOpacity={0.25} strokeWidth={2} />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }}
                formatter={(v: number) => [`${Math.round(v)}%`, '']}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4 sections grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Training */}
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Dumbbell className="w-4 h-4 text-violet-400" />
            <p className="text-xs text-text-muted uppercase tracking-wider">Entraînement</p>
          </div>
          <StatRow label="Distance" value={data.km.toFixed(1)} unit="km" sub={kmTrend !== null ? `${kmTrend > 0 ? '+' : ''}${kmTrend}% vs S-1` : undefined} />
          <StatRow label="Séances" value={data.sessions} />
          <StatRow label="Temps total" value={`${Math.floor(data.totalH)}h${String(Math.round((data.totalH % 1) * 60)).padStart(2, '0')}`} />
          {data.bestActivity && (
            <StatRow
              label="Meilleure séance"
              value={`${data.bestActivity.km.toFixed(1)} km`}
              sub={`${data.bestActivity.type} · ${format(parseISO(data.bestActivity.date), 'EEE d', { locale: fr })}`}
            />
          )}
          {data.km === 0 && <p className="text-sm text-text-muted py-2 text-center">Aucune séance cette semaine</p>}
        </div>

        {/* Sleep */}
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Moon className="w-4 h-4 text-blue-400" />
            <p className="text-xs text-text-muted uppercase tracking-wider">Sommeil</p>
          </div>
          <StatRow
            label="Durée moyenne"
            value={data.avgSleep ? data.avgSleep.toFixed(1) : null}
            unit="h/nuit"
            sub={`Objectif : ${(data.sleepGoalH / 7).toFixed(1)}h/nuit`}
          />
          <StatRow label="Score moyen" value={data.avgSleepScore ? Math.round(data.avgSleepScore) : null} unit="/100" />
          <StatRow label="HRV moyen" value={data.avgHrv ? Math.round(data.avgHrv) : null} unit="ms"
            sub={hrvTrend !== null ? `${hrvTrend > 0 ? '+' : ''}${hrvTrend}% vs S-1` : undefined}
            color={data.avgHrv && data.prevAvgHrv ? (data.avgHrv >= data.prevAvgHrv ? '#22c55e' : undefined) : undefined}
          />
          <StatRow label="FC repos moy." value={data.avgRhr ? Math.round(data.avgRhr) : null} unit="bpm" />
        </div>

        {/* Habits */}
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckSquare className="w-4 h-4 text-green-400" />
            <p className="text-xs text-text-muted uppercase tracking-wider">Habitudes</p>
          </div>
          <div className="mb-3">
            <div className="flex items-center justify-between text-xs text-text-muted mb-1">
              <span>Taux global</span>
              <span className={cn(
                'font-semibold',
                data.habitRate >= 80 ? 'text-green-500' :
                data.habitRate >= 60 ? 'text-yellow-500' : 'text-text-muted'
              )}>
                {data.habitRate.toFixed(0)}%
              </span>
            </div>
            <div className="w-full bg-bg-surface rounded-full h-1.5">
              <div
                className="h-1.5 rounded-full transition-all"
                style={{
                  width: `${data.habitRate}%`,
                  backgroundColor: data.habitRate >= 80 ? '#22c55e' : data.habitRate >= 60 ? '#f59e0b' : '#7c3aed',
                }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            {data.habitDetails.map(h => (
              <div key={h.name} className="flex items-center gap-2">
                <span className="text-sm">{h.icon}</span>
                <span className="text-xs text-text-secondary flex-1 truncate">{h.name}</span>
                <div className="w-16 bg-bg-surface rounded-full h-1">
                  <div className="h-1 rounded-full" style={{ width: `${h.rate}%`, backgroundColor: h.color }} />
                </div>
                <span className="text-[10px] text-text-muted w-6 text-right">{h.rate.toFixed(0)}%</span>
              </div>
            ))}
            {data.habitDetails.length === 0 && (
              <p className="text-sm text-text-muted text-center py-2">Aucune habitude trackée</p>
            )}
          </div>
        </div>

        {/* Nutrition */}
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Utensils className="w-4 h-4 text-orange-400" />
            <p className="text-xs text-text-muted uppercase tracking-wider">Nutrition</p>
          </div>
          {data.avgCal ? (
            <>
              <StatRow
                label="Calories moy./jour"
                value={Math.round(data.avgCal)}
                unit="kcal"
                sub={`Objectif : ${data.calGoal} kcal`}
                color={Math.abs(data.avgCal - data.calGoal) / data.calGoal < 0.1 ? '#22c55e' : undefined}
              />
              <StatRow label="Protéines moy." value={data.avgProtein ? Math.round(data.avgProtein) : null} unit="g/j" />
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-text-muted mb-1">
                  <span>Vs objectif calorique</span>
                  <span>{((data.avgCal / data.calGoal) * 100).toFixed(0)}%</span>
                </div>
                <div className="w-full bg-bg-surface rounded-full h-1.5">
                  <div
                    className="h-1.5 rounded-full"
                    style={{
                      width: `${Math.min(100, (data.avgCal / data.calGoal) * 100)}%`,
                      backgroundColor: Math.abs(data.avgCal - data.calGoal) / data.calGoal < 0.1 ? '#22c55e' : '#f59e0b',
                    }}
                  />
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-text-muted text-center py-6">Aucun repas enregistré cette semaine</p>
          )}
        </div>
      </div>

      {/* AI Insight */}
      <div className="bg-bg-card border border-border rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <p className="text-xs text-text-muted uppercase tracking-wider">Bilan IA de la semaine</p>
          </div>
          {!insight && (
            <button
              onClick={fetchInsight}
              disabled={loadingInsight}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium disabled:opacity-50 transition-colors"
            >
              {loadingInsight ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {loadingInsight ? 'Génération…' : 'Générer le bilan'}
            </button>
          )}
        </div>

        {insight ? (
          <div className="text-sm text-text-secondary leading-relaxed whitespace-pre-wrap">{insight}</div>
        ) : (
          <p className="text-sm text-text-muted">
            Clique sur "Générer le bilan" pour obtenir une analyse personnalisée de ta semaine par l'IA.
          </p>
        )}
      </div>
    </div>
  );
}
