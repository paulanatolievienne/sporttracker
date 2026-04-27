import { NextRequest } from 'next/server';
import { Mistral } from '@mistralai/mistralai';
import { createAdminClient } from '@/lib/supabase/server';
import { subDays, format } from 'date-fns';

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

async function buildHealthContext(): Promise<string> {
  try {
  const supabase = createAdminClient();
  const today = format(new Date(), 'yyyy-MM-dd');
  const sevenAgo = format(subDays(new Date(), 6), 'yyyy-MM-dd');
  const thirtyAgo = format(subDays(new Date(), 29), 'yyyy-MM-dd');

  const threeDaysAgo = format(subDays(new Date(), 3), 'yyyy-MM-dd');

  const [sleepTodayRes, statsTodayRes, acts7Res, habits7Res, sleep30Res, stats30Res, habitsRes, deepWorkRes] =
    await Promise.all([
      (supabase as any).from('garmin_sleep')
        .select('duration_total_s, sleep_score, duration_deep_s, duration_rem_s')
        .gte('date', threeDaysAgo).not('duration_total_s', 'is', null)
        .order('date', { ascending: false }).order('id', { ascending: false }).limit(1).maybeSingle(),
      (supabase as any).from('garmin_daily_stats')
        .select('hrv_last_night, resting_hr, body_battery_morning, body_battery_high, steps, vo2max')
        .eq('date', today).maybeSingle(),
      (supabase as any).from('activities')
        .select('activity_type, distance_m, duration_s, avg_hr, calories')
        .gte('start_time', sevenAgo),
      (supabase as any).from('habit_completions')
        .select('date, completed')
        .gte('date', sevenAgo).eq('completed', true),
      (supabase as any).from('garmin_sleep')
        .select('duration_total_s, sleep_score')
        .gte('date', thirtyAgo),
      (supabase as any).from('garmin_daily_stats')
        .select('hrv_last_night, resting_hr, body_battery_morning')
        .gte('date', thirtyAgo),
      (supabase as any).from('habits').select('id').eq('active', true),
      (supabase as any).from('daily_logs').select('deep_work_min').eq('date', today).maybeSingle(),
    ]);

  const avg = (arr: number[]) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;

  const sleep = sleepTodayRes.data;
  const stats = statsTodayRes.data;
  const acts7 = acts7Res.data ?? [];
  const sleep30 = sleep30Res.data ?? [];
  const stats30 = stats30Res.data ?? [];
  const totalHabits = (habitsRes.data ?? []).length;

  const sleepH = sleep?.duration_total_s ? (sleep.duration_total_s / 3600).toFixed(1) : null;
  const bb = stats?.body_battery_morning ?? stats?.body_battery_high;
  const RUNNING_TYPES = ['running', 'trail_running', 'treadmill_running', 'indoor_running', 'track_running'];
  const week7km = acts7.filter((a: any) => RUNNING_TYPES.includes(a.activity_type)).reduce((s: number, a: any) => s + (a.distance_m ?? 0) / 1000, 0).toFixed(1);
  const sessions7 = acts7.length;
  const habitsByDay: Record<string, number> = {};
  for (const c of habits7Res.data ?? []) {
    habitsByDay[c.date] = (habitsByDay[c.date] ?? 0) + 1;
  }
  const avgHabits7 = totalHabits > 0
    ? (Object.values(habitsByDay).reduce((a, b) => a + b, 0) / 7).toFixed(1)
    : null;

  const avg30sleep = avg(sleep30.map((r: any) => r.duration_total_s ? r.duration_total_s / 3600 : 0).filter(Boolean).map(Math.round));
  const avg30hrv = avg(stats30.map((r: any) => r.hrv_last_night).filter(Boolean));
  const avg30rhr = avg(stats30.map((r: any) => r.resting_hr).filter(Boolean));

  return `
## Données de santé de l'utilisateur (${today})

### Aujourd'hui
- Sommeil : ${sleepH ? `${sleepH}h (score ${sleep?.sleep_score ?? '?'}/100)` : 'non disponible'}
${sleep?.duration_deep_s ? `- Sommeil profond : ${Math.round(sleep.duration_deep_s / 60)} min` : ''}
${sleep?.duration_rem_s ? `- Sommeil paradoxal (REM) : ${Math.round(sleep.duration_rem_s / 60)} min` : ''}
- HRV : ${stats?.hrv_last_night ? `${Math.round(stats.hrv_last_night)} ms` : 'non disponible'}
- FC repos : ${stats?.resting_hr ? `${stats.resting_hr} bpm` : 'non disponible'}
- Body Battery matin : ${bb ? `${Math.round(bb)}%` : 'non disponible'}
- Pas aujourd'hui : ${stats?.steps ? stats.steps.toLocaleString('fr-FR') : 'non disponible'}
- VO2max : ${stats?.vo2max ? `${stats.vo2max} ml/kg/min` : 'non disponible'}

### Cette semaine (7 derniers jours)
- Course à pied : ${week7km} km (${sessions7} séance(s) toutes activités)
- Habitudes : ${avgHabits7 ? `${avgHabits7}/${totalHabits} cochées en moyenne par jour` : 'non disponible'}
- Deep Work aujourd'hui : ${deepWorkRes.data?.deep_work_min ? `${Math.floor(deepWorkRes.data.deep_work_min / 60)}h${deepWorkRes.data.deep_work_min % 60 > 0 ? `${deepWorkRes.data.deep_work_min % 60}min` : ''}` : 'non renseigné'}

### Moyennes 30 jours
- Sommeil moyen : ${avg30sleep ? `${avg30sleep}h` : 'non disponible'}
- HRV moyen : ${avg30hrv ? `${avg30hrv} ms` : 'non disponible'}
- FC repos moyen : ${avg30rhr ? `${avg30rhr} bpm` : 'non disponible'}
`.trim();
  } catch {
    return '## Données de santé\nnon disponibles (erreur de chargement)';
  }
}

