import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

const VALID_ROLES = ['user', 'assistant'] as const;
type Role = typeof VALID_ROLES[number];

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { data, error } = await (supabase as any)
      .from('chat_messages')
      .select('id, role, content, created_at')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(60);

    if (error) throw new Error(error.message);
    return NextResponse.json({ messages: (data ?? []).reverse() });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { messages } = await req.json() as { messages: { role: string; content: string }[] };

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ ok: true });
    }

    const valid = messages.filter(m =>
      VALID_ROLES.includes(m.role as Role) &&
      typeof m.content === 'string' &&
      m.content.trim().length > 0 &&
      m.content.length <= 20000
    );

    if (valid.length === 0) return NextResponse.json({ ok: true });

    // Timestamps explicites pour garantir l'ordre user→assistant même en batch
    const now = Date.now();
    const { error } = await (supabase as any)
      .from('chat_messages')
      .insert(valid.map((m, i) => ({
        role: m.role,
        content: m.content.trim(),
        created_at: new Date(now + i * 200).toISOString(),
      })));

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const supabase = createAdminClient();
    // Delete all rows by matching created_at >= epoch (covers every real row)
    const { error } = await (supabase as any)
      .from('chat_messages')
      .delete()
      .gte('created_at', '1970-01-01');
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
