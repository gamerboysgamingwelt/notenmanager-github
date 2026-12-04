# Realschul-Notenmanager

Produktionsreife Full-Stack-Web-App für die **bayerische Realschule** (`notenmanager.ichbingamerboy.de`) im minimalistischen Retro-Grid-Design mit Schulmanager-Online iCal-Sync, Web-Push-Erinnerungen, Zwischenzeugnis-Scanner (PDF/OCR), JSON-Backup, Share-Links und Discord-Feedback-Integration.

## Tech-Stack
- **Backend:** Node.js, Express, TypeScript, SQLite (`better-sqlite3`), `bcrypt`, JWT (HTTP-Only Cookie), `node-ical`, `web-push`, `zod`, `express-rate-limit`
- **Frontend:** Vite, React, TypeScript, CSS Variables & Grid, `pdfjs-dist`, `tesseract.js`, PWA (`manifest.json` + `sw.js`)

## Lokaler Start (Entwicklung)

```bash
# 1. Backend starten (Port 3001)
cd backend
npm install
npm run dev

# 2. Frontend starten (Port 5173, Proxy -> 3001)
cd frontend
npm install
npm run dev
```

## Self-Hosting mit Docker

```bash
# .env prüfen / anpassen (VAPID-Keys, JWT_SECRET, DISCORD_WEBHOOK_URL)
docker compose up -d --build
```

Die App läuft anschließend auf Port `3001` (SQLite-Datenbank wird persistent im Docker-Volume `notenmanager_data` gespeichert).

## VAPID-Keys neu generieren (optional)

```bash
cd backend && npx web-push generate-vapid-keys
```
