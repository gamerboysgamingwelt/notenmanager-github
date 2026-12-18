import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { db } from '../db/database';
import { setAuthCookie, shouldUseSecureCookie, signToken } from '../middleware/auth';
import { buildBavarianDefaultSubjects } from '../services/defaultSubjects';

export const oauthRouter = Router();
export const syncApiRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const OAUTH_COOKIE = 'rsnm_oauth_session';

interface OAuthUserRow {
  id: number;
  provider: 'discord' | 'google';
  provider_id: string;
  display_name: string;
}

function getBaseUrl(req: Request): string {
  const xfProto = typeof req.headers['x-forwarded-proto'] === 'string'
    ? req.headers['x-forwarded-proto'].split(',')[0].trim()
    : '';
  const xfHost = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host'].split(',')[0].trim()
    : '';
  if (xfHost) {
    return `${xfProto || req.protocol || 'https'}://${xfHost}`;
  }
  if (process.env.FRONTEND_URL && !process.env.FRONTEND_URL.includes('localhost')) {
    return process.env.FRONTEND_URL.replace(/\/$/, '');
  }
  const proto = xfProto || req.protocol || 'http';
  return `${proto}://${req.get('host')}`;
}

function setOAuthCookie(res: Response, userId: number, req?: Request): void {
  const token = jwt.sign({ oauthUserId: userId }, JWT_SECRET, { expiresIn: '60d' });
  const isSecure = shouldUseSecureCookie(req);
  res.cookie(OAUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    maxAge: 60 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function getOAuthUser(req: Request): OAuthUserRow | null {
  const token = req.cookies?.[OAUTH_COOKIE];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { oauthUserId?: number };
    if (!payload.oauthUserId) return null;
    const row = db
      .prepare('SELECT id, provider, provider_id, display_name FROM oauth_users WHERE id = ?')
      .get(payload.oauthUserId) as OAuthUserRow | undefined;
    return row || null;
  } catch {
    return null;
  }
}

function upsertOAuthUser(provider: 'discord' | 'google', providerId: string, displayName: string): number {
  db.prepare(
    `INSERT INTO oauth_users (provider, provider_id, display_name)
     VALUES (?, ?, ?)
     ON CONFLICT(provider, provider_id) DO UPDATE SET display_name = excluded.display_name`
  ).run(provider, providerId, displayName.slice(0, 80));

  const row = db
    .prepare('SELECT id FROM oauth_users WHERE provider = ? AND provider_id = ?')
    .get(provider, providerId) as { id: number };
  return row.id;
}

async function ensureAppSessionForOAuth(
  req: Request,
  res: Response,
  provider: 'discord' | 'google',
  providerId: string,
  displayName: string,
  realEmail?: string | null
): Promise<{ isNewUser: boolean }> {
  // If user already has an active app session cookie, keep it!
  if (req.cookies?.rsnm_session) return { isNewUser: false };

  const normalizedRealEmail = realEmail ? realEmail.trim().toLowerCase() : null;
  const syntheticEmail = `${provider}_${providerId}@oauth.notenmanager.local`;

  // 1. Match existing account by real email first (prevents duplicate empty accounts!)
  let existing = normalizedRealEmail
    ? (db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedRealEmail) as
        | { id: number }
        | undefined)
    : undefined;

  // 2. Fallback to synthetic OAuth email
  if (!existing) {
    existing = db.prepare('SELECT id FROM users WHERE email = ?').get(syntheticEmail) as
      | { id: number }
      | undefined;
  }

  let appUserId: number;
  let isNewUser = false;
  if (existing) {
    appUserId = existing.id;
    const subjCount = (
      db.prepare('SELECT COUNT(*) as c FROM subjects WHERE user_id = ?').get(appUserId) as { c: number }
    ).c;
    if (subjCount === 0) isNewUser = true;
  } else {
    const randomHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
    const info = db
      .prepare(
        `INSERT INTO users (email, password_hash, name, school_class, school_year, school_type, grading_scale, branch)
         VALUES (?, ?, ?, '', '2026/2027', 'realschule', '1-6', 'I')`
      )
      .run(normalizedRealEmail || syntheticEmail, randomHash, displayName.slice(0, 80) || 'Schüler');
    appUserId = Number(info.lastInsertRowid);
    isNewUser = true;
  }

  setAuthCookie(res, signToken(appUserId), req);
  return { isNewUser };
}

