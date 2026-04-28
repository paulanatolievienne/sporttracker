import { createAdminClient } from '@/lib/supabase/server';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

interface GoogleTokens {
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
}

export interface CalendarEvent {
  id?: string;
  summary: string;
  description?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  colorId?: string;
}

export async function getTokens(): Promise<GoogleTokens | null> {
  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('google_tokens')
    .select('access_token, refresh_token, expires_at')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

export async function isConnected(): Promise<boolean> {
  const tokens = await getTokens();
  return !!tokens?.access_token;
}

async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) return null;
  const json = await res.json();

  const supabase = createAdminClient();
  const expiresAt = new Date(Date.now() + json.expires_in * 1000).toISOString();
  await (supabase as any)
    .from('google_tokens')
    .update({ access_token: json.access_token, expires_at: expiresAt, updated_at: new Date().toISOString() })
    .eq('refresh_token', refreshToken);

  return json.access_token;
}

export async function getValidAccessToken(): Promise<string | null> {
  const tokens = await getTokens();
  if (!tokens) return null;

  const expired = tokens.expires_at
    ? new Date(tokens.expires_at).getTime() < Date.now() + 60_000
    : false;

  if (expired && tokens.refresh_token) {
    return refreshAccessToken(tokens.refresh_token);
  }

  return tokens.access_token;
}

export async function storeTokens(data: {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}): Promise<void> {
  const supabase = createAdminClient();
  const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();

  const existing = await getTokens();
  if (existing) {
    await (supabase as any)
      .from('google_tokens')
      .update({
        access_token: data.access_token,
        ...(data.refresh_token ? { refresh_token: data.refresh_token } : {}),
        expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq('access_token', existing.access_token);
  } else {
    await (supabase as any).from('google_tokens').insert({
      access_token: data.access_token,
      refresh_token: data.refresh_token ?? null,
      expires_at: expiresAt,
    });
  }
}

export async function createCalendarEvent(event: CalendarEvent): Promise<{ id: string } | null> {
  const token = await getValidAccessToken();
  if (!token) return null;

  const res = await fetch(CALENDAR_API, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(event),
  });

  if (!res.ok) return null;
  return res.json();
}

export async function listCalendarEvents(timeMin: string, timeMax: string): Promise<CalendarEvent[]> {
  const token = await getValidAccessToken();
  if (!token) return [];

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50',
  });

  const res = await fetch(`${CALENDAR_API}?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) return [];
  const json = await res.json();
  return json.items ?? [];
}

export async function deleteAllTokens(): Promise<void> {
  const supabase = createAdminClient();
  await (supabase as any).from('google_tokens').delete().neq('id', '00000000-0000-0000-0000-000000000000');
}
