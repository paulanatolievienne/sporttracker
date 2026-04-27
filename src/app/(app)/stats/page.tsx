import { createAdminClient } from '@/lib/supabase/server';
import { StatsClient } from '@/components/stats/StatsClient';
import { subDays, format } from 'date-fns';

export const dynamic = 'force-dynamic';

export default async function StatsPage() {
  const supabase = createAdminClient();
  const ninetyAgo = format(subDays(new Date(), 89), 'yyyy-MM-dd');
  const today = format(new Date(), 'yyyy-MM-dd');

  const [sleepRes, statsRes, actsRes, habitsRes, completionsRes] = await Promise.all([
    (supabase as any).from('garmin_sleep')
      .select('date, duration_total_s, sleep_score')
      .gte('date', ninetyAgo).order('date'),
    (supabase as any).from('garmin_daily_stats')
      .select('date, hrv_last_night, resting_hr, body_battery_morning, body_battery_high, steps')
      .gte('date', ninetyAgo).order('date'),
    (supabase as any).from('activities')
      .select('start_time, distance_m')
      .gte('start_time', ninetyAgo),
    (supabase as any).from('habits').select('id').eq('active', true),
    (supabase as any).from('habit_completions')
      .select('date, completed')
      .gte('date', ninetyAgo).eq('completed', true),
  ]);

  const totalHabits = (habitsRes.data ?? []).length;

  // km per day
  const kmByDay: Record<string, number> = {};
  for (const a of actsRes.data ?? []) {
    const d = a.start_time.slice(0, 10);
    kmByDay[d] = (kmByDay[d] ?? 0) + (a.distance_m ?? 0) / 1000;
  }

  // habits per day
  const habitsByDay: Record<string, number> = {};
  for (const c of completionsRes.data ?? []) {
    habitsByDay[c.date] = (habitsByDay[c.date] ?? 0) + 1;
  }

  // Build unified day points
  const allDates = Array.from({ length: 90 }, (_, i) =>
    format(subDays(new Date(), 89 - i), 'yyyy-MM-dd')
  );

  const data = allDates.map(date => {
    const sl = (sleepRes.data ?? []).find((r: any) => r.date === date);
    const st = (statsRes.data ?? []).find((r: any) => r.date === date);
    return {
      date,
      sleep_h:     sl?.duration_total_s ? parseFloat((sl.duration_total_s / 3600).toFixed(2)) : null,
      sleep_score: sl?.sleep_score ?? null,
      hrv:         st?.hrv_last_night ?? null,
      rhr:         st?.resting_hr ?? null,
      bb:          st?.body_battery_morning ?? st?.body_battery_high ?? null,
      steps:       st?.steps ?? null,
      km:          parseFloat((kmByDay[date] ?? 0).toFixed(2)),
      habits:      habitsByDay[date] ?? 0,
      total_habits: totalHabits,
    };
  });

  return <StatsClient data={data} />;
}
