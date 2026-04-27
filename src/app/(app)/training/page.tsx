import { createAdminClient } from '@/lib/supabase/server';
import { TrainingClient } from '@/components/training/TrainingClient';

export const dynamic = 'force-dynamic';

export default async function TrainingPage() {
  const supabase = createAdminClient();

  const { data } = await (supabase as any)
    .from('activities')
    .select('id, activity_type, start_time, duration_s, distance_m, avg_hr, calories, elevation_gain_m')
    .order('start_time', { ascending: false })
    .limit(500);

  return <TrainingClient activities={data ?? []} />;
}
