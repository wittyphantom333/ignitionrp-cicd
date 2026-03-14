import Database from 'better-sqlite3';
import path from 'path';
import { hashSync } from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

const DB_PATH = path.join(process.cwd(), 'data', 'ignitionrp.db');

// Ensure the data directory exists
import fs from 'fs';
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    cfx_id TEXT UNIQUE,
    cfx_name TEXT,
    avatar_url TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    description TEXT,
    is_secret INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 1,
    -- Gogs repo config
    gogs_url TEXT NOT NULL DEFAULT '',
    gogs_token TEXT NOT NULL DEFAULT '',
    gogs_owner TEXT NOT NULL DEFAULT '',
    gogs_repo TEXT NOT NULL DEFAULT '',
    gogs_base_branch TEXT NOT NULL DEFAULT 'main',
    gogs_dev_branch TEXT NOT NULL DEFAULT 'dev',
    -- Git author identity (used for commits)
    git_author_name TEXT NOT NULL DEFAULT '',
    git_author_email TEXT NOT NULL DEFAULT '',
    -- Dev SSH config
    dev_host TEXT NOT NULL DEFAULT '',
    dev_port INTEGER NOT NULL DEFAULT 22,
    dev_username TEXT NOT NULL DEFAULT '',
    dev_password TEXT NOT NULL DEFAULT '',
    dev_private_key TEXT NOT NULL DEFAULT '',
    dev_repo_path TEXT NOT NULL DEFAULT '',
    -- Prod SSH config
    prod_host TEXT NOT NULL DEFAULT '',
    prod_port INTEGER NOT NULL DEFAULT 22,
    prod_username TEXT NOT NULL DEFAULT '',
    prod_password TEXT NOT NULL DEFAULT '',
    prod_private_key TEXT NOT NULL DEFAULT '',
    prod_repo_path TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS deployments (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    branch_source TEXT,
    branch_target TEXT,
    commit_message TEXT,
    pr_number INTEGER,
    pr_url TEXT,
    initiated_by TEXT NOT NULL,
    steps_completed TEXT DEFAULT '[]',
    error_log TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at TEXT,
    FOREIGN KEY (initiated_by) REFERENCES users(id),
    FOREIGN KEY (project_id) REFERENCES projects(id)
  );

  CREATE TABLE IF NOT EXISTS deployment_logs (
    id TEXT PRIMARY KEY,
    deployment_id TEXT NOT NULL,
    step TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    output TEXT,
    error TEXT,
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at TEXT,
    FOREIGN KEY (deployment_id) REFERENCES deployments(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS allowed_cfx_users (
    id TEXT PRIMARY KEY,
    cfx_identifier TEXT UNIQUE NOT NULL,
    cfx_name TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    added_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Migration: add project_id column to deployments if missing (existing DBs)
try {
  const cols = db.prepare("PRAGMA table_info(deployments)").all() as { name: string }[];
  if (!cols.some(c => c.name === 'project_id')) {
    db.exec("ALTER TABLE deployments ADD COLUMN project_id TEXT NOT NULL DEFAULT ''");
  }
} catch {
  // ignore – table may not exist yet on first run
}

// Migration: add git_author_name / git_author_email to projects if missing
try {
  const pcols = db.prepare("PRAGMA table_info(projects)").all() as { name: string }[];
  if (!pcols.some(c => c.name === 'git_author_name')) {
    db.exec("ALTER TABLE projects ADD COLUMN git_author_name TEXT NOT NULL DEFAULT ''");
  }
  if (!pcols.some(c => c.name === 'git_author_email')) {
    db.exec("ALTER TABLE projects ADD COLUMN git_author_email TEXT NOT NULL DEFAULT ''");
  }
} catch {
  // ignore
}

// Seed default master account if none exists
const masterExists = db.prepare('SELECT COUNT(*) as count FROM users WHERE role = ?').get('admin') as { count: number };
if (masterExists.count === 0) {
  const id = uuidv4();
  const hash = hashSync('admin', 12);
  db.prepare(
    'INSERT OR IGNORE INTO users (id, username, password_hash, display_name, role) VALUES (?, ?, ?, ?, ?)'
  ).run(id, 'admin', hash, 'Master Admin', 'admin');
}

// Seed default settings (global only – per-repo settings live in projects table)
const defaultSettings: { key: string; value: string; category: string; description: string; is_secret: number }[] = [
  { key: 'app_url', value: 'http://localhost:3000', category: 'general', description: 'Application URL', is_secret: 0 },
  { key: 'auth_secret', value: uuidv4() + uuidv4(), category: 'general', description: 'Secret key for session encryption (auto-generated)', is_secret: 1 },
];

const insertSetting = db.prepare(
  'INSERT OR IGNORE INTO settings (key, value, category, description, is_secret) VALUES (?, ?, ?, ?, ?)'
);

for (const s of defaultSettings) {
  insertSetting.run(s.key, s.value, s.category, s.description, s.is_secret);
}

export default db;

// ─── Settings helpers ────────────────────────────────────────────────
export function getSetting(key: string): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? '';
}

export function getSettingsByCategory(category: string): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings WHERE category = ?').all(category) as { key: string; value: string }[];
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export function getAllSettings(): { key: string; value: string; category: string; description: string; is_secret: number }[] {
  return db.prepare('SELECT key, value, category, description, is_secret FROM settings ORDER BY category, key').all() as {
    key: string; value: string; category: string; description: string; is_secret: number;
  }[];
}

export function updateSetting(key: string, value: string): void {
  db.prepare("UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ?").run(value, key);
}

export function updateSettings(settings: Record<string, string>): void {
  const update = db.prepare("UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ?");
  const transaction = db.transaction((entries: [string, string][]) => {
    for (const [key, value] of entries) {
      update.run(value, key);
    }
  });
  transaction(Object.entries(settings));
}

// ─── Project type & helpers ──────────────────────────────────────────
export interface Project {
  id: string;
  name: string;
  description: string;
  enabled: number;
  gogs_url: string;
  gogs_token: string;
  gogs_owner: string;
  gogs_repo: string;
  gogs_base_branch: string;
  gogs_dev_branch: string;
  git_author_name: string;
  git_author_email: string;
  dev_host: string;
  dev_port: number;
  dev_username: string;
  dev_password: string;
  dev_private_key: string;
  dev_repo_path: string;
  prod_host: string;
  prod_port: number;
  prod_username: string;
  prod_password: string;
  prod_private_key: string;
  prod_repo_path: string;
  created_at: string;
  updated_at: string;
}

export function getProjects(): Project[] {
  return db.prepare('SELECT * FROM projects ORDER BY name ASC').all() as Project[];
}

export function getEnabledProjects(): Project[] {
  return db.prepare('SELECT * FROM projects WHERE enabled = 1 ORDER BY name ASC').all() as Project[];
}

export function getProject(id: string): Project | undefined {
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Project | undefined;
}

export function createProject(data: Partial<Project> & { name: string }): Project {
  const id = uuidv4();
  const fields = [
    'id', 'name', 'description', 'enabled',
    'gogs_url', 'gogs_token', 'gogs_owner', 'gogs_repo', 'gogs_base_branch', 'gogs_dev_branch',
    'git_author_name', 'git_author_email',
    'dev_host', 'dev_port', 'dev_username', 'dev_password', 'dev_private_key', 'dev_repo_path',
    'prod_host', 'prod_port', 'prod_username', 'prod_password', 'prod_private_key', 'prod_repo_path',
  ];

  const values: Record<string, unknown> = { id, name: data.name };
  for (const f of fields) {
    if (f === 'id') continue;
    if (data[f as keyof Project] !== undefined) {
      values[f] = data[f as keyof Project];
    }
  }

  const cols = Object.keys(values);
  const placeholders = cols.map(() => '?').join(', ');
  db.prepare(`INSERT INTO projects (${cols.join(', ')}) VALUES (${placeholders})`).run(...cols.map(c => values[c]));
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Project;
}

export function updateProject(id: string, data: Partial<Project>): Project | undefined {
  const sets: string[] = ["updated_at = datetime('now')"];
  const vals: unknown[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (key === 'id' || key === 'created_at') continue;
    sets.push(`${key} = ?`);
    vals.push(value);
  }
  vals.push(id);
  db.prepare(`UPDATE projects SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Project | undefined;
}

export function deleteProject(id: string): void {
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}
