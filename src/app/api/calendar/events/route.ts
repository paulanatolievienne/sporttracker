import { NextRequest, NextResponse } from 'next/server';
import { listCalendarEvents, isConnected } from '@/lib/google/calendar';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const connected = await isConnected();
    if (!connected) {
      return NextResponse.json({ ok: true, events: [], connected: false });
    }

    const { searchParams } = new URL(req.url);
    const timeMin = searchParams.get('timeMin') ?? new Date().toISOString();
    const timeMax = searchParams.get('timeMax') ?? new Date(Date.now() + 14 * 86400_000).toISOString();

    const events = await listCalendarEvents(timeMin, timeMax);
    return NextResponse.json({ ok: true, events, connected: true });
  } catch (err) {
    console.error('[calendar/events]', err);
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
