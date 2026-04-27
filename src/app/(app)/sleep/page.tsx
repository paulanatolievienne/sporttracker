import { createAdminClient } from '@/lib/supabase/server';
import { SleepClient } from '@/components/sleep/SleepClient';
import { subDays, format } from 'date-fns';

export const dynamic = 'force-dynamic';

export default async function SleepPage() {
  const supabase = createAdminClient();
  const today = format(new Date(), 'yyyy-MM-dd');
  const sixtyAgo = format(subDays(new Date(), 59), 'yyyy-MM-dd');

  const [sleepRes, statsRes] = await Promise.all([
    (supabase as any)
      .from('garmin_sleep')
      .select('date, duration_total_s, duration_deep_s, duration_rem_s, sleep_score')
      .gte('date', sixtyAgo)
      .order('date', { ascending: false }),
    (supabase as any)
      .from('garmin_daily_stats')
      .select('date, hrv_last_night, resting_hr, body_battery_morning, body_battery_high')
      .gte('date', sixtyAgo)
      .order('date', { ascending: false }),
  ]);

  return (
    <SleepClient
      sleepData={sleepRes.data ?? []}
      statsData={statsRes.data ?? []}
      today={today}
    />
  );
}
