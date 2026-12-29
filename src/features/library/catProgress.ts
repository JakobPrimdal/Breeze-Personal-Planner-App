import { getDb } from "../../shared/db";

export const XP_PER_LEVEL = 100;

export interface CatUnlock {
  level: number;
  price: number;
}

// The orange tabby is owned from the start. The remaining cats are grouped
// across three unlock levels (2-4), and every cat on the same level costs the
// same number of coins. Prices are set so a level-up alone is not enough to
// afford the next cat; readers need to keep finishing books to earn coins.
export const catUnlocks: Record<string, CatUnlock> = {
  "orange-tabby": { level: 1, price: 0 },
  "brown-cat": { level: 2, price: 50 },
  "gismo-cat": { level: 2, price: 50 },
  "grey-kitten-cat": { level: 2, price: 50 },
  "grey-tabby-cat": { level: 3, price: 100 },
  "red-fluffy-cat": { level: 3, price: 100 },
  "red-white-cat": { level: 3, price: 100 },
  "siamese-cat": { level: 4, price: 150 },
  "tjalfe-cat": { level: 4, price: 150 },
};

export interface OwnedCat {
  catId: string;
  active: boolean;
}

export interface CatProgress {
  xp: number;
  level: number;
  xpIntoLevel: number;
  coinsEarned: number;
  coinsSpent: number;
  coins: number;
  owned: OwnedCat[];
}

export function levelForXp(xp: number) {
  return 1 + Math.floor(Math.max(0, xp) / XP_PER_LEVEL);
}

export function rewardsForBook(pages: number | null) {
  const pageCount = Math.max(0, Math.floor(pages ?? 0));
  return {
    xp: 2 + Math.floor(pageCount / 50),
    coins: 1 + Math.floor(pageCount / 100),
  };
}

const CAT_ECONOMY_MIGRATION = "cat-economy-rebalance";

// Recalculates every existing reward and reprices owned cats once for the
// harder economy, so current XP, levels and coins also reflect the new values.
// The marker keeps later edits and purchases from being recalculated again.
async function migrateCatEconomy() {
  const db = await getDb();
  const applied = await db.select<{ name: string }[]>(
    "SELECT name FROM schemaMigrations WHERE name = $1",
    [CAT_ECONOMY_MIGRATION],
  );
  if (applied.length > 0) return;
  const books = await db.select<{ id: number; pages: number | null }[]>(
    "SELECT id, pages FROM books",
  );
  for (const book of books) {
    const reward = rewardsForBook(book.pages);
    await db.execute(
      "UPDATE bookRewards SET xp = $1, coins = $2 WHERE bookId = $3",
      [reward.xp, reward.coins, book.id],
    );
  }
  for (const [catId, unlock] of Object.entries(catUnlocks)) {
    await db.execute(
      "UPDATE ownedCats SET pricePaid = $1 WHERE catId = $2",
      [unlock.price, catId],
    );
  }
  await db.execute(
    "INSERT OR IGNORE INTO schemaMigrations (name) VALUES ($1)",
    [CAT_ECONOMY_MIGRATION],
  );
}

// Awards every finished book that does not yet have a reward row, so books
// already in the library count retroactively. Existing rewards stay fixed
// when a book is later edited, and rewards for removed books are cleaned up.
// Bought cats are never removed here.
export async function syncBookRewards() {
  await migrateCatEconomy();
  const db = await getDb();
  await db.execute("DELETE FROM bookRewards WHERE bookId NOT IN (SELECT id FROM books)");
  const books = await db.select<{ id: number; pages: number | null }[]>(
    "SELECT id, pages FROM books",
  );
  const awarded = await db.select<{ bookId: number }[]>("SELECT bookId FROM bookRewards");
  const known = new Set(awarded.map((row) => row.bookId));
  for (const book of books) {
    if (known.has(book.id)) continue;
    const reward = rewardsForBook(book.pages);
    await db.execute(
      "INSERT OR IGNORE INTO bookRewards (bookId, xp, coins) VALUES ($1, $2, $3)",
      [book.id, reward.xp, reward.coins],
    );
  }
}

export async function getCatProgress(): Promise<CatProgress> {
  await migrateCatEconomy();
  const db = await getDb();
  const [totals] = await db.select<{ xp: number; coins: number }[]>(
    "SELECT COALESCE(SUM(xp), 0) AS xp, COALESCE(SUM(coins), 0) AS coins FROM bookRewards",
  );
  const [spent] = await db.select<{ total: number }[]>(
    "SELECT COALESCE(SUM(pricePaid), 0) AS total FROM ownedCats",
  );
  const ownedRows = await db.select<{ catId: string; active: number }[]>(
    "SELECT catId, active FROM ownedCats ORDER BY rowid",
  );
  const xp = totals?.xp ?? 0;
  const coinsEarned = totals?.coins ?? 0;
  const coinsSpent = spent?.total ?? 0;
  return {
    xp,
    level: levelForXp(xp),
    xpIntoLevel: xp % XP_PER_LEVEL,
    coinsEarned,
    coinsSpent,
    coins: Math.max(0, coinsEarned - coinsSpent),
    owned: ownedRows.map((row) => ({ catId: row.catId, active: row.active === 1 })),
  };
}

export async function buyCat(catId: string) {
  const unlock = catUnlocks[catId];
  if (!unlock) throw new Error("Unknown cat.");
  if (unlock.level <= 1) return;
  const progress = await getCatProgress();
  if (progress.owned.some((cat) => cat.catId === catId)) return;
  if (progress.level < unlock.level) {
    throw new Error(`Reach level ${unlock.level} to buy this cat.`);
  }
  if (progress.coins < unlock.price) {
    throw new Error("Not enough coins for this cat yet.");
  }
  await (await getDb()).execute(
    "INSERT OR IGNORE INTO ownedCats (catId, active, pricePaid) VALUES ($1, 1, $2)",
    [catId, unlock.price],
  );
}

export async function setCatActive(catId: string, active: boolean) {
  await (await getDb()).execute(
    "UPDATE ownedCats SET active = $1 WHERE catId = $2",
    [active ? 1 : 0, catId],
  );
}
