import { NextResponse } from 'next/server';
import { deleteAllTokens } from '@/lib/google/calendar';

export async function POST() {
  try {
    await deleteAllTokens();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
