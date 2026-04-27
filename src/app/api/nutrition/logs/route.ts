import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  try {
    const date = new URL(req.url).searchParams.get('date');
    if (!date || !ISO_DATE.test(date)) {
      return NextResponse.json({ ok: false, error: 'date invalide (YYYY-MM-DD)' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data, error } = await (supabase as any)
      .from('nutrition_logs')
      .select('*')
      .gte('logged_at', `${date}T00:00:00.000Z`)
      .lt('logged_at', `${date}T23:59:59.999Z`)
      .order('logged_at', { ascending: true });

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, logs: data ?? [] });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
