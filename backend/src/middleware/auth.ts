import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db/database';

export const ADMIN_EMAIL = 'marc.tafelmeier@web.de';

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  school_class: string;
  school_year: string;
  school_type: string;
  grading_scale: string;
  branch: string;
  share_token: string | null;
  notify_3d: number;
  notify_1d: number;
  notify_day_of: number;
  is_admin?: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
export const AUTH_COOKIE_NAME = 'rsnm_session';

export function signToken(userId: number): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });
}

export function shouldUseSecureCookie(req?: Request): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  if (!req) return false;
  if (req.secure) return true;
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return false;
}

export function setAuthCookie(res: Response, token: string, req?: Request): void {
  const isSecure = shouldUseSecureCookie(req);
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response, req?: Request): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(req),
  });
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: 'Nicht angemeldet' });
    return;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: number };
    const user = db
      .prepare(
        `SELECT id, email, name, school_class, school_year, school_type, grading_scale, branch, share_token, notify_3d, notify_1d, notify_day_of
         FROM users WHERE id = ?`
      )
      .get(payload.userId) as AuthUser | undefined;

    if (!user) {
      clearAuthCookie(res);
      res.status(401).json({ error: 'Sitzung ungültig' });
      return;
    }

    req.user = { ...user, is_admin: isAdminEmail(user.email) };
    next();
  } catch {
    clearAuthCookie(res);
    res.status(401).json({ error: 'Sitzung abgelaufen' });
  }
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    next();
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: number };
    const user = db
      .prepare(
        `SELECT id, email, name, school_class, school_year, school_type, grading_scale, branch, share_token, notify_3d, notify_1d, notify_day_of
         FROM users WHERE id = ?`
      )
      .get(payload.userId) as AuthUser | undefined;
    if (user) req.user = { ...user, is_admin: isAdminEmail(user.email) };
  } catch {
    // ignore invalid token for optional auth
  }
  next();
}
