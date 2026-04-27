// Wrapper autour de garmin-connect (lib non-officielle)
// Si l'auth échoue après mise à jour Garmin, voir le fallback Python dans /docs/garmin-python-fallback.md

import { authenticator } from 'otplib';

// La lib garmin-connect utilise des exports CommonJS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { GarminConnect } = require('garmin-connect');

export type GarminClient = InstanceType<typeof GarminConnect>;

let cachedClient: GarminClient | null = null;
let lastAuthTime = 0;
const AUTH_TTL_MS = 30 * 60 * 1000; // 30 min

export async function getGarminClient(): Promise<GarminClient> {
  const now = Date.now();

  // Réutilise le client si encore frais (context persistant en dev, éphémère sur Vercel)
  if (cachedClient && now - lastAuthTime < AUTH_TTL_MS) {
    return cachedClient;
  }

  const email = process.env.GARMIN_EMAIL;
  const password = process.env.GARMIN_PASSWORD;
  const mfaSecret = process.env.GARMIN_MFA_SECRET;

  if (!email || !password) {
    throw new Error('GARMIN_EMAIL et GARMIN_PASSWORD sont requis dans les variables d\'environnement.');
  }

  const client = new GarminConnect({ username: email, password });

  // Génère le TOTP si le secret MFA est configuré
  if (mfaSecret) {
    const token = authenticator.generate(mfaSecret);
    await client.login(email, password, token);
  } else {
    await client.login(email, password);
  }

  cachedClient = client;
  lastAuthTime = now;
  return client;
}

export function clearGarminCache() {
  cachedClient = null;
  lastAuthTime = 0;
}
