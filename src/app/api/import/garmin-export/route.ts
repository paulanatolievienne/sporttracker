import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { createAdminClient } from '@/lib/supabase/server';

const EXPORT_PATH = process.env.GARMIN_EXPORT_PATH ?? '';

type UDSEntry = {
  calendarDate?: string;
  totalKilocalories?: number;
  activeKilocalories?: number;
  totalSteps?: number;
  totalDistanceMeters?: number;
  restingHeartRate?: number;
  currentDayRestingHeartRate?: number;
};

type SleepEntry = {
  calendarDate?: string;
  sleepStartTimestampGMT?: string;
  sleepEndTimestampGMT?: string;
  deepSleepSeconds?: number;
  lightSleepSeconds?: number;
  remSleepSeconds?: number;
  awakeSleepSeconds?: number;
};

type ActivityEntry = {
  activityId?: number;
  activityType?: string;
  beginTimestamp?: number;
  duration?: number;
  distance?: number;
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  elevationGain?: number;
};

type VO2MaxEntry = {
  calendarDate?: string;
  vo2MaxValue?: number;
};

function listFiles(dir: string, match: (f: string) => boolean): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(match).map(f => path.join(dir, f));
}

async function batchUpsert(
  supabase: ReturnType<typeof createAdminClient>,
  table: string,
  rows: object[],
  onConflict: string,
  size = 500,
): Promise<number> {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += size) {
    const { error } = await (supabase as any).from(table).upsert(
      rows.slice(i, i + size),
      { onConflict, ignoreDuplicates: true },
    );
    if (!error) inserted += Math.min(size, rows.length - i);
  }
  return inserted;
}

