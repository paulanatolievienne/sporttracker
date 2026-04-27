import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

// Only allow known columns — prevents arbitrary column injection
const ALLOWED_FIELDS = [
  'daily_calorie_goal', 'daily_protein_g', 'daily_carbs_g', 'daily_fat_g',
  'weekly_km_goal', 'weekly_sleep_goal_h',
] as const;

type SettingsKey = typeof ALLOWED_FIELDS[number];

function sanitize(body: Record<string, unknown>): Partial<Record<SettingsKey, number>> {
  const out: Partial<Record<SettingsKey, number>> = {};
  for (const key of ALLOWED_FIELDS) {
    if (key in body) {
      const v = Number(body[key]);
      if (Number.isFinite(v) && v >= 0) out[key] = v;
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = sanitize(body);
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ ok: false, error: 'Aucun champ valide' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: existing } = await (supabase as any)
      .from('user_settings').select('id').order('updated_at', { ascending: false }).limit(1).maybeSingle();

    let error;
    if (existing?.id) {
      ({ error } = await (supabase as any).from('user_settings').update(data).eq('id', existing.id));
    } else {
      ({ error } = await (supabase as any).from('user_settings').insert(data));
    }

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
