// Transforme les réponses de l'API Garmin vers les types de la DB
import type { GarminDailyStat, GarminSleep, Activity, HRPoint } from '@/types/database';
import { format } from 'date-fns';

// ─── Daily Stats ─────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapDailySummary(raw: any, date: string): Omit<GarminDailyStat, 'id' | 'created_at' | 'updated_at'> {
  return {
    date,
    steps: raw?.totalSteps ?? raw?.steps ?? null,
    calories_active: raw?.activeKilocalories ?? raw?.activeCalories ?? null,
    calories_total: raw?.totalKilocalories ?? null,
    distance_m: raw?.totalDistanceMeters ?? null,
    resting_hr: null,     // vient de getHeartRate
    hrv_last_night: null, // vient de getHrvData si dispo
    body_battery_high: null,
    body_battery_low: null,
    body_battery_morning: null,
    stress_avg: raw?.averageStressLevel ?? null,
    stress_max: raw?.maxStressLevel ?? null,
    vo2max: raw?.currentDayRestingCaloriesData?.vo2MaxPreciseValue ?? null,
    weight_kg: null,      // vient de getWeightData
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapHeartRate(raw: any): { resting_hr: number | null } {
  return {
    resting_hr: raw?.restingHeartRate ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapBodyBattery(rawList: any[], date: string): {
  body_battery_high: number | null;
  body_battery_low: number | null;
  body_battery_morning: number | null;
} | null {
  if (!Array.isArray(rawList)) return null;

  const dayEntry = rawList.find(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (e: any) => e.date === date || e.startTimestampLocal?.startsWith(date)
  );
  if (!dayEntry) return null;

  const values: number[] = (dayEntry.bodyBatteryStatList ?? [])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((s: any) => s.bodyBatteryLevel)
    .filter((v: unknown): v is number => typeof v === 'number');

  if (!values.length) return null;

  return {
    body_battery_high: Math.max(...values),
    body_battery_low: Math.min(...values),
    body_battery_morning: values[0] ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapStress(raw: any): { stress_avg: number | null; stress_max: number | null } {
  return {
    stress_avg: raw?.avgStressLevel ?? null,
    stress_max: raw?.maxStressLevel ?? null,
  };
}

// ─── Sommeil ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapSleep(raw: any): Omit<GarminSleep, 'id' | 'created_at' | 'updated_at'> | null {
  const dto = raw?.dailySleepDTO ?? raw;
  if (!dto || !dto.calendarDate) return null;

  const deepS  = dto.deepSleepSeconds  ?? null;
  const lightS = dto.lightSleepSeconds ?? null;
  const remS   = dto.remSleepSeconds   ?? null;
  const awakeS = dto.awakeSleepSeconds ?? null;

  // sleepTimeSeconds absent sur certains modèles → calculé depuis les phases
  const computedTotal =
    deepS != null || lightS != null || remS != null
      ? ((deepS ?? 0) + (lightS ?? 0) + (remS ?? 0))
      : null;

  // Fallback timestamps (ms epoch → secondes)
  const tsStart = dto.sleepStartTimestampGMT ?? null;
  const tsEnd   = dto.sleepEndTimestampGMT   ?? null;
  const tsTotal = tsStart && tsEnd ? Math.round((tsEnd - tsStart) / 1000) : null;

  const totalS = dto.sleepTimeSeconds ?? computedTotal ?? tsTotal;

  // start/end : préférer champ string, sinon convertir timestamp
  const sleepStart = dto.startGMT
    ?? (tsStart ? new Date(tsStart).toISOString() : null);
  const sleepEnd = dto.endGMT
    ?? (tsEnd ? new Date(tsEnd).toISOString() : null);

  return {
    date: dto.calendarDate,
    sleep_start: sleepStart,
    sleep_end: sleepEnd,
    duration_total_s: totalS ?? null,
    duration_deep_s: deepS,
    duration_light_s: lightS,
    duration_rem_s: remS,
    duration_awake_s: awakeS,
    sleep_score: dto.sleepScores?.overall?.value ?? dto.sleepScore ?? null,
  };
}

// ─── Activités ───────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapActivity(raw: any): Omit<Activity, 'id' | 'created_at'> | null {
  if (!raw?.activityId) return null;
  const startTime = raw.startTimeLocal ?? raw.startTimeGMT;
  if (!startTime) return null;

  const distanceM = raw.distance ?? null;
  const durationS = raw.duration ? Math.round(raw.duration) : null;

  // Allure en s/km depuis la vitesse moyenne (m/s)
  let avgPaceSPerKm: number | null = null;
  if (raw.averageSpeed && raw.averageSpeed > 0) {
    avgPaceSPerKm = Math.round(1000 / raw.averageSpeed);
  }

  // Stream FC seconde par seconde si disponible dans raw
  let hrStream: HRPoint[] | null = null;
  if (Array.isArray(raw.heartRateValues)) {
    const mapped: HRPoint[] = raw.heartRateValues
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((v: any, i: number) => ({ t: i, hr: v }))
      .filter((p: HRPoint) => p.hr !== null && p.hr > 0);
    hrStream = mapped.length ? mapped : null;
  }

  return {
    garmin_activity_id: Number(raw.activityId),
    activity_type: raw.activityType?.typeKey ?? 'unknown',
    start_time: startTime,
    duration_s: durationS,
    distance_m: distanceM,
    avg_pace_s_per_km: avgPaceSPerKm,
    avg_hr: raw.averageHR ?? null,
    max_hr: raw.maxHR ?? null,
    calories: raw.calories ?? null,
    elevation_gain_m: raw.elevationGain ?? null,
    training_effect_aerobic: raw.aerobicTrainingEffect ?? null,
    training_effect_anaerobic: raw.anaerobicTrainingEffect ?? null,
    hr_stream: hrStream,
    laps: raw.splitSummaries ?? null,
    source: 'garmin',
    raw_data: { activityId: raw.activityId, activityName: raw.activityName },
  };
}

export function formatGarminDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}
