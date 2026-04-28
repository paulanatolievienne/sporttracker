import { NextRequest, NextResponse } from 'next/server';
import { Mistral } from '@mistralai/mistralai';

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { description } = await req.json();
    if (!description?.trim()) {
      return NextResponse.json({ ok: false, error: 'description requise' }, { status: 400 });
    }

    const result = await mistral.chat.complete({
      model: 'mistral-small-latest',
      messages: [
        {
          role: 'system',
          content: 'Tu es un nutritionniste expert. Réponds UNIQUEMENT avec un objet JSON valide, sans markdown ni commentaires.',
        },
        {
          role: 'user',
          content: `Estimation nutritionnelle pour CE SEUL REPAS (pas la journée).

Repas : "${description}"

RÈGLES :
- Portions standard d'un repas ordinaire (pas maximal)
- Un repas normal = 400-800 kcal. Dépasser 1000 kcal = repas vraiment copieux
- Si les quantités ne sont pas précisées, utilise des portions habituelles (ex: 150g de viande, 100g de riz cru)
- Ne cumule pas les calories comme si c'était plusieurs repas

Format de réponse (JSON uniquement) :
{"calories": number, "protein_g": number, "carbs_g": number, "fat_g": number}

Arrondis à l'entier.`,
        },
      ],
    });

    const text = (result.choices?.[0]?.message?.content as string ?? '').trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Réponse IA invalide');

    const macros = JSON.parse(jsonMatch[0]);
    const { calories, protein_g, carbs_g, fat_g } = macros;
    if (typeof calories !== 'number') throw new Error('Données IA invalides');

    return NextResponse.json({
      ok: true,
      calories: Math.round(calories),
      protein_g: Math.round(protein_g),
      carbs_g: Math.round(carbs_g),
      fat_g: Math.round(fat_g),
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
