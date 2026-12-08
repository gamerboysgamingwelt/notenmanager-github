import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.resolve(__dirname, '../../../data/notenmanager.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      school_class TEXT NOT NULL DEFAULT '',
      school_year TEXT NOT NULL DEFAULT '2026/2027',
      share_token TEXT UNIQUE,
      notify_3d INTEGER NOT NULL DEFAULT 1,
      notify_1d INTEGER NOT NULL DEFAULT 1,
      notify_day_of INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      short_name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      teacher TEXT NOT NULL DEFAULT '',
      is_promotion_subject INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_subjects_user ON subjects(user_id);

    CREATE TABLE IF NOT EXISTS grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      value REAL NOT NULL,
      weight REAL NOT NULL DEFAULT 1,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      calendar_event_uid TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_grades_user ON grades(user_id);
    CREATE INDEX IF NOT EXISTS idx_grades_subject ON grades(subject_id);

    CREATE TABLE IF NOT EXISTS ical_feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Gesamt',
      color TEXT NOT NULL DEFAULT '#e11d48',
      last_synced_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_ical_feeds_user ON ical_feeds(user_id);

    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feed_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      uid TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL,
      end_date TEXT,
      all_day INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'Termin',
      color TEXT NOT NULL DEFAULT '#0ea5e9',
      is_exam INTEGER NOT NULL DEFAULT 0,
      subject_hint TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(feed_id, uid, start_date),
      FOREIGN KEY (feed_id) REFERENCES ical_feeds(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_calendar_events_user_start ON calendar_events(user_id, start_date);

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sent_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_uid TEXT NOT NULL,
      event_date TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      sent_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, event_uid, event_date, rule_type),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      author_name TEXT NOT NULL DEFAULT 'Anonym',
      category TEXT NOT NULL CHECK(category IN ('Vorschlag', 'Bug-Report')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Neu',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS timetable_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 1 AND 5),
      period INTEGER NOT NULL CHECK(period BETWEEN 1 AND 10),
      subject_short TEXT NOT NULL,
      room TEXT NOT NULL DEFAULT '',
      teacher TEXT NOT NULL DEFAULT '',
      UNIQUE(user_id, day_of_week, period),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      subject_short TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      due_date TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'normal',
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);

    CREATE TABLE IF NOT EXISTS oauth_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL CHECK(provider IN ('discord', 'google')),
      provider_id TEXT NOT NULL,
      display_name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(provider, provider_id)
    );

    CREATE TABLE IF NOT EXISTS user_sync_data (
      user_id INTEGER PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES oauth_users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS parent_share_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      profile_id TEXT NOT NULL DEFAULT 'default',
      share_code TEXT NOT NULL UNIQUE,
      pin_hash TEXT,
      permissions TEXT NOT NULL DEFAULT 'read_only',
      allow_scans INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_parent_share_code ON parent_share_links(share_code);

    CREATE TABLE IF NOT EXISTS grade_scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      grade_id INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      page_order INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (grade_id) REFERENCES grades(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_grade_scans_grade ON grade_scans(grade_id);
  `);

  // Migrate legacy feedback table if it has the old restrictive CHECK constraint on status
  const fbSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='feedback'")
    .get() as { sql?: string } | undefined;
  if (fbSql?.sql && fbSql.sql.includes("CHECK(status IN ('Neu', 'Geplant', 'Umgesetzt'))")) {
    db.exec(`
      CREATE TABLE feedback_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        author_name TEXT NOT NULL DEFAULT 'Anonym',
        category TEXT NOT NULL CHECK(category IN ('Vorschlag', 'Bug-Report')),
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Neu',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      );
      INSERT INTO feedback_new SELECT * FROM feedback;
      DROP TABLE feedback;
      ALTER TABLE feedback_new RENAME TO feedback;
    `);
  }

  // Migrate legacy sent_notifications table (which had event_id + ON DELETE CASCADE)
  const sentCols = db.prepare('PRAGMA table_info(sent_notifications)').all() as Array<{ name: string }>;
  if (sentCols.some((c) => c.name === 'event_id')) {
    db.exec(`
      DROP TABLE sent_notifications;
      CREATE TABLE sent_notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        event_uid TEXT NOT NULL,
        event_date TEXT NOT NULL,
        rule_type TEXT NOT NULL,
        sent_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(user_id, event_uid, event_date, rule_type),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
  }

  // Safe additive migrations for all Bavarian school types, 0-15 points, semester & weighting modes
  const ensureColumn = (table: string, col: string, def: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  };

  ensureColumn('users', 'school_type', `TEXT NOT NULL DEFAULT 'realschule'`);
  ensureColumn('users', 'grading_scale', `TEXT NOT NULL DEFAULT '1-6'`);
  ensureColumn('users', 'branch', `TEXT NOT NULL DEFAULT 'I'`);
  ensureColumn('subjects', 'weighting_mode', `TEXT NOT NULL DEFAULT '2:1'`);
  ensureColumn('grades', 'semester', `TEXT NOT NULL DEFAULT '1'`);
  ensureColumn('grades', 'tendency', `TEXT NOT NULL DEFAULT ''`);
}
