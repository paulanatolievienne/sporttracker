import { GarminSyncButton } from '@/components/sync/GarminSyncButton';
import { DashboardClient } from '@/components/dashboard/DashboardClient';
import { createAdminClient } from '@/lib/supabase/server';
import { subDays, format, startOfWeek, parseISO } from 'date-fns';

export const dynamic = 'force-dynamic';

async function getDashboardData() {
  const supabase = createAdminClient();
  const today        = format(new Date(), 'yyyy-MM-dd');
  const yesterday    = format(subDays(new Date(), 1), 'yyyy-MM-dd');
  const weekStart    = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const lastWeekStart = format(startOfWeek(subDays(new Date(), 7), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const thirtyAgo    = format(subDays(new Date(), 30), 'yyyy-MM-dd');
  const eightyFourAgo = format(subDays(new Date(), 83), 'yyyy-MM-dd');

  const sevenAgo = format(subDays(new Date(), 6), 'yyyy-MM-dd');

  const threeDaysAgo = format(subDays(new Date(), 3), 'yyyy-MM-dd');

  const [
    recentSleepRes, statsToday, statsYesterday,
    sleep30, stats30,
    acts30, lastWeekActs,
    recentActs,
    habitsRes, completionsTodayRes, completions84Res,
    settingsRes,
    deepWorkTodayRes, deepWorkWeekRes,
  ] = await Promise.all([
    // Prend la nuit la plus récente des 3 derniers jours (Garmin date différemment selon les modèles)
    // order id desc = tiebreaker si doublons (pas de contrainte UNIQUE en DB)
    (supabase as any).from('garmin_sleep').select('*')
      .gte('date', threeDaysAgo).not('duration_total_s', 'is', null)
      .order('date', { ascending: false }).order('id', { ascending: false }).limit(1).maybeSingle(),
    (supabase as any).from('garmin_daily_stats').select('*').eq('date', today).maybeSingle(),
    (supabase as any).from('garmin_daily_stats').select('*').eq('date', yesterday).maybeSingle(),

    (supabase as any).from('garmin_sleep')
      .select('duration_total_s, sleep_score, date')
      .gte('date', thirtyAgo).order('date', { ascending: true }),
    (supabase as any).from('garmin_daily_stats')
      .select('resting_hr, hrv_last_night, body_battery_morning, body_battery_high, steps, vo2max, date')
      .gte('date', thirtyAgo).order('date', { ascending: true }),

    (supabase as any).from('activities')
      .select('start_time, distance_m, duration_s, activity_type')
      .gte('start_time', thirtyAgo).order('start_time', { ascending: true }),
    (supabase as any).from('activities')
      .select('distance_m, duration_s, activity_type')
      .gte('start_time', lastWeekStart).lt('start_time', weekStart),

    (supabase as any).from('activities')
      .select('id, activity_type, start_time, duration_s, distance_m, avg_hr, calories, elevation_gain_m')
      .order('start_time', { ascending: false }).limit(5),

    (supabase as any).from('habits').select('id, name, icon, color').eq('active', true).order('sort_order'),
    (supabase as any).from('habit_completions').select('habit_id, completed').eq('date', today).order('id', { ascending: false }),
    (supabase as any).from('habit_completions')
      .select('habit_id, date, completed')
      .gte('date', eightyFourAgo)
      .eq('completed', true),

    (supabase as any).from('user_settings')
      .select('weekly_km_goal, weekly_sleep_goal_h, daily_calorie_goal')
      .order('updated_at', { ascending: false }).limit(1).maybeSingle(),

    (supabase as any).from('daily_logs').select('deep_work_min').eq('date', today).maybeSingle(),
    (supabase as any).from('daily_logs').select('date, deep_work_min').gte('date', sevenAgo).order('date'),
  ]);

  const sleep  = recentSleepRes.data ?? null;
  const stats  = statsToday.data ?? statsYesterday.data;
  const s30    = sleep30.data  ?? [];
  const d30    = stats30.data  ?? [];
  const a30    = acts30.data   ?? [];

  const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const avg30 = {
    sleep_h:      avg(s30.map((r: any) => (r.duration_total_s ?? 0) / 3600).filter(Boolean)),
    resting_hr:   avg(d30.map((r: any) => r.resting_hr).filter((v: any): v is number => v !== null)),
    hrv:          avg(d30.map((r: any) => r.hrv_last_night).filter((v: any): v is number => v !== null)),
    body_battery: avg(d30.map((r: any) => r.body_battery_morning ?? r.body_battery_high).filter((v: any): v is number => v !== null)),
  };

  const RUNNING_TYPES = ['running', 'trail_running', 'treadmill_running', 'indoor_running', 'track_running'];
  const isRun = (a: any) => RUNNING_TYPES.includes(a.activity_type);

  const thisWeekActs = a30.filter((a: any) => a.start_time >= weekStart);
  const weekStats = {
    total_km:          thisWeekActs.filter(isRun).reduce((s: number, a: any) => s + (a.distance_m ?? 0), 0) / 1000,
    total_duration_s:  thisWeekActs.reduce((s: number, a: any) => s + (a.duration_s  ?? 0), 0),
    session_count:     thisWeekActs.length,
  };
  const lastWeekKm   = (lastWeekActs.data ?? []).filter(isRun).reduce((s: number, a: any) => s + (a.distance_m ?? 0) / 1000, 0);
  const kmTrend      = lastWeekKm > 0.5 ? ((weekStats.total_km - lastWeekKm) / lastWeekKm) * 100 : null;

  // Fenêtre glissante 7 nuits (pas semaine calendaire) pour inclure la nuit du dimanche
  const weeklySleepH = s30
    .filter((r: any) => r.date >= sevenAgo && r.duration_total_s)
    .reduce((s: number, r: any) => s + (r.duration_total_s / 3600), 0);

  const bb = stats?.body_battery_morning ?? stats?.body_battery_high;

  // Habitudes — order id desc garantit que la ligne la plus récente passe en premier
  const habits     = habitsRes.data     ?? [];
  const completionsToday: Record<string, boolean> = {};
  for (const c of (completionsTodayRes.data ?? [])) {
    if (!(c.habit_id in completionsToday)) completionsToday[c.habit_id] = c.completed;
  }
  const doneToday = habits.length > 0 ? Object.values(completionsToday).filter(Boolean).length : 0;

  // Composants du score
  const hrvScore   = (stats?.hrv_last_night && avg30.hrv)
    ? Math.min(120, (stats.hrv_last_night / avg30.hrv) * 100) : null;
  const bbScore    = bb ?? null;
  const sleepScore = sleep?.duration_total_s
    ? Math.min(100, (sleep.duration_total_s / 3600 / 8) * 100) : null;
  const habitScore = habits.length > 0 ? (doneToday / habits.length) * 100 : null;

  let scoreParts: number[] = [], scoreWeights: number[] = [];
  if (hrvScore !== null)   { scoreParts.push(hrvScore);   scoreWeights.push(35); }
  if (bbScore  !== null)   { scoreParts.push(bbScore);    scoreWeights.push(25); }
  if (sleepScore !== null) { scoreParts.push(sleepScore); scoreWeights.push(25); }
  if (habitScore !== null) { scoreParts.push(habitScore); scoreWeights.push(15); }

  const totalW   = scoreWeights.reduce((a, b) => a + b, 0);
  const scoreForm = totalW > 0
    ? Math.round(scoreParts.reduce((s, v, i) => s + v * scoreWeights[i], 0) / totalW)
    : null;
  const scoreTrend = scoreForm && avg30.hrv && stats?.hrv_last_night
    ? Math.round(((stats.hrv_last_night - avg30.hrv) / avg30.hrv) * 100)
    : null;

  const scoreDetails = {
    hrv:    { value: stats?.hrv_last_night ?? null, avg30: avg30.hrv, score: hrvScore },
    bb:     { value: bb ?? null, score: bbScore },
    sleep:  { hours: sleep?.duration_total_s ? +(sleep.duration_total_s / 3600).toFixed(1) : null, score: sleepScore },
    habits: { done: doneToday, total: habits.length, score: habitScore },
  };

  const chartData = Array.from({ length: 30 }, (_, i) => {
    const d   = format(subDays(new Date(), 29 - i), 'yyyy-MM-dd');
    const sl  = s30.find((r: any) => r.date === d);
    const st  = d30.find((r: any) => r.date === d);
    const km  = a30.filter((a: any) => a.start_time.slice(0, 10) === d && isRun(a))
                   .reduce((s: number, a: any) => s + (a.distance_m ?? 0), 0) / 1000;
    return {
      date:  d,
      label: format(parseISO(d), 'dd/MM'),
      km:    parseFloat(km.toFixed(1)),
      hrv:   st?.hrv_last_night  ?? null,
      sleep: sl?.duration_total_s ? parseFloat((sl.duration_total_s / 3600).toFixed(1)) : null,
      bb:    st?.body_battery_morning ?? st?.body_battery_high ?? null,
    };
  });

  const completionsByDay: Record<string, number> = {};
  for (const c of completions84Res.data ?? []) {
    completionsByDay[c.date] = (completionsByDay[c.date] ?? 0) + 1;
  }

  let streak = 0;
  for (let i = 0; i <= 90; i++) {
    const d = format(subDays(new Date(), i), 'yyyy-MM-dd');
    if ((completionsByDay[d] ?? 0) > 0) streak++;
    else if (i > 0) break;
  }

  return {
    today,
    sleep,
    stats,
    weekStats,
    weeklySleepH,
    lastWeekKm,
    kmTrend,
    recentActivities: recentActs.data ?? [],
    avg30,
    syncedDays:       s30.length,
    scoreForm,
    scoreTrend,
    scoreDetails,
    chartData,
    completionsByDay,
    streak,
    habits,
    habitCompletions: completionsToday,
    settings: {
      weekly_km_goal:      settingsRes.data?.weekly_km_goal      ?? 50,
      weekly_sleep_goal_h: settingsRes.data?.weekly_sleep_goal_h ?? 56,
    },
    deepWorkToday: deepWorkTodayRes.data?.deep_work_min ?? 0,
    deepWorkWeek:  deepWorkWeekRes.data ?? [],
  };
}

export default async function DashboardPage() {
  const data = await getDashboardData();
  return <DashboardClient data={data} />;
}
