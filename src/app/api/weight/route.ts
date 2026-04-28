import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase as any)
      .from('weight_logs')
      .select('id, date, weight_kg')
      .order('date', { ascending: false })
      .limit(90);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, logs: data ?? [] });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { date, weight_kg } = await req.json();
    if (!date || weight_kg == null) {
      return NextResponse.json({ ok: false, error: 'date et weight_kg requis' }, { status: 400 });
    }

    const supabase = createAdminClient();

    const { data: existing, error: selectError } = await (supabase as any)
      .from('weight_logs')
      .select('id')
      .eq('date', date)
      .maybeSingle();

    if (selectError) throw new Error(selectError.message);

    let result;
    if (existing) {
      const { data, error } = await (supabase as any)
        .from('weight_logs')
        .update({ weight_kg })
        .eq('id', existing.id)
        .select('id, date, weight_kg')
        .single();
      if (error) throw new Error(error.message);
      result = data;
    } else {
      const { data, error } = await (supabase as any)
        .from('weight_logs')
        .insert({ date, weight_kg })
        .select('id, date, weight_kg')
        .single();
      if (error) throw new Error(error.message);
      result = data;
    }

    return NextResponse.json({ ok: true, log: result });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ ok: false, error: 'id requis' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { error } = await (supabase as any)
      .from('weight_logs')
      .delete()
      .eq('id', id);

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
