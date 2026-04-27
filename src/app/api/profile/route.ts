import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

const TEXT_FIELDS = [
  'prenom', 'age', 'poids', 'sport_principal',
  'objectif', 'echeance', 'frequence', 'blessures',
] as const;

function sanitizeProfile(raw: Record<string, unknown>) {
  const out: Record<string, string> = {};
  for (const key of TEXT_FIELDS) {
    if (typeof raw[key] === 'string') out[key] = (raw[key] as string).slice(0, 500);
  }
  // fiche_etendue allowed to be longer
  if (typeof raw.fiche_etendue === 'string') {
    out.fiche_etendue = (raw.fiche_etendue as string).slice(0, 10000);
  }
  return out;
}

export async function GET() {
  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('user_settings').select('coach_profile').order('updated_at', { ascending: false }).limit(1).maybeSingle();
  return NextResponse.json({ profile: data?.coach_profile ?? null });
}

export async function POST(req: NextRequest) {
  try {
    const { profile } = await req.json();
    if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
      return NextResponse.json({ ok: false, error: 'Profil invalide' }, { status: 400 });
    }

    const sanitized = sanitizeProfile(profile as Record<string, unknown>);
    const supabase = createAdminClient();

    const { data: existing } = await (supabase as any)
      .from('user_settings').select('id').order('updated_at', { ascending: false }).limit(1).maybeSingle();

    let error;
    if (existing?.id) {
      ({ error } = await (supabase as any)
        .from('user_settings').update({ coach_profile: sanitized }).eq('id', existing.id));
    } else {
      ({ error } = await (supabase as any)
        .from('user_settings').insert({ coach_profile: sanitized }));
    }

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
