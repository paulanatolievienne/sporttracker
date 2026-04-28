import { NextResponse } from 'next/server';
import { Mistral } from '@mistralai/mistralai';
import { createAdminClient } from '@/lib/supabase/server';
import { subDays, format } from 'date-fns';

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

export async function GET() {
  try {
    const supabase = createAdminClient();
    const today = format(new Date(), 'yyyy-MM-dd');
    const fourteenAgo = format(subDays(new Date(), 13), 'yyyy-MM-dd');

    const threeDaysAgo = format(subDays(new Date(), 3), 'yyyy-MM-dd');

    const [actsRes, statsRes, profileRes] = await Promise.all([
      (supabase as any).from('activities')
        .select('activity_type, start_time, duration_s, distance_m, avg_hr')
        .gte('start_time', fourteenAgo)
        .order('start_time', { ascending: false }),
      (supabase as any).from('garmin_daily_stats')
        .select('hrv_last_night, body_battery_morning, body_battery_high, resting_hr')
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
      ? acts.slice(0, 14).map(fmt).join('\n')
      : 'Aucune activité récente';

    const bb = stats?.body_battery_morning ?? stats?.body_battery_high;
    const recoveryText = [
      stats?.hrv_last_night ? `HRV : ${Math.round(stats.hrv_last_night)} ms` : null,
      bb ? `Body Battery : ${Math.round(bb)}%` : null,
      stats?.resting_hr ? `FC repos : ${stats.resting_hr} bpm` : null,
    ].filter(Boolean).join(', ') || 'Données de récupération non disponibles';

    const name = profile?.prenom ?? 'l\'athlète';
    const objectif = profile?.objectif ?? 'amélioration générale';
    const echeance = profile?.echeance ?? null;

    const { choices } = await mistral.chat.complete({
      model: 'mistral-small-latest',
      messages: [
        {
          role: 'system',
          content: `Tu es le coach de ${name}. Détermine la séance du jour en suivant STRICTEMENT ce cycle :
course_ef → muscu_haut → course_fractionne → muscu_haut → repos → (répéter)

DÉFINITIONS :
- course_ef = course en Endurance Fondamentale (allure confortable, FC basse)
- course_fractionne = course avec intervalles / fractionné (intensité haute)
- muscu_haut = musculation haut du corps uniquement
- repos = jour de récupération, pas de séance

RÈGLE ABSOLUE : regarde la DERNIÈRE activité dans la liste (date la plus récente). La séance d'aujourd'hui est OBLIGATOIREMENT la suivante dans le cycle :
- Si dernière = course (peu importe le type) → aujourd'hui = muscu_haut
- Si dernière = muscu_haut et avant-avant-dernière = course_ef → aujourd'hui = course_fractionne
- Si dernière = muscu_haut et avant-avant-dernière = course_fractionne → aujourd'hui = repos
- Si dernière = repos → aujourd'hui = course_ef
NE JAMAIS faire deux courses ou deux muscu consécutives.

Adapte uniquement la durée/intensité selon la récupération (HRV, Body Battery).
Objectif : ${objectif}${echeance ? ` (échéance : ${echeance})` : ''}.

Retourne UNIQUEMENT un JSON valide :
- session_type : "run_ef" | "run_interval" | "upper_body" | "rest"
- title : string
- duration_min : integer
- intensity : string
- details : string (1-2 phrases concrètes avec allures ou exercices)
- reason : string (1 phrase, mentionne la dernière séance et le cycle)`,
        },
        {
          role: 'user',
          content: `Aujourd'hui : ${today}
Récupération : ${recoveryText}

Activités récentes (les plus récentes en premier) :
${recentActsText}

Quelle est la prochaine séance dans le cycle ?`,
        },
      ],
      maxTokens: 300,
    });

    const raw = choices?.[0]?.message?.content;
    const text = typeof raw === 'string' ? raw.trim() : '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Réponse IA invalide');

    const plan = JSON.parse(jsonMatch[0]);

    const validTypes = ['run_ef', 'run_interval', 'upper_body', 'rest'];
    return NextResponse.json({
      ok: true,
      session_type: validTypes.includes(plan.session_type) ? plan.session_type : 'rest',
      title: typeof plan.title === 'string' ? plan.title.slice(0, 100) : 'Séance du jour',
      duration_min: Number.isFinite(Number(plan.duration_min)) ? Math.round(Number(plan.duration_min)) : null,
      intensity: typeof plan.intensity === 'string' ? plan.intensity.slice(0, 80) : null,
      details: typeof plan.details === 'string' ? plan.details.slice(0, 300) : null,
      reason: typeof plan.reason === 'string' ? plan.reason.slice(0, 200) : null,
    });
  } catch (err) {
    console.error('[training-today]', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
