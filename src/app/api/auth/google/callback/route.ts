import { NextRequest, NextResponse } from 'next/server';
import { storeTokens } from '@/lib/google/calendar';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const storedState = req.cookies.get('google_oauth_state')?.value;

  if (!code || state !== storedState) {
    return NextResponse.redirect(new URL('/calendar?error=oauth', req.url));
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
      grant_type: 'authorization_code',
    }),
  });

  if (!res.ok) {
    return NextResponse.redirect(new URL('/calendar?error=token', req.url));
  }

  const tokens = await res.json();

  await storeTokens({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_in: tokens.expires_in ?? 3600,
  });

  const response = NextResponse.redirect(new URL('/calendar?connected=1', req.url));
  response.cookies.delete('google_oauth_state');
  return response;
}
