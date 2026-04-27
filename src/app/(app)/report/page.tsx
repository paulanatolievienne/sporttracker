import { createAdminClient } from '@/lib/supabase/server';
import { ReportClient } from '@/components/report/ReportClient';
import { subDays, startOfWeek, format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

export const dynamic = 'force-dynamic';

function avg(arr: number[]) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
}

export default async function ReportPage() {
  const supabase = createAdminClient();

  const now = new Date();
  const weekStart    = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const weekEnd      = format(subDays(startOfWeek(subDays(now, 0), { weekStartsOn: 1 }), -6), 'yyyy-MM-dd');
  const prevWeekStart = format(startOfWeek(subDays(now, 7), { weekStartsOn: 1 }), 'yyyy-MM-dd');

  const [
    actsThisRes, actsPrevRes,
    sleepThisRes, sleepPrevRes,
    statsThisRes, statsPrevRes,
    habitsRes, completionsThisRes,
    nutritionRes, settingsRes,
  ] = await Promise.all([
    (supabase as any).from('activities')
      .select('activity_type, start_time, distance_m, duration_s, avg_hr')
      .gte('start_time', weekStart),
    (supabase as any).from('activities')
      .select('distance_m')
      .gte('start_time', prevWeekStart).lt('start_time', weekStart),
    (supabase as any).from('garmin_sleep')
      .select('date, duration_total_s, sleep_score')
      .gte('date', weekStart),
    (supabase as any).from('garmin_sleep')
      .select('duration_total_s, sleep_score')
      .gte('date', prevWeekStart).lt('date', weekStart),
    (supabase as any).from('garmin_daily_stats')
      .select('date, hrv_last_night, resting_hr, body_battery_morning, body_battery_high')
      .gte('date', weekStart),
    (supabase as any).from('garmin_daily_stats')
      .select('hrv_last_night')
      .gte('date', prevWeekStart).lt('date', weekStart),
    (supabase as any).from('habits')
      .select('id, name, icon, color').eq('active', true).order('sort_order'),
    (supabase as any).from('habit_completions')
      .select('habit_id, date, completed')
      .gte('date', weekStart).eq('completed', true),
    (supabase as any).from('nutrition_logs')
      .select('calories, protein_g, logged_at')
      .gte('logged_at', `${weekStart}T00:00:00.000Z`),
    (supabase as any).from('user_settings')
      .select('weekly_km_goal, weekly_sleep_goal_h, daily_calorie_goal')
      .order('updated_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const acts = actsThisRes.data ?? [];
  const actsPrev = actsPrevRes.data ?? [];
  const sleep = sleepThisRes.data ?? [];
  const sleepPrev = sleepPrevRes.data ?? [];
  const stats = statsThisRes.data ?? [];
  const statsPrev = statsPrevRes.data ?? [];
  const habits = habitsRes.data ?? [];
  const completions = completionsThisRes.data ?? [];
  const nutrition = nutritionRes.data ?? [];

  const settings = {
    weekly_km_goal:      settingsRes.data?.weekly_km_goal      ?? 50,
    weekly_sleep_goal_h: settingsRes.data?.weekly_sleep_goal_h ?? 56,
    daily_calorie_goal:  settingsRes.data?.daily_calorie_goal  ?? 2500,
  };

  // Training
  const km = acts.reduce((s: number, a: any) => s + (a.distance_m ?? 0) / 1000, 0);
  const prevKm = actsPrev.reduce((s: number, a: any) => s + (a.distance_m ?? 0) / 1000, 0);
  const totalH = acts.reduce((s: number, a: any) => s + (a.duration_s ?? 0) / 3600, 0);
  const sessions = acts.length;
  const bestAct = acts.length > 0
    ? acts.reduce((best: any, a: any) => (a.distance_m ?? 0) > (best.distance_m ?? 0) ? a : best, acts[0])
    : null;

  // Sleep
  const avgSleep = avg(sleep.map((r: any) => r.duration_total_s ? r.duration_total_s / 3600 : 0).filter(Boolean));
  const avgSleepScore = avg(sleep.map((r: any) => r.sleep_score).filter(Boolean));

  // Recovery
  const avgHrv = avg(stats.map((r: any) => r.hrv_last_night).filter(Boolean));
  const avgRhr = avg(stats.map((r: any) => r.resting_hr).filter(Boolean));
  const avgBb  = avg(stats.map((r: any) => r.body_battery_morning ?? r.body_battery_high).filter(Boolean));
  const prevAvgHrv = avg(statsPrev.map((r: any) => r.hrv_last_night).filter(Boolean));

  // Habits
  const completionsByHabit: Record<string, number> = {};
  for (const c of completions) completionsByHabit[c.habit_id] = (completionsByHabit[c.habit_id] ?? 0) + 1;
  const habitDays = Math.min(7, Math.ceil((now.getTime() - parseISO(weekStart).getTime()) / 86400_000) + 1);
  const totalPossible = habits.length * habitDays;
  const totalDone = Object.values(completionsByHabit).reduce((a: number, b: number) => a + b, 0);
  const habitRate = totalPossible > 0 ? (totalDone / totalPossible) * 100 : 0;
  const habitDetails = habits.map((h: any) => ({
    name: h.name,
    icon: h.icon,
    color: h.color,
    rate: habitDays > 0 ? ((completionsByHabit[h.id] ?? 0) / habitDays) * 100 : 0,
  }));

  // Nutrition
  const nutDays = [...new Set(nutrition.map((r: any) => r.logged_at.slice(0, 10)))].length;
  const avgCal = nutDays > 0
    ? nutrition.reduce((s: number, r: any) => s + (r.calories ?? 0), 0) / nutDays
    : null;
  const avgProtein = nutDays > 0
    ? nutrition.reduce((s: number, r: any) => s + (r.protein_g ?? 0), 0) / nutDays
    : null;

  // Score forme (same formula as dashboard)
  const avg30hrv = avgHrv; // use weekly avg as approximation
  let scoreParts: number[] = [], scoreWeights: number[] = [];
  if (avgHrv && avg30hrv) { scoreParts.push(Math.min(120, (avgHrv / avg30hrv) * 100)); scoreWeights.push(35); }
  if (avgBb) { scoreParts.push(avgBb); scoreWeights.push(25); }
  if (avgSleep) { scoreParts.push(Math.min(100, (avgSleep / 8) * 100)); scoreWeights.push(25); }
  if (habits.length > 0) { scoreParts.push(habitRate); scoreWeights.push(15); }
  const totalW = scoreWeights.reduce((a, b) => a + b, 0);
  const scoreForm = totalW >= 25
    ? Math.round(scoreParts.reduce((s, v, i) => s + v * scoreWeights[i], 0) / totalW)
    : null;

  // Prev score (approximation using prev HRV only)
  const prevScoreForm = prevAvgHrv && avg30hrv
    ? Math.round(Math.min(100, (prevAvgHrv / avg30hrv) * 100))
    : null;

  // Radar data (0-100 per axis)
  const radarData = [
    { metric: 'Entraînement', value: settings.weekly_km_goal > 0 ? Math.min(100, (km / settings.weekly_km_goal) * 100) : 0, fullMark: 100 },
    { metric: 'Sommeil', value: settings.weekly_sleep_goal_h > 0 ? Math.min(100, (((avgSleep ?? 0) * 7) / settings.weekly_sleep_goal_h) * 100) : 0, fullMark: 100 },
    { metric: 'Récupération', value: avgBb ?? 0, fullMark: 100 },
    { metric: 'Habitudes', value: habitRate, fullMark: 100 },
    { metric: 'Nutrition', value: avgCal && settings.daily_calorie_goal ? Math.min(100, (avgCal / settings.daily_calorie_goal) * 100) : 0, fullMark: 100 },
    { metric: 'HRV', value: avgHrv && avg30hrv ? Math.min(100, (avgHrv / avg30hrv) * 100) : 0, fullMark: 100 },
  ];

  const weekLabel = format(parseISO(weekStart), "'S'ww", { locale: fr });

  return (
    <ReportClient
      data={{
        weekLabel,
        weekStart,
        weekEnd,
        km,
        sessions,
        totalH,
        bestActivity: bestAct ? {
          type: bestAct.activity_type ?? 'Activité',
          km: (bestAct.distance_m ?? 0) / 1000,
          date: bestAct.start_time.slice(0, 10),
        } : null,
        prevKm,
        avgSleep,
        avgSleepScore,
        sleepDays: sleep.length,
        sleepGoalH: settings.weekly_sleep_goal_h,
        avgHrv,
        avgRhr,
        avgBb,
        prevAvgHrv,
        habitRate,
        habitDays,
        habitDetails,
        avgCal,
        avgProtein,
        calGoal: settings.daily_calorie_goal,
        scoreForm,
        prevScoreForm,
        radarData,
      }}
      insightData={{
        scoreForm,
        prevScoreForm,
        km,
        prevKm,
        sessions,
        avgSleep,
        sleepGoal: settings.weekly_sleep_goal_h,
        avgHrv,
        habitRate,
        habitDays,
        avgCal,
      }}
    />
  );
}
