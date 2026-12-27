import { getDb } from "../../shared/db";

export async function getUsageDays(): Promise<number> {
  const rows = await (await getDb()).select<{ days: number }[]>(
    "SELECT days FROM usageStreak WHERE id = 1");
  return rows[0]?.days ?? 0;
}

// Count at most one use per local calendar day
export async function recordUsageDay(date: string) {
  await (await getDb()).execute(
    `INSERT INTO usageStreak (id, days, lastDate) VALUES (1, 1, $1)
     ON CONFLICT(id) DO UPDATE SET
       days = usageStreak.days + 1,
       lastDate = excluded.lastDate
     WHERE usageStreak.lastDate <> excluded.lastDate`,
    [date]);
}
