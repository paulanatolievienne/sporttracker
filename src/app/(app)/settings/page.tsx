import { createAdminClient } from '@/lib/supabase/server';
import { SettingsClient } from '@/components/settings/SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const supabase = createAdminClient();

  const [habitsRes, settingsRes, profileRes] = await Promise.all([
    (supabase as any)
      .from('habits')
      .select('id, name, icon, color, active, sort_order')
      .order('sort_order'),
    (supabase as any)
      .from('user_settings')
      .select('weekly_km_goal, weekly_sleep_goal_h, daily_calorie_goal, daily_protein_g, daily_carbs_g, daily_fat_g')
      .order('updated_at', { ascending: false }).limit(1).maybeSingle(),
    (supabase as any)
      .from('user_settings')
      .select('coach_profile')
      .order('updated_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const settings = {
    weekly_km_goal:      settingsRes.data?.weekly_km_goal      ?? 50,
    weekly_sleep_goal_h: settingsRes.data?.weekly_sleep_goal_h ?? 56,
    daily_calorie_goal:  settingsRes.data?.daily_calorie_goal  ?? 2500,
    daily_protein_g:     settingsRes.data?.daily_protein_g     ?? 115,
    daily_carbs_g:       settingsRes.data?.daily_carbs_g       ?? 300,
    daily_fat_g:         settingsRes.data?.daily_fat_g         ?? 80,
  };

  return (
    <SettingsClient
      habits={habitsRes.data ?? []}
      settings={settings}
      coachProfile={profileRes.data?.coach_profile ?? null}
    />
  );
}
