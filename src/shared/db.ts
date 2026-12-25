import Database from "@tauri-apps/plugin-sql";

async function open() {
  const db = await Database.load("sqlite:planner.db");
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
