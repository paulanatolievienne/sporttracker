import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

type MetricRecord = {
  metric_type: string;
  value: number;
  unit: string | null;
  recorded_at: string;
  source_name: string | null;
};

type ActivityRecord = {
  activity_type: string;
  start_time: string;
  duration_s: number | null;
  distance_m: number | null;
  calories: number | null;
  source: 'apple_health';
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const metrics: MetricRecord[] = body.metrics ?? [];
    const activities: ActivityRecord[] = body.activities ?? [];

    const supabase = createAdminClient();
    let added = 0;
    let skipped = 0;
    let activitiesAdded = 0;

    // ── Métriques (upsert par batch de 200) ──────────────────────────────────
    for (let i = 0; i < metrics.length; i += 200) {
      const batch = metrics.slice(i, i + 200).map(m => ({
        ...m,
        source_type: 'apple_health',
      }));

      const { error, count } = await supabase
        .from('health_metrics')
        .upsert(batch, {
          onConflict: 'metric_type,recorded_at,source_name',
          ignoreDuplicates: true,
          count: 'exact',
        });

      if (error) {
        // Ignore duplicate errors, count rest
        if (!error.message.includes('duplicate')) {
          console.error('Batch error:', error.message);
        }
      } else {
        added += count ?? batch.length;
      }
    }

    // Estimation skipped
    skipped = metrics.length - added;

    // ── Activités Apple Health (sans doublon Garmin) ─────────────────────────
    for (const act of activities) {
      const { error } = await supabase
        .from('activities')
        .insert(act)
        .select('id');

      if (error) {
        if (!error.message.includes('duplicate') && !error.message.includes('unique')) {
          console.error('Activity insert error:', error.message);
        }
      } else {
        activitiesAdded++;
      }
    }

    return NextResponse.json({ ok: true, added, skipped, activitiesAdded });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
