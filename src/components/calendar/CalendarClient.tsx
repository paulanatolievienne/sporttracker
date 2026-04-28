'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { format, addDays, subDays, startOfWeek, parseISO, parse, addWeeks, subWeeks } from 'date-fns';
import { fr } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import {
  CalendarDays, ChevronLeft, ChevronRight, Unlink, RefreshCw, Link2,
  Zap, Dumbbell, Moon
} from 'lucide-react';

type GarminActivity = {
  date: string;
  activity_type: string;
  duration_s: number | null;
  distance_m: number | null;
  avg_hr: number | null;
};

type GoogleEvent = {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  colorId?: string;
};

type Props = {
  activities: GarminActivity[];
  initialConnected: boolean;
  today: string;
};

const RUNNING_TYPES = ['running', 'trail_running', 'treadmill_running', 'indoor_running', 'track_running'];
const STRENGTH_UPPER = ['strength_training', 'weight_training', 'functional_training', 'gym_activities', 'fitness_equipment', 'bouldering', 'indoor_climbing'];
const STRENGTH_LOWER = ['cycling', 'leg_press', 'lower_body', 'indoor_cycling', 'virtual_ride'];

function classifyActivity(type: string) {
  if (RUNNING_TYPES.includes(type)) return 'run';
  if (STRENGTH_UPPER.includes(type)) return 'upper';
  if (STRENGTH_LOWER.includes(type)) return 'lower';
  return 'other';
}

const ACT_STYLE = {
  run: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  upper: 'bg-green-500/15 text-green-400 border-green-500/30',
  lower: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
  other: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
};

const ACT_LABEL = {
  run: 'Course',
  upper: 'Muscu haut',
  lower: 'Muscu bas',
  other: 'Activité',
};

function ActivityBadge({ activity }: { activity: GarminActivity }) {
  const kind = classifyActivity(activity.activity_type);
  const dur = activity.duration_s ? `${Math.round(activity.duration_s / 60)}min` : null;
  const km = activity.distance_m ? `${(activity.distance_m / 1000).toFixed(1)}km` : null;
  const detail = [km, dur].filter(Boolean).join(' · ');

  return (
    <div className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight', ACT_STYLE[kind])}>
      <div>{ACT_LABEL[kind]}</div>
      {detail && <div className="opacity-70">{detail}</div>}
    </div>
  );
}

function GoogleEventBadge({ event }: { event: GoogleEvent }) {
  return (
    <div className="rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight bg-indigo-500/15 text-indigo-400 border-indigo-500/30">
      <div className="truncate max-w-[80px]">{event.summary}</div>
    </div>
  );
}

function TrainingEventBadge({ event }: { event: GoogleEvent }) {
  const text = event.summary ?? '';
  const isRunEF = text.toLowerCase().includes('course ef') || text.includes('🏃');
  const isRunInterval = text.toLowerCase().includes('fractionné') || text.includes('⚡');
  const isRun = isRunEF || isRunInterval;
  const isUpper = text.toLowerCase().includes('muscu haut') || text.includes('💪');
  const isRest = text.toLowerCase().includes('repos') || text.includes('😴');

  const style = isRunInterval ? 'bg-blue-600/15 text-blue-400 border-blue-600/30'
    : isRun ? ACT_STYLE.run
    : isUpper ? ACT_STYLE.upper
    : isRest ? 'bg-gray-500/15 text-gray-400 border-gray-500/30'
    : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';

  return (
    <div className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-tight', style)}>
      <div className="truncate max-w-[80px]">{event.summary}</div>
    </div>
  );
}

const SPORT_TRACKER_MARKER = 'Sport Tracker Coach IA';

