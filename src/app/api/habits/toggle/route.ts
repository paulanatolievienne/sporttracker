import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const { habit_id, date, completed } = await req.json();
    if (!habit_id || !date) {
      return NextResponse.json({ ok: false, error: 'habit_id et date requis' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // On évite upsert(onConflict) car il nécessite une contrainte UNIQUE en BDD.
    // Sans elle, chaque toggle insère une nouvelle ligne → lectures contradictoires.
    const { data: existing } = await (supabase as any)
      .from('habit_completions')
      .select('id')
      .eq('habit_id', habit_id)
      .eq('date', date)
      .order('id')
      .limit(1)
      .maybeSingle();

    let error;
    if (existing?.id) {
      ({ error } = await (supabase as any)
        .from('habit_completions')
        .update({ completed })
        .eq('id', existing.id));
    } else {
      ({ error } = await (supabase as any)
        .from('habit_completions')
        .insert({ habit_id, date, completed }));
    }

    if (error) throw new Error(error.message);

    // Dédoublonner si des lignes parasites existent (héritage de l'ancien upsert)
    const { data: allRows } = await (supabase as any)
      .from('habit_completions')
      .select('id, completed')
      .eq('habit_id', habit_id)
      .eq('date', date)
      .order('id');
    if (allRows && allRows.length > 1) {
      const keepId = allRows[allRows.length - 1].id;
      await (supabase as any)
        .from('habit_completions')
        .delete()
        .eq('habit_id', habit_id)
        .eq('date', date)
        .neq('id', keepId);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
