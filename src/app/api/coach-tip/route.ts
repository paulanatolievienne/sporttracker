import { NextResponse } from 'next/server';
import { Mistral } from '@mistralai/mistralai';
import { createAdminClient } from '@/lib/supabase/server';
import { subDays, format } from 'date-fns';

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

export async function GET() {
  try {
    const supabase = createAdminClient();
    const today = format(new Date(), 'yyyy-MM-dd');
    const sevenAgo = format(subDays(new Date(), 6), 'yyyy-MM-dd');
    const thirtyAgo = format(subDays(new Date(), 29), 'yyyy-MM-dd');

    const [sleepRes, statsRes, acts7Res, sleep30Res, stats30Res, deepWorkRes, profileRes] =
      await Promise.all([
        (supabase as any).from('garmin_sleep')
          .select('duration_total_s, sleep_score, duration_deep_s, duration_rem_s')
          .gte('date', format(subDays(new Date(), 3), 'yyyy-MM-dd'))
          .not('duration_total_s', 'is', null)
          .order('date', { ascending: false }).order('id', { ascending: false }).limit(1).maybeSingle(),
        (supabase as any).from('garmin_daily_stats')
          .select('hrv_last_night, resting_hr, body_battery_morning, body_battery_high, steps')
          .eq('date', today).maybeSingle(),
        (supabase as any).from('activities')
          .select('activity_type, distance_m, duration_s')
          .gte('start_time', sevenAgo),
        (supabase as any).from('garmin_sleep')
          .select('duration_total_s, sleep_score')
          .gte('date', thirtyAgo),
        (supabase as any).from('garmin_daily_stats')
          .select('hrv_last_night')
          .gte('date', thirtyAgo),
        (supabase as any).from('daily_logs')
          .select('deep_work_min').eq('date', today).maybeSingle(),
        (supabase as any).from('user_settings')
          .select('coach_profile')
          .order('updated_at', { ascending: false }).limit(1).maybeSingle(),
      ]);

    const avg = (arr: number[]) =>
      arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;

    const sleep = sleepRes.data;
    const stats = statsRes.data;
    const acts7 = acts7Res.data ?? [];
    const sleep30 = sleep30Res.data ?? [];
    const stats30 = stats30Res.data ?? [];
    const profile = profileRes.data?.coach_profile;

    const RUNNING_TYPES = ['running', 'trail_running', 'treadmill_running', 'indoor_running', 'track_running'];
    const sleepH = sleep?.duration_total_s ? (sleep.duration_total_s / 3600).toFixed(1) : null;
    const bb = stats?.body_battery_morning ?? stats?.body_battery_high;
    const week7km = acts7
      .filter((a: any) => RUNNING_TYPES.includes(a.activity_type))
      .reduce((s: number, a: any) => s + (a.distance_m ?? 0) / 1000, 0)
      .toFixed(1);
    const avg30hrv = avg(stats30.map((r: any) => r.hrv_last_night).filter(Boolean));
    const avg30sleep = avg(
      sleep30.map((r: any) => r.duration_total_s ? r.duration_total_s / 3600 : 0).filter(Boolean).map(Math.round)
    );
    const deepWork = deepWorkRes.data?.deep_work_min ?? 0;

    const name = profile?.prenom ?? 'l\'athlète';
    const objectif = profile?.objectif ?? null;
    const echeance = profile?.echeance ?? null;

    const context = [
      `Athlète : ${name}${objectif ? `, objectif : ${objectif}` : ''}${echeance ? `, échéance : ${echeance}` : ''}`,
      `Sommeil : ${sleepH ? `${sleepH}h (score ${sleep?.sleep_score ?? '?'}/100)` : 'non dispo'}${sleep?.duration_deep_s ? `, profond ${Math.round(sleep.duration_deep_s / 60)}min` : ''}${sleep?.duration_rem_s ? `, REM ${Math.round(sleep.duration_rem_s / 60)}min` : ''}`,
      `HRV : ${stats?.hrv_last_night ? `${Math.round(stats.hrv_last_night)} ms` : 'non dispo'}${avg30hrv ? ` (moy 30j : ${avg30hrv} ms)` : ''}`,
      `Body Battery matin : ${bb ? `${Math.round(bb)}%` : 'non dispo'}`,
      `FC repos : ${stats?.resting_hr ?? 'non dispo'}`,
      `Course 7j : ${week7km} km`,
      `Sommeil moy 30j : ${avg30sleep ? `${avg30sleep}h` : 'non dispo'}`,
      `Deep Work aujourd'hui : ${deepWork > 0 ? `${Math.floor(deepWork / 60)}h${deepWork % 60 > 0 ? `${deepWork % 60}min` : ''}` : 'non renseigné'}`,
    ].join('\n');

    const { choices } = await mistral.chat.complete({
      model: 'mistral-small-latest',
      messages: [
        {
          role: 'system',
          content: `Tu es le coach sportif et wellness personnel de ${name}. Tu analyses ses données biométriques du jour et donnes une recommandation concrète en 2-3 phrases maximum. Tu tutoies ${name}, tu es direct et motivant. Pas de formule de politesse. Pas de "Bonjour". Va droit au but : sommeil, récupération, entraînement, nutrition ou focus selon ce qui est le plus urgent aujourd'hui.`,
        },
        {
          role: 'user',
          content: `Voici les données d'aujourd'hui (${today}) :\n${context}\n\nDonne une recommandation personnalisée en 2-3 phrases.`,
        },
      ],
      maxTokens: 200,
    });

    const tip = choices?.[0]?.message?.content;
    const tipText = typeof tip === 'string' ? tip.trim() : null;

    return NextResponse.json({ tip: tipText ?? 'Données insuffisantes pour une recommandation aujourd\'hui.' });
  } catch (err) {
    console.error('[coach-tip]', err);
    return NextResponse.json({ tip: null }, { status: 500 });
  }
}
