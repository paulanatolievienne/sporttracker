import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { subDays, format, startOfWeek } from 'date-fns';

export async function GET() {
  const supabase = createAdminClient();
  const today = format(new Date(), 'yyyy-MM-dd');
  const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd');
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const thirtyDaysAgo = format(subDays(new Date(), 30), 'yyyy-MM-dd');

  const [sleepRes, statsRes, weekActivitiesRes, last30SleepRes, last30StatsRes, recentActivitiesRes] =
    await Promise.all([
      // Sommeil d'hier (nuit dernière)
      supabase.from('garmin_sleep').select('*').eq('date', today).maybeSingle(),
      // Stats du jour
      supabase.from('garmin_daily_stats').select('*').eq('date', today).maybeSingle(),
      // Séances de la semaine
      supabase.from('activities').select('duration_s, distance_m, activity_type, start_time, calories')
        .gte('start_time', weekStart).order('start_time', { ascending: false }),
      // 30 derniers jours de sommeil (pour moyennes)
      supabase.from('garmin_sleep').select('duration_total_s, sleep_score, date')
        .gte('date', thirtyDaysAgo).order('date', { ascending: false }),
      // 30 derniers jours de stats (pour moyennes)
      supabase.from('garmin_daily_stats').select('resting_hr, hrv_last_night, body_battery_morning, body_battery_high, steps, date')
        .gte('date', thirtyDaysAgo).order('date', { ascending: false }),
      // 5 dernières séances
      supabase.from('activities').select('*').order('start_time', { ascending: false }).limit(5),
    ]);

  // Moyenne 30j
  const sleep30 = last30SleepRes.data ?? [];
  const stats30 = last30StatsRes.data ?? [];

  const avg30 = {
    sleep_h: sleep30.length
      ? sleep30.reduce((s, r) => s + (r.duration_total_s ?? 0), 0) / sleep30.length / 3600
      : null,
    resting_hr: stats30.filter(r => r.resting_hr).length
      ? stats30.reduce((s, r) => s + (r.resting_hr ?? 0), 0) / stats30.filter(r => r.resting_hr).length
      : null,
    hrv: stats30.filter(r => r.hrv_last_night).length
      ? stats30.reduce((s, r) => s + (r.hrv_last_night ?? 0), 0) / stats30.filter(r => r.hrv_last_night).length
      : null,
    body_battery: stats30.filter(r => r.body_battery_morning).length
      ? stats30.reduce((s, r) => s + (r.body_battery_morning ?? 0), 0) / stats30.filter(r => r.body_battery_morning).length
      : null,
  };

  // Totaux semaine
  const weekActivities = weekActivitiesRes.data ?? [];
  const weekStats = {
    total_km: weekActivities.reduce((s, a) => s + (a.distance_m ?? 0), 0) / 1000,
    total_duration_s: weekActivities.reduce((s, a) => s + (a.duration_s ?? 0), 0),
    session_count: weekActivities.length,
  };

  // Essaie aussi les données d'hier pour le sommeil si aujourd'hui vide
  const sleep = sleepRes.data ?? (
    await supabase.from('garmin_sleep').select('*').eq('date', yesterday).maybeSingle()
  ).data;

  return NextResponse.json({
    today,
    sleep,
    stats: statsRes.data,
    weekActivities,
    weekStats,
    recentActivities: recentActivitiesRes.data ?? [],
    avg30,
    syncedDays: sleep30.length,
  });
}
