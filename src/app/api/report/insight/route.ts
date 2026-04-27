import { NextRequest, NextResponse } from 'next/server';
import { Mistral } from '@mistralai/mistralai';

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

function fmt(n: number | null | undefined, decimals = 1): string {
  return n != null && Number.isFinite(n) ? n.toFixed(decimals) : 'N/A';
}

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    if (!data || typeof data !== 'object') {
      return NextResponse.json({ ok: false, error: 'Données invalides' }, { status: 400 });
    }

    const result = await mistral.chat.complete({
      model: 'mistral-small-latest',
      messages: [
        {
          role: 'system',
          content: 'Tu es un coach sportif expert. Réponds en français, tutoiement, ton coach bienveillant. 200 mots max. Pas de markdown, juste du texte structuré en 3 paragraphes.',
        },
        {
          role: 'user',
          content: `Génère un bilan hebdomadaire personnalisé, factuel et motivant.

Données de la semaine :
- Score forme moyen : ${fmt(data.scoreForm, 0)}/100 (semaine préc. : ${fmt(data.prevScoreForm, 0)}/100)
- Course à pied : ${fmt(data.km)} km en ${data.sessions ?? 'N/A'} séance(s) (semaine préc. : ${fmt(data.prevKm)} km)
- Sommeil moyen : ${data.avgSleep ? `${fmt(data.avgSleep)}h` : 'N/A'} (objectif : ${data.sleepGoal ?? 'N/A'}h/semaine)
- HRV moyen : ${data.avgHrv ? `${fmt(data.avgHrv, 0)} ms` : 'N/A'}
- Habitudes : ${data.habitRate != null ? fmt(data.habitRate, 0) : 'N/A'}% de complétion (${data.habitDays ?? 'N/A'} jours trackés)
- Calories moy./jour : ${data.avgCal ? fmt(data.avgCal, 0) : 'N/A'} kcal

Génère un bilan en 3 parties :
1. Point fort de la semaine (1-2 phrases, cite les chiffres)
2. Axe d'amélioration (1-2 phrases, concret)
3. Conseil pour la semaine prochaine (1 phrase actionnable)`,
        },
      ],
    });

    const text = (result.choices?.[0]?.message?.content as string ?? '').trim();
    return NextResponse.json({ ok: true, insight: text });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
