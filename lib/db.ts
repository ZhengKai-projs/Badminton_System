import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'data', 'scheduler.db');

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
    initSchema(_db);
  }
  return _db;
}

function colExists(db: Database.Database, table: string, col: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return cols.some(c => c.name === col);
}

function addCol(db: Database.Database, table: string, col: string, type: string, def = 'NULL') {
  if (!colExists(db, table, col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type} DEFAULT ${def}`);
  }
}

function initSchema(db: Database.Database) {
  // ── Core tables (original) ──────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS coaches (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      name  TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#2d6a4f'
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      start_datetime       TEXT,
      end_datetime         TEXT,
      coach_id             INTEGER REFERENCES coaches(id) ON DELETE SET NULL,
      rrule                TEXT,
      recurrence_master_id INTEGER REFERENCES sessions(id) ON DELETE CASCADE,
      original_start       TEXT,
      is_cancelled         INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS session_members (
      session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      member_id  INTEGER NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
      PRIMARY KEY (session_id, member_id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // ── New tables ───────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS class_types (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      name  TEXT NOT NULL,
      type  TEXT NOT NULL DEFAULT 'school',
      rate  REAL NOT NULL DEFAULT 80,
      color TEXT NOT NULL DEFAULT 'school'
    );

    CREATE TABLE IF NOT EXISTS session_coaches (
      session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      coach_id   INTEGER NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
      PRIMARY KEY (session_id, coach_id)
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      coach_id         INTEGER NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
      month            INTEGER NOT NULL,
      year             INTEGER NOT NULL,
      total            REAL NOT NULL DEFAULT 0,
      adjustment       REAL NOT NULL DEFAULT 0,
      adjustment_note  TEXT,
      status           TEXT NOT NULL DEFAULT 'draft'
    );
  `);

  // ── Migrate coaches table ────────────────────────────────────────────────
  addCol(db, 'coaches', 'email', 'TEXT', "''");
  addCol(db, 'coaches', 'phone', 'TEXT', "''");
  addCol(db, 'coaches', 'role',  'TEXT', "'Coach'");
  addCol(db, 'coaches', 'active','INTEGER', '1');

  // ── Migrate sessions table ───────────────────────────────────────────────
  addCol(db, 'sessions', 'date',          'TEXT', 'NULL');
  addCol(db, 'sessions', 'start_time',    'TEXT', 'NULL');
  addCol(db, 'sessions', 'end_time',      'TEXT', 'NULL');
  addCol(db, 'sessions', 'venue',         'TEXT', 'NULL');
  addCol(db, 'sessions', 'class_type_id', 'INTEGER', 'NULL');
  addCol(db, 'sessions', 'status',        'TEXT', "'scheduled'");
  addCol(db, 'sessions', 'remarks',       'TEXT', 'NULL');

  // ── Data migration: derive date/time from old start_datetime ─────────────
  db.exec(`
    UPDATE sessions
    SET
      date       = substr(start_datetime, 1, 10),
      start_time = substr(start_datetime, 12, 5),
      end_time   = substr(end_datetime,   12, 5)
    WHERE date IS NULL AND start_datetime IS NOT NULL;
  `);

  // ── Data migration: seed session_coaches from old coach_id ───────────────
  const orphaned = db.prepare(`
    SELECT s.id, s.coach_id FROM sessions s
    WHERE s.coach_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM session_coaches sc WHERE sc.session_id = s.id)
  `).all() as { id: number; coach_id: number }[];
  for (const row of orphaned) {
    db.prepare('INSERT OR IGNORE INTO session_coaches (session_id, coach_id) VALUES (?,?)').run(row.id, row.coach_id);
  }

  // ── Seed default class types if none exist ───────────────────────────────
  const ctCount = (db.prepare('SELECT COUNT(*) as n FROM class_types').get() as { n: number }).n;
  if (ctCount === 0) {
    db.exec(`
      INSERT INTO class_types (name, type, rate, color) VALUES
        ('School Project (2hr)',   'school',      80,  'school'),
        ('School Project (3.5hr)', 'school',      120, 'school'),
        ('Private Group Class',    'private',     100, 'private'),
        ('Competition / NSG',      'competition', 90,  'competition');
    `);
  }
}
