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
    const STRENGTH_UPPER = ['strength_training', 'weight_training'];
    const STRENGTH_LOWER = ['cycling', 'leg_press', 'lower_body'];

    const fmt = (a: any) => {
      const date = a.start_time.substring(0, 10);
      const type = RUNNING_TYPES.includes(a.activity_type) ? 'course'
        : STRENGTH_UPPER.includes(a.activity_type) ? 'muscu_haut'
        : STRENGTH_LOWER.includes(a.activity_type) ? 'muscu_bas'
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
          content: `Tu es le coach de ${name}. Ton rôle est de recommander la séance du jour.

Programme cible : alterner course à pied et musculation (haut du corps / bas du corps), avec 1 jour de repos tous les 4 séances. Schéma : course → muscu haut → course → muscu bas → repos → (répéter).

Objectif : ${objectif}${echeance ? ` (échéance : ${echeance})` : ''}.

Analyse les entraînements récents, détermine où ${name} en est dans le cycle, adapte en fonction de la récupération du jour.

Retourne UNIQUEMENT un JSON valide avec ces champs :
- session_type : "run" | "upper_body" | "lower_body" | "rest"
- title : string (ex: "Course Zone 2", "Muscu haut du corps", "Repos actif")
- duration_min : integer (durée suggérée en minutes)
- intensity : string (ex: "Modérée — Zone 2", "Haute — Force maximale", "Légère")
- details : string (1-2 phrases : ce qu'il faut faire concrètement)
- reason : string (1 phrase : pourquoi cette séance aujourd'hui)`,
        },
        {
          role: 'user',
          content: `Aujourd'hui : ${today}
Récupération : ${recoveryText}

Activités récentes (14 derniers jours) :
${recentActsText}

Quelle séance pour aujourd'hui ?`,
        },
      ],
      maxTokens: 300,
    });

    const raw = choices?.[0]?.message?.content;
    const text = typeof raw === 'string' ? raw.trim() : '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Réponse IA invalide');

    const plan = JSON.parse(jsonMatch[0]);

    const validTypes = ['run', 'upper_body', 'lower_body', 'rest'];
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
