import { createAdminClient } from '@/lib/supabase/server';
import { WeightClient } from '@/components/weight/WeightClient';
import { subDays, format } from 'date-fns';

export const dynamic = 'force-dynamic';

export default async function WeightPage() {
  const supabase = createAdminClient();
  const ninetyAgo = format(subDays(new Date(), 89), 'yyyy-MM-dd');

  const [logsRes, settingsRes] = await Promise.all([
    (supabase as any)
      .from('weight_logs')
      .select('id, date, weight_kg')
      .gte('date', ninetyAgo)
      .order('date', { ascending: true }),
    (supabase as any)
      .from('user_settings')
      .select('coach_profile')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const logs: Array<{ id: string; date: string; weight_kg: number }> = logsRes.data ?? [];

  const coachProfile = settingsRes.data?.coach_profile ?? null;
  const profileWeight: number | null = coachProfile?.poids
    ? parseFloat(coachProfile.poids)
    : null;

  const currentWeight: number | null =
    logs.length > 0 ? logs[logs.length - 1].weight_kg : profileWeight;

  const previousWeight: number | null =
    logs.length > 1 ? logs[logs.length - 2].weight_kg : null;

  const trend =
    currentWeight !== null && previousWeight !== null
      ? currentWeight - previousWeight
      : null;

  const trendLabel =
    trend !== null
      ? trend > 0
        ? `+${trend.toFixed(1)} kg vs entrée précédente`
        : trend < 0
        ? `${trend.toFixed(1)} kg vs entrée précédente`
        : 'Stable vs entrée précédente'
      : null;

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Poids</h1>
        <p className="text-sm text-text-secondary mt-1">
          {currentWeight !== null ? (
            <>
              {currentWeight.toFixed(1)} kg
              {trendLabel && (
                <span
                  className={
                    trend! > 0
                      ? 'text-red-400 ml-2'
                      : trend! < 0
                      ? 'text-green-400 ml-2'
                      : 'text-text-muted ml-2'
                  }
                >
                  · {trendLabel}
                </span>
              )}
            </>
          ) : (
            'Suivi de ton évolution de poids'
          )}
        </p>
      </div>
      <WeightClient logs={logs} initialWeight={currentWeight} />
    </div>
  );
}
