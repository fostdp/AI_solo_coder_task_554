import initSqlJs, { Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, '../../data/ice-simulator.db');
const DB_DIR = path.dirname(DB_PATH);

let db: Database | null = null;

export async function initDatabase(): Promise<Database> {
  if (db) return db;

  const SQL = await initSqlJs();

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  createTables(db);
  saveDatabase();

  return db;
}

function createTables(database: Database): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS ice_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      temperature REAL NOT NULL,
      water_content REAL NOT NULL,
      sim_time REAL NOT NULL DEFAULT 0,
      ice_type TEXT NOT NULL CHECK(ice_type IN ('rime', 'glaze')),
      ice_thickness REAL NOT NULL DEFAULT 0,
      lift_coeff REAL NOT NULL DEFAULT 0,
      drag_coeff REAL NOT NULL DEFAULT 0,
      lift_drag_ratio REAL NOT NULL DEFAULT 0,
      ice_shape TEXT NOT NULL,
      is_shedding_event INTEGER NOT NULL DEFAULT 0,
      event_type TEXT,
      ice_mass_lost REAL DEFAULT 0,
      thickness_reduction REAL DEFAULT 0,
      lift_recovery REAL DEFAULT 0,
      drag_reduction REAL DEFAULT 0
    )
  `);

  database.run(`
    CREATE TABLE IF NOT EXISTS ice_shedding_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snapshot_id INTEGER,
      event_type TEXT NOT NULL CHECK(event_type IN ('shedding', 'melting', 'sublimation')),
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      ice_mass_lost REAL NOT NULL DEFAULT 0,
      thickness_reduction REAL NOT NULL DEFAULT 0,
      lift_recovery REAL NOT NULL DEFAULT 0,
      drag_reduction REAL NOT NULL DEFAULT 0,
      temperature REAL NOT NULL,
      water_content REAL NOT NULL,
      FOREIGN KEY (snapshot_id) REFERENCES ice_snapshots(id) ON DELETE CASCADE
    )
  `);

  database.run(`
    CREATE INDEX IF NOT EXISTS idx_snapshots_created ON ice_snapshots(created_at DESC)
  `);

  database.run(`
    CREATE INDEX IF NOT EXISTS idx_shedding_events_time ON ice_shedding_events(timestamp DESC)
  `);

  database.run(`
    CREATE INDEX IF NOT EXISTS idx_snapshots_event_type ON ice_snapshots(is_shedding_event)
  `);
}

export function saveDatabase(): void {
  if (!db) return;
  
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

export function getDatabase(): Database | null {
  return db;
}

export default initDatabase;
