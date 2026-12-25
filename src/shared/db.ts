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
  return db;
}

let db: ReturnType<typeof open> | undefined;
export const getDb = () => (db ??= open());