export function CalendarClient({ activities, initialConnected, today }: Props) {
  const [connected, setConnected] = useState(initialConnected);
  const [googleEvents, setGoogleEvents] = useState<GoogleEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [planSuccess, setPlanSuccess] = useState<number | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const fetchGoogleEvents = useCallback(async () => {
    if (!connected) return;
    setLoadingEvents(true);
    try {
      const timeMin = subDays(new Date(), 7).toISOString();
      const timeMax = addDays(new Date(), 21).toISOString();
      const res = await fetch(
        `/api/calendar/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}`
      );
      const json = await res.json();
      if (json.ok) setGoogleEvents(json.events ?? []);
    } catch {
      // silent
    } finally {
      setLoadingEvents(false);
    }
  }, [connected]);

  useEffect(() => {
    fetchGoogleEvents();
  }, [fetchGoogleEvents]);

  async function handlePlan() {
    setPlanning(true);
    setError(null);
    setPlanSuccess(null);
    try {
      const res = await fetch('/api/calendar/plan', { method: 'POST' });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setPlanSuccess(json.created);
      await fetchGoogleEvents();
    } catch (err) {
      setError((err as Error).message ?? 'Erreur lors de la planification');
    } finally {
      setPlanning(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      await fetch('/api/calendar/disconnect', { method: 'POST' });
      setConnected(false);
      setGoogleEvents([]);
    } finally {
      setDisconnecting(false);
    }
  }

  const activityMap = useMemo(() => {
    const map = new Map<string, GarminActivity[]>();
    for (const a of activities) {
      if (!map.has(a.date)) map.set(a.date, []);
      map.get(a.date)!.push(a);
    }
    return map;
  }, [activities]);

  const googleEventMap = useMemo(() => {
    const map = new Map<string, GoogleEvent[]>();
    for (const e of googleEvents) {
      const dateStr = e.start.dateTime
        ? e.start.dateTime.substring(0, 10)
        : e.start.date ?? '';
      if (!dateStr) continue;
      if (!map.has(dateStr)) map.set(dateStr, []);
      map.get(dateStr)!.push(e);
    }
    return map;
  }, [googleEvents]);

  const todayDate = useMemo(() => {
    const [y, m, d] = today.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }, [today]);

  const weekStart = useMemo(() => {
    const base = weekOffset === 0
      ? todayDate
      : weekOffset > 0
      ? addWeeks(todayDate, weekOffset)
      : subWeeks(todayDate, Math.abs(weekOffset));
    return startOfWeek(base, { weekStartsOn: 1 });
  }, [todayDate, weekOffset]);

  const days = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => {
      const d = addDays(weekStart, i);
      return format(d, 'yyyy-MM-dd');
    }), [weekStart]);

  const weekLabel = useMemo(() => {
    const start = format(weekStart, 'd MMM', { locale: fr });
    const end = format(addDays(weekStart, 6), 'd MMM yyyy', { locale: fr });
    return `${start} – ${end}`;
  }, [weekStart]);

  return (
    <div className="space-y-4">
      {/* Google Calendar connection card */}
      <div className="bg-bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">Google Agenda</p>
              <p className="text-xs text-text-muted flex items-center gap-1.5 mt-0.5">
                <span className={cn('w-1.5 h-1.5 rounded-full inline-block', connected ? 'bg-green-400' : 'bg-gray-500')} />
                {connected ? 'Connecté' : 'Non connecté'}
                {connected && loadingEvents && ' · Chargement…'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {connected ? (
              <>
                <button
                  onClick={handlePlan}
                  disabled={planning}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    'bg-indigo-600 text-white hover:bg-indigo-700',
                    'disabled:opacity-50 disabled:cursor-not-allowed'
                  )}
                >
                  {planning ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" />
                  )}
                  {planning ? 'Planification…' : 'Planifier la semaine'}
                </button>
                <button
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    'text-text-muted hover:text-text-primary hover:bg-bg-hover',
                    'disabled:opacity-50'
                  )}
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Déconnecter
                </button>
              </>
            ) : (
              <a
                href="/api/auth/google"
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  'bg-indigo-600 text-white hover:bg-indigo-700'
                )}
              >
                <Link2 className="w-3.5 h-3.5" />
                Connecter Google Agenda
              </a>
            )}
          </div>
        </div>

        {planSuccess !== null && (
          <p className="mt-3 text-sm text-green-400 font-medium">
            {planSuccess} séance{planSuccess > 1 ? 's' : ''} planifiée{planSuccess > 1 ? 's' : ''} dans Google Agenda !
          </p>
        )}
        {error && (
          <p className="mt-3 text-sm text-red-400">{error}</p>
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 flex-wrap text-xs text-text-muted">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-blue-500/40 inline-block" />
          Course EF
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-green-500/40 inline-block" />
          Course Fractionné
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-violet-500/40 inline-block" />
          Muscu haut
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-orange-500/40 inline-block" />
          Autre activité Garmin
        </span>
        {connected && (
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500/40 inline-block" />
            Google Agenda
          </span>
        )}
      </div>

      {/* Week navigator */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setWeekOffset(w => w - 1)}
          className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-medium text-text-primary flex-1 text-center">
          {weekLabel}
          {weekOffset === 0 && <span className="text-text-muted text-xs ml-2">(semaine actuelle)</span>}
        </span>
        <button
          onClick={() => setWeekOffset(w => w + 1)}
          className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {/* Day header */}
        {days.map(d => (
          <div key={`h-${d}`} className="text-center text-[10px] uppercase tracking-wider text-text-muted font-semibold pb-1">
            {format(parse(d, 'yyyy-MM-dd', new Date()), 'EEE', { locale: fr })}
          </div>
        ))}

        {/* Day cells */}
        {days.map(d => {
          const isToday = d === today;
          const isPast = d < today;
          const acts = activityMap.get(d) ?? [];
          const gEvents = googleEventMap.get(d) ?? [];
          const trainingEvents = gEvents.filter(e => e.description?.includes(SPORT_TRACKER_MARKER));
          const otherGoogleEvents = gEvents.filter(e => !e.description?.includes(SPORT_TRACKER_MARKER));

          return (
            <div
              key={d}
              className={cn(
                'rounded-xl border p-2 min-h-[90px] flex flex-col gap-1.5 transition-colors',
                isToday
                  ? 'border-violet-500/50 bg-violet-500/5'
                  : isPast
                  ? 'border-border bg-bg-card/50'
                  : 'border-border bg-bg-card'
              )}
            >
              <div className={cn(
                'text-xs font-semibold tabular-nums',
                isToday ? 'text-violet-400' : isPast ? 'text-text-muted' : 'text-text-primary'
              )}>
                {format(parse(d, 'yyyy-MM-dd', new Date()), 'd')}
              </div>

              <div className="flex flex-col gap-1 flex-1">
                {acts.map((a, i) => (
                  <ActivityBadge key={i} activity={a} />
                ))}
                {trainingEvents.map((e, i) => (
                  <TrainingEventBadge key={`te-${i}`} event={e} />
                ))}
                {otherGoogleEvents.map((e, i) => (
                  <GoogleEventBadge key={`ge-${i}`} event={e} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Upcoming planned sessions list */}
      {connected && googleEvents.filter(e => {
        const d = e.start.dateTime?.substring(0, 10) ?? e.start.date ?? '';
        return d >= today && e.description?.includes(SPORT_TRACKER_MARKER);
      }).length > 0 && (
        <div className="bg-bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-3">
            Séances planifiées à venir
          </p>
          <ul className="space-y-2">
            {googleEvents
              .filter(e => {
                const d = e.start.dateTime?.substring(0, 10) ?? e.start.date ?? '';
                return d >= today && e.description?.includes(SPORT_TRACKER_MARKER);
              })
              .sort((a, b) => {
                const da = a.start.dateTime ?? a.start.date ?? '';
                const db = b.start.dateTime ?? b.start.date ?? '';
                return da.localeCompare(db);
              })
              .slice(0, 10)
              .map(e => {
                const dateStr = e.start.dateTime?.substring(0, 10) ?? e.start.date ?? '';
                const startTime = e.start.dateTime
                  ? format(parseISO(e.start.dateTime), 'HH:mm')
                  : null;
                const text = e.summary ?? '';
                const isRunInterval = text.toLowerCase().includes('fractionn') || text.includes('⚡');
                const isRun = text.toLowerCase().includes('course') || text.includes('🏃');
                const isUpper = text.toLowerCase().includes('muscu haut') || text.includes('💪');
                const iconColor = isRunInterval ? 'text-blue-400' : isRun ? 'text-emerald-400' : isUpper ? 'text-violet-400' : 'text-gray-400';
                const Icon = isRunInterval || isRun ? Zap : isUpper ? Dumbbell : Moon;

                return (
                  <li key={e.id} className="flex items-start gap-3">
                    <div className={cn('mt-0.5 shrink-0', iconColor)}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">{e.summary}</p>
                      <p className="text-xs text-text-muted">
                        {format(parse(dateStr, 'yyyy-MM-dd', new Date()), 'EEEE d MMM', { locale: fr })}
                        {startTime && ` · ${startTime}`}
                      </p>
                      {e.description && (
                        <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">
                          {e.description.replace('\n— Planifié par Sport Tracker Coach IA', '')}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </div>
  );
}
