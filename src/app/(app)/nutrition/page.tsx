import { createAdminClient } from '@/lib/supabase/server';
import { NutritionClient } from '@/components/nutrition/NutritionClient';
import { format } from 'date-fns';

export const dynamic = 'force-dynamic';

export default async function NutritionPage() {
  const supabase = createAdminClient();
  const today = format(new Date(), 'yyyy-MM-dd');

  const [logsRes, settingsRes] = await Promise.all([
    (supabase as any)
      .from('nutrition_logs')
      .select('*')
      .gte('logged_at', `${today}T00:00:00.000Z`)
      .lt('logged_at', `${today}T23:59:59.999Z`)
      .order('logged_at', { ascending: true }),
    (supabase as any)
      .from('user_settings')
      .select('daily_calorie_goal, daily_protein_g, daily_carbs_g, daily_fat_g')
      .order('updated_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const settings = {
    daily_calorie_goal: settingsRes.data?.daily_calorie_goal ?? 2500,
    daily_protein_g:    settingsRes.data?.daily_protein_g    ?? 115,
    daily_carbs_g:      settingsRes.data?.daily_carbs_g      ?? 300,
    daily_fat_g:        settingsRes.data?.daily_fat_g        ?? 80,
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Nutrition</h1>
        <p className="text-sm text-text-secondary mt-1">
          Suivi des repas et macros · objectif {settings.daily_calorie_goal} kcal/jour
        </p>
      </div>
      <NutritionClient
        initialLogs={logsRes.data ?? []}
        settings={settings}
        initialDate={today}
      />
    </div>
  );
}