export async function POST() {
  if (!EXPORT_PATH) {
    return NextResponse.json({ ok: false, error: 'GARMIN_EXPORT_PATH non configuré' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const started_at = new Date().toISOString();
  const counts = { uds: 0, sleep: 0, activities: 0, vo2max: 0 };

  try {
    // ── 1. Daily stats (UDS) ─────────────────────────────────────────────────
    const udsDir = path.join(EXPORT_PATH, 'DI_CONNECT', 'DI-Connect-Aggregator');
    const udsFiles = listFiles(udsDir, f => f.startsWith('UDSFile_') && f.endsWith('.json'));

    const udsRows: object[] = [];
    for (const file of udsFiles) {
      let entries: UDSEntry[];
      try { entries = JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { continue; }
      for (const d of entries) {
        if (!d.calendarDate) continue;
        udsRows.push({
          date: d.calendarDate,
          steps: d.totalSteps ?? null,
          calories_active: d.activeKilocalories != null ? Math.round(d.activeKilocalories) : null,
          calories_total: d.totalKilocalories != null ? Math.round(d.totalKilocalories) : null,
          distance_m: d.totalDistanceMeters ?? null,
          resting_hr: d.currentDayRestingHeartRate ?? d.restingHeartRate ?? null,
        });
      }
    }
    counts.uds = await batchUpsert(supabase, 'garmin_daily_stats', udsRows, 'date');

    // ── 2. Sleep ─────────────────────────────────────────────────────────────
    const sleepDir = path.join(EXPORT_PATH, 'DI_CONNECT', 'DI-Connect-Wellness');
    const sleepFiles = listFiles(sleepDir, f => f.endsWith('_sleepData.json'));

    const sleepRows: object[] = [];
    for (const file of sleepFiles) {
      let entries: SleepEntry[];
      try { entries = JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { continue; }
      for (const d of entries) {
        if (!d.calendarDate) continue;
        const deep = d.deepSleepSeconds ?? 0;
        const light = d.lightSleepSeconds ?? 0;
        const rem = d.remSleepSeconds ?? 0;
        const awake = d.awakeSleepSeconds ?? 0;
        if (deep + light + rem === 0) continue;

        sleepRows.push({
          date: d.calendarDate,
          sleep_start: d.sleepStartTimestampGMT ? d.sleepStartTimestampGMT + 'Z' : null,
          sleep_end: d.sleepEndTimestampGMT ? d.sleepEndTimestampGMT + 'Z' : null,
          duration_total_s: deep + light + rem + awake || null,
          duration_deep_s: deep || null,
          duration_light_s: light || null,
          duration_rem_s: rem || null,
          duration_awake_s: awake || null,
        });
      }
    }
    counts.sleep = await batchUpsert(supabase, 'garmin_sleep', sleepRows, 'date');

    // ── 3. Activities ────────────────────────────────────────────────────────
    const fitnessDir = path.join(EXPORT_PATH, 'DI_CONNECT', 'DI-Connect-Fitness');
    const actFiles = listFiles(fitnessDir, f => f.endsWith('_summarizedActivities.json'));
    const actFile = actFiles[0] ?? '';

    if (actFile && fs.existsSync(actFile)) {
      let raw: Array<{ summarizedActivitiesExport: ActivityEntry[] }>;
      try { raw = JSON.parse(fs.readFileSync(actFile, 'utf-8')); } catch { raw = []; }
      const activities = raw[0]?.summarizedActivitiesExport ?? [];

      const actMap = new Map<number, object>();
      for (const a of activities) {
        if (!a.beginTimestamp || !a.activityType || !a.activityId) continue;
        const duration_s = a.duration ? Math.round(a.duration / 1000) : null;
        const distance_m = a.distance ? Math.round(a.distance / 100) : null;
        const avg_pace_s_per_km =
          duration_s && distance_m && distance_m > 0
            ? Math.round(duration_s / (distance_m / 1000))
            : null;

        actMap.set(Number(a.activityId), {
          garmin_activity_id: Number(a.activityId),
          activity_type: a.activityType.toLowerCase(),
          start_time: new Date(a.beginTimestamp).toISOString(),
          duration_s,
          distance_m,
          avg_pace_s_per_km,
          avg_hr: a.avgHr ? Math.round(a.avgHr) : null,
          max_hr: a.maxHr ? Math.round(a.maxHr) : null,
          calories: a.calories ? Math.round(a.calories) : null,
          elevation_gain_m: a.elevationGain ?? null,
          source: 'garmin',
        });
      }
      counts.activities = await batchUpsert(
        supabase, 'activities', [...actMap.values()], 'garmin_activity_id', 200,
      );
    }

    // ── 4. VO2max → update existing garmin_daily_stats rows ─────────────────
    const metricsDir = path.join(EXPORT_PATH, 'DI_CONNECT', 'DI-Connect-Metrics');
    const metricsFiles = listFiles(metricsDir, f => f.startsWith('MetricsMaxMetData_') && f.endsWith('.json'));

    const vo2ByDate = new Map<string, number>();
    for (const file of metricsFiles) {
      let entries: VO2MaxEntry[];
      try { entries = JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { continue; }
      for (const d of entries) {
        if (d.calendarDate && d.vo2MaxValue != null) {
          vo2ByDate.set(d.calendarDate, d.vo2MaxValue);
        }
      }
    }
    for (const [date, vo2max] of vo2ByDate) {
      const { error } = await (supabase as any)
        .from('garmin_daily_stats')
        .update({ vo2max })
        .eq('date', date);
      if (!error) counts.vo2max++;
    }

    await (supabase as any).from('sync_logs').insert({
      sync_type: 'garmin_export',
      status: 'success',
      records_added: counts,
      ended_at: new Date().toISOString(),
      started_at,
    });

    return NextResponse.json({ ok: true, ...counts });
  } catch (err) {
    await (supabase as any).from('sync_logs').insert({
      sync_type: 'garmin_export',
      status: 'error',
      error_message: (err as Error).message,
      ended_at: new Date().toISOString(),
      started_at,
    });
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
