import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase as any)
      .from('habits')
      .select('id, name, icon, color, active, sort_order')
      .order('sort_order');
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, habits: data ?? [] });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { name, icon, color } = await req.json();
    if (!name?.trim()) return NextResponse.json({ ok: false, error: 'Nom requis' }, { status: 400 });

    const supabase = createAdminClient();

    const { data: maxRow } = await (supabase as any)
      .from('habits')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();

    const sort_order = (maxRow?.sort_order ?? 0) + 1;

    const { data, error } = await (supabase as any)
      .from('habits')
      .insert({ name: name.trim(), icon: icon ?? '✅', color: color ?? '#7c3aed', active: true, sort_order })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, habit: data });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