// Discord OAuth2
oauthRouter.get('/discord', (req, res) => {
  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!clientId) {
    res.redirect('/app?sync_error=discord_not_configured');
    return;
  }
  const redirectUri = `${getBaseUrl(req)}/auth/discord/callback`;
  const url = `https://discord.com/api/oauth2/authorize?client_id=${encodeURIComponent(
    clientId
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=identify%20email`;
  res.redirect(url);
});

oauthRouter.get('/discord/callback', async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  if (!code || !clientId || !clientSecret) {
    res.redirect('/app?sync_error=discord_config');
    return;
  }

  try {
    const redirectUri = `${getBaseUrl(req)}/auth/discord/callback`;
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      res.redirect('/app?sync_error=discord_token');
      return;
    }

    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const userJson = (await userRes.json()) as {
      id?: string;
      global_name?: string;
      username?: string;
      email?: string;
    };
    if (!userJson.id) {
      res.redirect('/app?sync_error=discord_user');
      return;
    }

    const displayName = userJson.global_name || userJson.username || 'Discord-Nutzer';
    const userId = upsertOAuthUser('discord', userJson.id, displayName);
    setOAuthCookie(res, userId, req);
    const { isNewUser } = await ensureAppSessionForOAuth(
      req,
      res,
      'discord',
      userJson.id,
      displayName,
      userJson.email
    );
    res.redirect(isNewUser ? '/app?oauth_setup=1' : '/app?sync_connected=discord');
  } catch {
    res.redirect('/app?sync_error=discord_failed');
  }
});

// Google OAuth2
oauthRouter.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    res.redirect('/app?sync_error=google_not_configured');
    return;
  }
  const redirectUri = `${getBaseUrl(req)}/auth/google/callback`;
  const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
    clientId
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid%20profile`;
  res.redirect(url);
});

oauthRouter.get('/google/callback', async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!code || !clientId || !clientSecret) {
    res.redirect('/app?sync_error=google_config');
    return;
  }

  try {
    const redirectUri = `${getBaseUrl(req)}/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      res.redirect('/app?sync_error=google_token');
      return;
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const userJson = (await userRes.json()) as { sub?: string; name?: string };
    if (!userJson.sub) {
      res.redirect('/app?sync_error=google_user');
      return;
    }

    const displayName = userJson.name || 'Google-Nutzer';
    const userId = upsertOAuthUser('google', userJson.sub, displayName);
    setOAuthCookie(res, userId, req);
    const { isNewUser } = await ensureAppSessionForOAuth(req, res, 'google', userJson.sub, displayName);
    res.redirect(isNewUser ? '/app?oauth_setup=1' : '/app?sync_connected=google');
  } catch {
    res.redirect('/app?sync_error=google_failed');
  }
});

// Sync API (/api/sync)
syncApiRouter.get('/', (req, res) => {
  const providers = {
    discord: Boolean(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET),
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  };

  const user = getOAuthUser(req);
  if (!user) {
    res.json({ authenticated: false, providers, data: null, updated_at: null });
    return;
  }

  const row = db
    .prepare('SELECT data_json, updated_at FROM user_sync_data WHERE user_id = ?')
    .get(user.id) as { data_json: string; updated_at: string } | undefined;

  let parsedData: unknown = null;
  if (row?.data_json) {
    try {
      parsedData = JSON.parse(row.data_json);
    } catch {
      parsedData = null;
    }
  }

  res.json({
    authenticated: true,
    provider: user.provider,
    display_name: user.display_name,
    providers,
    data: parsedData,
    updated_at: row?.updated_at || null,
  });
});

syncApiRouter.put('/', (req, res) => {
  const user = getOAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Nicht per Cloud-Sync angemeldet' });
    return;
  }
  const serialized = JSON.stringify(req.body?.data ?? {});
  if (serialized.length > 2_000_000) {
    res.status(413).json({ error: 'Sync-Daten zu groß' });
    return;
  }

  db.prepare(
    `INSERT INTO user_sync_data (user_id, data_json, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json, updated_at = datetime('now')`
  ).run(user.id, serialized);

  res.json({ ok: true, updated_at: new Date().toISOString() });
});

syncApiRouter.post('/logout', (_req, res) => {
  res.clearCookie(OAUTH_COOKIE, { path: '/' });
  res.json({ ok: true });
});

syncApiRouter.delete('/account', (req, res) => {
  const user = getOAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Nicht per Cloud-Sync angemeldet' });
    return;
  }
  db.prepare('DELETE FROM oauth_users WHERE id = ?').run(user.id);
  res.clearCookie(OAUTH_COOKIE, { path: '/' });
  res.json({ ok: true });
});