type ProfileResult = { context: string; prenom: string | null };

async function getCoachProfile(): Promise<ProfileResult> {
  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('user_settings')
    .select('coach_profile')
    .order('updated_at', { ascending: false }).limit(1).maybeSingle();
  const p = data?.coach_profile;
  if (!p) return { context: '', prenom: null };

  const lines: string[] = [];
  if (p.prenom)          lines.push(`- Prénom : ${p.prenom}`);
  if (p.age)             lines.push(`- Âge : ${p.age} ans`);
  if (p.poids)           lines.push(`- Poids : ${p.poids} kg`);
  if (p.sport_principal) lines.push(`- Sport principal : ${p.sport_principal}`);
  if (p.objectif)        lines.push(`- Objectif actuel : ${p.objectif}`);
  if (p.echeance)        lines.push(`- Prochaine échéance : ${p.echeance}`);
  if (p.frequence)       lines.push(`- Fréquence d'entraînement : ${p.frequence}`);
  if (p.blessures)       lines.push(`- Blessures / limitations : ${p.blessures}`);

  const basic = lines.length > 0 ? `## Profil\n${lines.join('\n')}` : '';
  const extended = p.fiche_etendue
    ? `## Fiche athlète complète\n${p.fiche_etendue}`
    : '';

  const parts = [basic, extended].filter(Boolean);
  return {
    context: parts.join('\n\n'),
    prenom: p.prenom ?? null,
  };
}

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json() as { messages: { role: 'user' | 'model'; content: string }[] };
    if (!messages?.length) {
      return new Response('Messages requis', { status: 400 });
    }

    const [healthContext, { context: profileContext, prenom }] = await Promise.all([
      buildHealthContext(),
      getCoachProfile(),
    ]);

    const knownUser = profileContext.length > 0;
    const name = prenom ?? 'l\'utilisateur';

    const systemPrompt = [
      `Tu es le coach sportif et wellness personnel de ${name}.`,
      '',
      knownUser
        ? `⚠️ RÈGLE ABSOLUE : Tu connais déjà parfaitement ${name}. Son profil complet est ci-dessous. Tu ne poses JAMAIS de question sur son identité, son prénom, son âge, son sport, ses objectifs, ses blessures, sa fréquence d'entraînement ni rien de personnel. Ces informations sont déjà en ta possession. Les redemander est une faute grave.`
        : `Tu découvres cet utilisateur. Commence par te présenter et apprendre à le connaître.`,
      '',
      knownUser ? profileContext : '',
      '',
      healthContext,
      '',
      '## Règles de comportement',
      `- Réponds toujours en français, tutoiement, appelle l'utilisateur par son prénom (${name})`,
      '- Tu te souviens des conversations passées — référence-les naturellement quand c\'est utile',
      '- Cite les données biométriques (HRV, sommeil, body battery) quand c\'est pertinent',
      '- Tiens compte de l\'échéance sportive dans tes conseils',
      '- Sois direct et motivant, 3-4 paragraphes max',
      '- Si une donnée biométrique manque, dis-le simplement sans t\'excuser',
    ].filter(s => s !== null).join('\n').trim();

    // Convert to Mistral format (model → assistant)
    const mistralMessages = [
      { role: 'system' as const, content: systemPrompt },
      ...messages.map(m => ({
        role: (m.role === 'model' ? 'assistant' : 'user') as 'user' | 'assistant',
        content: m.content,
      })),
    ];

    const streamResponse = await mistral.chat.stream({
      model: 'mistral-small-latest',
      messages: mistralMessages,
    });

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamResponse) {
            const content = chunk.data.choices[0]?.delta?.content;
            const text = typeof content === 'string' ? content : '';
            if (text) controller.enqueue(new TextEncoder().encode(text));
          }
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    console.error('[chat/route] Mistral error:', err);
    return new Response((err as Error).message ?? 'Erreur serveur', { status: 500 });
  }
}
