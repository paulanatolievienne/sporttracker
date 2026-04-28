import { NextRequest, NextResponse } from 'next/server';
import { Mistral } from '@mistralai/mistralai';

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { image } = await req.json();

    if (!image || typeof image !== 'string' || image.length > 6_000_000) {
      return NextResponse.json({ ok: false, error: 'Image invalide ou trop volumineuse' }, { status: 400 });
    }

    const { choices } = await mistral.chat.complete({
      model: 'pixtral-12b-2409',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Tu es un expert en nutrition sportive. Analyse la photo et estime les macros de CE SEUL REPAS (pas la journée entière).

RÈGLES IMPORTANTES :
- Évalue la portion VISIBLE dans l'assiette, pas une portion théorique maximale
- Un repas normal fait 400-800 kcal. Dépasser 1000 kcal est rare (gros plat copieux)
- Ne surestime pas les quantités : une poignée de riz cuit ≈ 150g, un filet de poulet ≈ 150g
- Profil : adulte sportif, portions habituelles d'un repas quotidien

Retourne UNIQUEMENT un JSON valide :
- meal_name : string (nom court en français)
- calories : integer (kcal pour la portion visible)
- protein_g : integer
- carbs_g : integer
- fat_g : integer`,
            },
            {
              type: 'image_url',
              imageUrl: { url: `data:image/jpeg;base64,${image}` },
            },
          ],
        },
      ],
      maxTokens: 200,
    });

    const raw = choices?.[0]?.message?.content;
    const text = typeof raw === 'string' ? raw.trim() : '';

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ ok: false, error: 'Réponse IA invalide' }, { status: 500 });
    }

    const parsed = JSON.parse(jsonMatch[0]);

    const safeInt = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
    };

    return NextResponse.json({
      ok: true,
      meal_name: typeof parsed.meal_name === 'string' ? parsed.meal_name.slice(0, 200) : '',
      calories: safeInt(parsed.calories),
      protein_g: safeInt(parsed.protein_g),
      carbs_g: safeInt(parsed.carbs_g),
      fat_g: safeInt(parsed.fat_g),
    });
  } catch (err) {
    console.error('[photo-estimate]', err);
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
