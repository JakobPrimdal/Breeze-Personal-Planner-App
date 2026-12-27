import { getDb } from "../../shared/db";

export interface Habit { id: number; name: string; done: number }
export interface HabitInfo { id: number; name: string }
export interface HabitLogEntry { habitId: number; date: string }

export async function getHabits(date: string) {
  return (await getDb()).select<Habit[]>(
    "SELECT id, name, EXISTS(SELECT 1 FROM habitLog WHERE habitId = habits.id AND date = $1) AS done FROM habits ORDER BY id",
    [date]);
}
export async function getAllHabits() {
  return (await getDb()).select<HabitInfo[]>("SELECT id, name FROM habits ORDER BY id");
}
export async function getHabitLogs(from: string, to: string) {
  return (await getDb()).select<HabitLogEntry[]>(
    `SELECT l.habitId AS habitId, l.date AS date
       FROM habitLog l JOIN habits h ON h.id = l.habitId
      WHERE l.date >= $1 AND l.date <= $2
      ORDER BY l.date, l.habitId`,
    [from, to]);
}
export async function getHabitCounts(from: string, to: string) {
  return (await getDb()).select<{ date: string; done: number }[]>(
    `SELECT l.date AS date, COUNT(*) AS done
       FROM habitLog l JOIN habits h ON h.id = l.habitId
      WHERE l.date >= $1 AND l.date <= $2
      GROUP BY l.date`,
    [from, to]);
}
export async function addHabit(name: string) {
  await (await getDb()).execute("INSERT INTO habits (name) VALUES ($1)", [name]);
}
export async function toggleHabit(h: Habit, date: string) {
  await (await getDb()).execute(
    h.done ? "DELETE FROM habitLog WHERE habitId = $1 AND date = $2"
           : "INSERT OR IGNORE INTO habitLog (habitId, date) VALUES ($1, $2)",
    [h.id, date]);
}
export async function deleteHabit(id: number) {
  const db = await getDb();
  await db.execute("DELETE FROM habitLog WHERE habitId = $1", [id]);
  await db.execute("DELETE FROM habits WHERE id = $1", [id]);
}
