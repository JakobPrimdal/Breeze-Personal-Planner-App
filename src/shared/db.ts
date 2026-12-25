import Database from "@tauri-apps/plugin-sql";

// Injected by Vite from vite.config.ts: absolute path to <project root>/planner.db
declare const __PLANNER_DB_PATH__: string;

async function open() {
  const db = await Database.load(`sqlite:${__PLANNER_DB_PATH__}`);
  await db.execute(`CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    week TEXT NOT NULL,
    date TEXT,
    isDone INTEGER NOT NULL DEFAULT 0,
    isPriority INTEGER NOT NULL DEFAULT 0)`);
  await db.execute("CREATE TABLE IF NOT EXISTS habits (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)");
  await db.execute("CREATE TABLE IF NOT EXISTS habitLog (habitId INTEGER NOT NULL, date TEXT NOT NULL, PRIMARY KEY (habitId, date))");
  await db.execute(`CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('day', 'month', 'year')),
    period TEXT NOT NULL,
    isDone INTEGER NOT NULL DEFAULT 0)`);
  await db.execute("CREATE INDEX IF NOT EXISTS goals_scope_period ON goals (scope, period)");
  await db.execute(`CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '',
    cover TEXT,
    finished TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 0,
    genre TEXT NOT NULL DEFAULT '',
    pages INTEGER,
    notes TEXT NOT NULL DEFAULT '')`);
  await db.execute("CREATE INDEX IF NOT EXISTS books_finished ON books (finished)");
  return db;
}

let db: ReturnType<typeof open> | undefined;
export const getDb = () => (db ??= open());
