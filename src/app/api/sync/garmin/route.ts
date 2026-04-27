import { NextRequest, NextResponse } from 'next/server';
import { syncGarmin } from '@/lib/garmin/sync';
import { clearGarminCache } from '@/lib/garmin/client';

export const maxDuration = 60; // Vercel Pro uniquement ; en gratuit la limite est 10s

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const days = Math.min(Math.max(Number(body.days) || 7, 1), 30);

    const result = await syncGarmin(days);

    return NextResponse.json({
      ok: true,
      days,
      added: result.added,
      errors: result.errors,
      message: buildMessage(result.added, result.errors),
    });
  } catch (err) {
    const message = (err as Error).message;

    // Si l'auth Garmin échoue, on vide le cache pour forcer une re-auth au prochain appel
    if (message.includes('Authentification') || message.includes('login') || message.includes('401')) {
      clearGarminCache();
    }

    return NextResponse.json(
      { ok: false, error: message },
      { status: 500 }
    );
  }
}

function buildMessage(added: Record<string, number>, errors: string[]): string {
  const parts = [
    added.daily_stats && `${added.daily_stats} stats journalières`,
    added.sleep && `${added.sleep} nuits de sommeil`,
    added.activities && `${added.activities} séances`,
  ].filter(Boolean);

  const summary = parts.length ? `Ajouté : ${parts.join(', ')}.` : 'Aucune nouvelle donnée.';
  return errors.length ? `${summary} ${errors.length} erreur(s) non bloquante(s).` : summary;
}
