import { NextResponse } from 'next/server';
import { Mistral } from '@mistralai/mistralai';
import { createAdminClient } from '@/lib/supabase/server';
import { createCalendarEvent, isConnected } from '@/lib/google/calendar';
import { subDays, format, addDays } from 'date-fns';

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

const COLORS: Record<string, string> = {
  run_ef: '7',        // Peacock blue (endurance fondamentale)
  run_interval: '9',  // Blueberry (fractionné, plus intense)
  upper_body: '2',    // Sage green
  rest: '8',          // Graphite
};

const LABELS: Record<string, string> = {
  run_ef: '🏃 Course EF',
  run_interval: '⚡ Course Fractionné',
  upper_body: '💪 Muscu haut',
  rest: '😴 Repos',
};

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const connected = await isConnected();
    if (!connected) {
      return NextResponse.json({ ok: false, error: 'Google Calendar non connecté' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const today = format(new Date(), 'yyyy-MM-dd');
    const fourteenAgo = format(subDays(new Date(), 13), 'yyyy-MM-dd');
    const threeDaysAgo = format(subDays(new Date(), 3), 'yyyy-MM-dd');

    const [actsRes, statsRes, profileRes] = await Promise.all([
      (supabase as any).from('activities')
        .select('activity_type, start_time, duration_s, distance_m')
        .gte('start_time', fourteenAgo)
        .order('start_time', { ascending: false }),
      (supabase as any).from('garmin_daily_stats')
        .select('hrv_last_night, body_battery_morning, resting_hr')
        .gte('date', threeDaysAgo).order('date', { ascending: false }).limit(1).maybeSingle(),
      (supabase as any).from('user_settings')
        .select('coach_profile')
        .order('updated_at', { ascending: false }).limit(1).maybeSingle(),
    ]);

    const acts = actsRes.data ?? [];
    const stats = statsRes.data;
    const profile = profileRes.data?.coach_profile;

    const RUNNING_TYPES = ['running', 'trail_running', 'treadmill_running', 'indoor_running', 'track_running'];
    const STRENGTH_UPPER = ['strength_training', 'weight_training', 'functional_training', 'gym_activities', 'fitness_equipment', 'bouldering', 'indoor_climbing'];

    const fmt = (a: any) => {
      const date = a.start_time.substring(0, 10);
      const type = RUNNING_TYPES.includes(a.activity_type) ? 'course'
        : STRENGTH_UPPER.includes(a.activity_type) ? 'muscu_haut'
        : a.activity_type;
      const km = a.distance_m ? ` ${(a.distance_m / 1000).toFixed(1)}km` : '';
      const dur = a.duration_s ? ` ${Math.round(a.duration_s / 60)}min` : '';
      return `${date} : ${type}${km}${dur}`;
    };

    const recentActsText = acts.length > 0
      ? acts.slice(0, 10).map(fmt).join('\n')
      : 'Aucune activité récente';

    const bb = stats?.body_battery_morning;
    const recoveryText = [
      stats?.hrv_last_night ? `HRV : ${Math.round(stats.hrv_last_night)} ms` : null,
      bb ? `Body Battery : ${Math.round(bb)}%` : null,
      stats?.resting_hr ? `FC repos : ${stats.resting_hr} bpm` : null,
    ].filter(Boolean).join(', ') || 'Données non disponibles';

    const objectif = profile?.objectif ?? 'amélioration générale';
    const echeance = profile?.echeance ?? null;

    const { choices } = await mistral.chat.complete({
      model: 'mistral-small-latest',
      messages: [
        {
          role: 'system',
          content: `Tu es coach sportif. Génère un plan d'entraînement pour les 7 prochains jours (demain inclus) en suivant STRICTEMENT ce cycle :
course_ef → muscu_haut → course_fractionne → muscu_haut → repos → (répéter)

DÉFINITIONS :
- course_ef = course en Endurance Fondamentale (FC basse, allure confortable, 45-70min)
- course_fractionne = course avec intervalles / fractionné (intensité haute, 35-50min)
- muscu_haut = musculation haut du corps uniquement (pas de jambes, 45-60min)
- repos = récupération, pas de séance

RÈGLES ABSOLUES :
- Respecter l'ordre du cycle depuis la dernière activité connue.
- Ne jamais placer deux courses ou deux muscu consécutives.
- repos = 1 jour sur 5 uniquement.
- Adapte durée/intensité à la récupération (HRV, Body Battery).
- Objectif : ${objectif}${echeance ? ` (échéance : ${echeance})` : ''}.

Retourne UNIQUEMENT un tableau JSON de 7 objets :
[{"day_offset": 1, "session_type": "run_ef"|"run_interval"|"upper_body"|"rest", "title": string, "duration_min": integer, "start_hour": integer (7-20), "intensity": string, "details": string}]`,
        },
        {
          role: 'user',
          content: `Aujourd'hui : ${today}
Récupération : ${recoveryText}

Activités récentes (les plus récentes en premier) :
${recentActsText}

Génère le plan des 7 prochains jours.`,
        },
      ],
      maxTokens: 800,
    });

    const raw = choices?.[0]?.message?.content;
    const text = typeof raw === 'string' ? raw.trim() : '';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('Réponse IA invalide');

    const plan: any[] = JSON.parse(jsonMatch[0]);
    const validTypes = ['run_ef', 'run_interval', 'upper_body', 'rest'];
    const tz = 'Europe/Paris';

    const created: string[] = [];
    for (const session of plan) {
      if (!validTypes.includes(session.session_type)) continue;
      const offset = Math.max(1, Math.min(7, Number(session.day_offset) || 1));
      const sessionDate = addDays(new Date(), offset);
      const dateStr = format(sessionDate, 'yyyy-MM-dd');
      const startHour = Math.max(6, Math.min(20, Number(session.start_hour) || 7));
      const durationMin = Math.max(15, Math.min(180, Number(session.duration_min) || 45));
      const endHour = Math.floor((startHour * 60 + durationMin) / 60);
      const endMin = (startHour * 60 + durationMin) % 60;

      const label = LABELS[session.session_type] ?? session.session_type;
      const title = typeof session.title === 'string' ? session.title : label;

      const description = [
        session.intensity ? `Intensité : ${session.intensity}` : null,
        session.details ?? null,
        '— Planifié par Sport Tracker Coach IA',
      ].filter(Boolean).join('\n');

      const event = await createCalendarEvent({
        summary: title,
        description,
        start: { dateTime: `${dateStr}T${String(startHour).padStart(2, '0')}:00:00`, timeZone: tz },
        end: { dateTime: `${dateStr}T${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}:00`, timeZone: tz },
        colorId: COLORS[session.session_type] ?? '8',
      });

      if (event?.id) created.push(event.id);
    }

    return NextResponse.json({ ok: true, created: created.length, plan });
  } catch (err) {
    console.error('[calendar/plan]', err);
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
