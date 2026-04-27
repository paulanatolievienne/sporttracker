import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { format, subDays } from 'date-fns';

export async function GET() {
  try {
    const supabase = createAdminClient();
    const today = format(new Date(), 'yyyy-MM-dd');
    const sevenAgo = format(subDays(new Date(), 6), 'yyyy-MM-dd');

    const [todayRes, weekRes] = await Promise.all([
      (supabase as any).from('daily_logs').select('deep_work_min').eq('date', today).maybeSingle(),
      (supabase as any).from('daily_logs').select('date, deep_work_min').gte('date', sevenAgo).order('date'),
    ]);

    return NextResponse.json({
      today: todayRes.data?.deep_work_min ?? 0,
      week: weekRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json({ today: 0, week: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { deep_work_min } = await req.json();

    const minutes = Number(deep_work_min);
    if (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440) {
      return NextResponse.json({ ok: false, error: 'Valeur invalide (0–1440)' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const today = format(new Date(), 'yyyy-MM-dd');

    const { data: existing } = await (supabase as any)
      .from('daily_logs').select('id').eq('date', today).maybeSingle();

    const rounded = Math.round(minutes);
    const { error } = existing?.id
      ? await (supabase as any).from('daily_logs').update({ deep_work_min: rounded }).eq('id', existing.id)
      : await (supabase as any).from('daily_logs').insert({ date: today, deep_work_min: rounded });

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, deep_work_min: rounded });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
