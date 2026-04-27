import { subDays, addDays, startOfDay } from 'date-fns';
import { createAdminClient } from '@/lib/supabase/server';
import { getGarminClient } from './client';
import {
  mapDailySummary,
  mapHeartRate,
  mapBodyBattery,
  mapSleep,
  mapActivity,
  formatGarminDate,
} from './mappers';

export type SyncResult = {
  added: { daily_stats: number; sleep: number; activities: number };
  errors: string[];
};

export async function syncGarmin(days = 7): Promise<SyncResult> {
  const supabase = createAdminClient();
  const result: SyncResult = { added: { daily_stats: 0, sleep: 0, activities: 0 }, errors: [] };

  // ── Auth ──────────────────────────────────────────────────────────────────
  let client;
  try {
    client = await getGarminClient();
  } catch (err) {
    throw new Error(`Auth Garmin échouée : ${(err as Error).message}`);
  }

  const endDate = startOfDay(new Date());
  const dates = Array.from({ length: days }, (_, i) =>
    formatGarminDate(subDays(endDate, days - 1 - i))
  );

  // ── getUserInfo une seule fois ────────────────────────────────────────────
  let displayName: string | null = null;
  try {
    const userInfo = await client.getUserInfo();
    displayName = userInfo?.displayName ?? null;
  } catch {
    result.errors.push('getUserInfo indisponible — daily summary désactivé');
  }

  // ── Body Battery (un appel pour toute la plage) ───────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let bodyBatteryData: any[] = [];
  try {
    const bb = await client.getBodyBattery(dates[0], dates[dates.length - 1]);
    bodyBatteryData = Array.isArray(bb) ? bb : [];
  } catch {
    result.errors.push('Body Battery indisponible');
  }

  // ── Activités récentes (un seul appel) ────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let recentActivities: any[] = [];
  try {
    const acts = await client.getActivities(0, Math.min(days * 3, 50));
    recentActivities = Array.isArray(acts) ? acts : [];
  } catch (err) {
    result.errors.push(`Activités : ${(err as Error).message}`);
  }

  // ── Boucle par jour ───────────────────────────────────────────────────────
  for (const date of dates) {
    const statsRow = mapDailySummary({}, date);

    // new Date("YYYY-MM-DD") parse en UTC midnight → en France (UTC+2) = jour précédent à 22h.
    // On force midi heure locale pour rester sur la bonne date quelle que soit la timezone.
    const dateAtNoon = new Date(date + 'T12:00:00');

    // Daily summary optionnel (nécessite displayName)
    if (displayName) {
      try {
        const summary = await client.getDailySummary(displayName, dateAtNoon);
        Object.assign(statsRow, mapDailySummary(summary, date));
      } catch { /* non disponible ce jour */ }
    }

    // FC repos (endpoint indépendant, souvent dispo sur FR55)
    try {
      const hrData = await client.getHeartRate(dateAtNoon);
      const { resting_hr } = mapHeartRate(hrData);
      if (resting_hr !== null) statsRow.resting_hr = resting_hr;
    } catch { /* skip */ }

    // Body Battery depuis le batch
    const bb = mapBodyBattery(bodyBatteryData, date);
    if (bb) Object.assign(statsRow, bb);

    // Upsert si on a au moins une donnée utile
    const hasData = statsRow.steps || statsRow.resting_hr || statsRow.body_battery_high || statsRow.calories_active;
    if (hasData) {
      const { error } = await supabase
        .from('garmin_daily_stats')
        .upsert(statsRow, { onConflict: 'date' });
      if (error) result.errors.push(`daily_stats ${date} : ${error.message}`);
      else result.added.daily_stats++;
    }

    // ── Sommeil ─────────────────────────────────────────────────────────────
    // On stocke sous le calendarDate retourné par Garmin (pas la date demandée).
    // Le dashboard cherche dans les 3 derniers jours pour s'adapter à la convention
    // de datation de chaque montre (réveil vs coucher).
    try {
      const rawSleep = await client.getSleepData(dateAtNoon);
      const sleepRow = mapSleep(rawSleep);
      if (sleepRow) {
        const { error } = await supabase
          .from('garmin_sleep')
          .upsert(sleepRow, { onConflict: 'date' });
        if (error) result.errors.push(`sleep ${date} : ${error.message}`);
        else result.added.sleep++;
      }
    } catch (sleepErr) {
      result.errors.push(`sleep ${date} : ${(sleepErr as Error).message}`);
    }
  }

  // ── Activités ─────────────────────────────────────────────────────────────
  const startDateStr = dates[0];
  // +1 jour de marge : si startTimeGMT est utilisé et que l'activité est tard le soir UTC,
  // la date locale peut dépasser endDateStr d'un jour.
  const endDateStr = formatGarminDate(addDays(endDate, 1));

  for (const rawActivity of recentActivities) {
    try {
      const mapped = mapActivity(rawActivity);
      if (!mapped) continue;
      const actDate = mapped.start_time.substring(0, 10);
      if (actDate < startDateStr || actDate > endDateStr) continue;

      const { error } = await supabase
        .from('activities')
        .upsert(mapped, { onConflict: 'garmin_activity_id' });
      if (error) result.errors.push(`activity ${mapped.garmin_activity_id} : ${error.message}`);
      else result.added.activities++;
    } catch (err) {
      result.errors.push(`activity mapping : ${(err as Error).message}`);
    }
  }

  // ── Log ───────────────────────────────────────────────────────────────────
  const hasRealErrors = result.errors.filter(e => !e.includes('indisponible')).length;
  const status = hasRealErrors === 0 ? 'success' : hasRealErrors < days ? 'partial' : 'error';

  await supabase.from('sync_logs').insert({
    sync_type: 'garmin',
    status,
    records_added: result.added,
    error_message: result.errors.length ? result.errors.slice(0, 5).join('\n') : null,
    started_at: new Date().toISOString(),
    ended_at: new Date().toISOString(),
  });

  return result;
}
