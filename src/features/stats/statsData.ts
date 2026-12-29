import { getDb } from "../../shared/db";

export interface StatsRange {
  from: string; // local yyyy-mm-dd, inclusive
  to: string; // local yyyy-mm-dd, inclusive
}

export interface GoalStats {
  total: number;
  day: number;
  month: number;
  year: number;
}

export interface StatsSummary {
  todos: number;
  habits: number;
  goals: GoalStats;
}

// Older done rows have no completedAt, so fall back to the date the item was
// scheduled for (or its week for undated priorities) and the goal's period.
const ITEM_DONE_DATE = "COALESCE(completedAt, date, week)";
const GOAL_DONE_DATE =
  "COALESCE(completedAt, CASE scope WHEN 'month' THEN period || '-01' WHEN 'year' THEN period || '-01-01' ELSE period END)";

export async function getStats(range: StatsRange | null): Promise<StatsSummary> {
  const db = await getDb();

  async function count(sql: string, params: string[]) {
    const rows = await db.select<{ count: number }[]>(sql, params);
    return rows[0]?.count ?? 0;
  }

  const todoWhere = range ? `WHERE isDone = 1 AND ${ITEM_DONE_DATE} >= $1 AND ${ITEM_DONE_DATE} <= $2` : "WHERE isDone = 1";
  const habitWhere = range ? "WHERE l.date >= $1 AND l.date <= $2" : "";
  const goalWhere = range ? `WHERE isDone = 1 AND ${GOAL_DONE_DATE} >= $1 AND ${GOAL_DONE_DATE} <= $2` : "WHERE isDone = 1";
  const params = range ? [range.from, range.to] : [];

  const [todos, habits, goalRows] = await Promise.all([
    count(`SELECT COUNT(*) AS count FROM items ${todoWhere}`, params),
    count(`SELECT COUNT(*) AS count FROM habitLog l JOIN habits h ON h.id = l.habitId ${habitWhere}`, params),
    db.select<{ scope: string; count: number }[]>(
      `SELECT scope, COUNT(*) AS count FROM goals ${goalWhere} GROUP BY scope`, params),
  ]);

  const goals: GoalStats = { total: 0, day: 0, month: 0, year: 0 };
  for (const row of goalRows) {
    const n = row.count ?? 0;
    if (row.scope === "day") goals.day = n;
    else if (row.scope === "month") goals.month = n;
    else if (row.scope === "year") goals.year = n;
    goals.total += n;
  }

  return { todos, habits, goals };
}
