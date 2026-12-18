import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import fs from 'fs';

import { initDatabase } from './db/database';
import { initWebPush, processScheduledReminders } from './services/pushService';
import { fetchAndParseExternalIcal, syncAllFeeds } from './services/icalService';

import authRoutes from './routes/auth';
import subjectRoutes from './routes/subjects';
import gradeRoutes from './routes/grades';
import calendarRoutes from './routes/calendar';
import notificationRoutes from './routes/notifications';
import backupRoutes from './routes/backup';
import shareRoutes from './routes/share';
import feedbackRoutes from './routes/feedback';
import plannerRoutes from './routes/planner';
import parentShareRoutes from './routes/parentShare';
import scansRoutes from './routes/scans';
import { oauthRouter, syncApiRouter } from './routes/oauthSync';

initDatabase();
initWebPush();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

const allowedOrigins = new Set(
  [
    process.env.FRONTEND_URL,
    'https://notenmanager.ichbingamerboy.de',
    'http://notenmanager.ichbingamerboy.de',
    'https://app.notenmanager.ichbingamerboy.de',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
  ].filter((v): v is string => Boolean(v))
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Zu viele Anmeldeversuche. Bitte kurz warten.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.get('/api/ical-proxy', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const category = typeof req.query.category === 'string' && req.query.category.trim()
    ? req.query.category.trim()
    : 'Gesamt';
  const bypass = req.query.refresh === '1';

  if (!rawUrl) {
    res.status(400).json({ ok: false, error: 'Parameter "url" fehlt.' });
    return;
  }

  const result = await fetchAndParseExternalIcal(rawUrl, category, bypass);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.use('/api/auth', authRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/grades', gradeRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/share', shareRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/planner', plannerRoutes);
app.use('/api/shared', parentShareRoutes);
app.use('/api/scans', scansRoutes);
app.use('/api/sync', syncApiRouter);
app.use('/auth', oauthRouter);

// Serve built frontend in production
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[Realschul-Notenmanager] Backend läuft auf http://localhost:${PORT}`);
});

// Background job: sync all iCal feeds every 60 minutes
setInterval(() => {
  syncAllFeeds().catch((err) => console.error('[iCal Cron]', err));
}, 60 * 60 * 1000);

// Background job: check push reminders every 15 minutes
setInterval(() => {
  processScheduledReminders().catch((err) => console.error('[Push Cron]', err));
}, 15 * 60 * 1000);
