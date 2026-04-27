import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

function safeNum(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { meal_name, calories, protein_g, carbs_g, fat_g, notes, logged_at } = body;

    if (!meal_name || typeof meal_name !== 'string' || !meal_name.trim()) {
      return NextResponse.json({ ok: false, error: 'meal_name requis' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data, error } = await (supabase as any)
      .from('nutrition_logs')
      .insert({
        meal_name: meal_name.trim().slice(0, 200),
        calories: safeNum(calories),
        protein_g: safeNum(protein_g),
        carbs_g: safeNum(carbs_g),
        fat_g: safeNum(fat_g),
        notes: typeof notes === 'string' ? notes.slice(0, 1000) : null,
        logged_at: logged_at ?? new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, log: data });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'id requis' }, { status: 400 });

    const supabase = createAdminClient();
    const { error } = await (supabase as any).from('nutrition_logs').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
