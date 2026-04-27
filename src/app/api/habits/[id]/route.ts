import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

// Only allow known updatable columns
function sanitize(body: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  if (typeof body.name === 'string' && body.name.trim()) out.name = body.name.trim().slice(0, 100);
  if (typeof body.icon === 'string') out.icon = body.icon.slice(0, 10);
  if (typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)) out.color = body.color;
  if (typeof body.active === 'boolean') out.active = body.active;
  if (typeof body.sort_order === 'number' && Number.isFinite(body.sort_order)) out.sort_order = body.sort_order;
  return out;
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const data = sanitize(body);
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ ok: false, error: 'Aucun champ valide' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { error } = await (supabase as any)
      .from('habits').update(data).eq('id', params.id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const supabase = createAdminClient();
    const { error } = await (supabase as any)
      .from('habits').delete().eq('id', params.id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
