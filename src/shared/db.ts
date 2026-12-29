import Database from "@tauri-apps/plugin-sql";

async function open() {
  // A relative path is stored in the app's own data folder for each user.
  // Development and installed builds use separate files so testing in
  // `tauri dev` never touches the real planner data.
  const dbFile = import.meta.env.DEV ? "planner.db" : "breeze.db";
  const db = await Database.load(`sqlite:${dbFile}`);
  await db.execute(`CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    week TEXT NOT NULL,
    date TEXT,
    isDone INTEGER NOT NULL DEFAULT 0,
    isPriority INTEGER NOT NULL DEFAULT 0,
    completedAt TEXT)`);
  const itemColumns = await db.select<{ name: string }[]>("PRAGMA table_info(items)");
  if (!itemColumns.some((c) => c.name === "completedAt")) {
    await db.execute("ALTER TABLE items ADD COLUMN completedAt TEXT");
  }
  await db.execute(`CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    createdOn TEXT NOT NULL DEFAULT '0000-01-01',
    stoppedOn TEXT)`);
  const habitColumns = await db.select<{ name: string }[]>("PRAGMA table_info(habits)");
  if (!habitColumns.some((c) => c.name === "createdOn")) {
    await db.execute("ALTER TABLE habits ADD COLUMN createdOn TEXT NOT NULL DEFAULT '0000-01-01'");
  }
  if (!habitColumns.some((c) => c.name === "stoppedOn")) {
    await db.execute("ALTER TABLE habits ADD COLUMN stoppedOn TEXT");
  }
  await db.execute("CREATE TABLE IF NOT EXISTS habitLog (habitId INTEGER NOT NULL, date TEXT NOT NULL, PRIMARY KEY (habitId, date))");
  await db.execute(`CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('day', 'month', 'year')),
    period TEXT NOT NULL,
    isDone INTEGER NOT NULL DEFAULT 0,
    completedAt TEXT)`);
  const goalColumns = await db.select<{ name: string }[]>("PRAGMA table_info(goals)");
  if (!goalColumns.some((c) => c.name === "completedAt")) {
    await db.execute("ALTER TABLE goals ADD COLUMN completedAt TEXT");
  }
  await db.execute("CREATE INDEX IF NOT EXISTS goals_scope_period ON goals (scope, period)");
  await db.execute(`CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '',
    series TEXT NOT NULL DEFAULT '',
    cover TEXT,
    finished TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 0,
    genre TEXT NOT NULL DEFAULT '',
    pages INTEGER,
    notes TEXT NOT NULL DEFAULT '',
    isbn TEXT NOT NULL DEFAULT '',
    price REAL,
    currency TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '')`);
  const bookColumns = await db.select<{ name: string }[]>("PRAGMA table_info(books)");
  if (!bookColumns.some((c) => c.name === "series")) {
    await db.execute("ALTER TABLE books ADD COLUMN series TEXT NOT NULL DEFAULT ''");
  }
  if (!bookColumns.some((c) => c.name === "isbn")) {
    await db.execute("ALTER TABLE books ADD COLUMN isbn TEXT NOT NULL DEFAULT ''");
  }
  if (!bookColumns.some((c) => c.name === "description")) {
    await db.execute("ALTER TABLE books ADD COLUMN description TEXT NOT NULL DEFAULT ''");
  }
  if (!bookColumns.some((c) => c.name === "price")) {
    await db.execute("ALTER TABLE books ADD COLUMN price REAL");
  }
  if (!bookColumns.some((c) => c.name === "currency")) {
    await db.execute("ALTER TABLE books ADD COLUMN currency TEXT NOT NULL DEFAULT ''");
  }
  await db.execute("CREATE INDEX IF NOT EXISTS books_finished ON books (finished)");
  // One reward ledger row per finished book, created when the book is first
  // seen. Rewards stay fixed if a book is edited and are deleted when the
  // book is removed from the library.
  await db.execute(`CREATE TABLE IF NOT EXISTS bookRewards (
    bookId INTEGER PRIMARY KEY,
    xp INTEGER NOT NULL,
    coins INTEGER NOT NULL)`);
  // The original orange tabby starts owned and active. Other cats are added
  // here when bought; active controls whether an owned cat roams the library.
  await db.execute(`CREATE TABLE IF NOT EXISTS ownedCats (
    catId TEXT PRIMARY KEY,
    active INTEGER NOT NULL DEFAULT 1,
    pricePaid INTEGER NOT NULL DEFAULT 0)`);
  await db.execute(
    "INSERT OR IGNORE INTO ownedCats (catId, active, pricePaid) VALUES ('orange-tabby', 1, 0)",
  );
  await db.execute(`CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    mealType TEXT NOT NULL CHECK (mealType IN ('breakfast', 'lunch', 'dinner', 'snack')),
    text TEXT NOT NULL DEFAULT '',
    UNIQUE (date, mealType))`);
  await db.execute("CREATE INDEX IF NOT EXISTS meals_date ON meals (date)");
  await db.execute(`CREATE TABLE IF NOT EXISTS usageStreak (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    days INTEGER NOT NULL DEFAULT 0,
    lastDate TEXT NOT NULL DEFAULT '')`);
  await db.execute(`CREATE TABLE IF NOT EXISTS visionBoard (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    image TEXT,
    notes TEXT NOT NULL DEFAULT '')`);
  await db.execute(`CREATE TABLE IF NOT EXISTS customPages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0)`);
  await db.execute(`CREATE TABLE IF NOT EXISTS customPageComponents (
    pageId INTEGER NOT NULL,
    componentId TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (pageId, componentId))`);
  // Records one-time data migrations so they run at most once per database.
  await db.execute(`CREATE TABLE IF NOT EXISTS schemaMigrations (
    name TEXT PRIMARY KEY)`);
  return db;
}

let db: ReturnType<typeof open> | undefined;
export const getDb = () => (db ??= open());