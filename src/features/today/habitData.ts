import { getDb } from "../../shared/db";

export interface Habit { id: number; name: string; done: number }
export interface HabitInfo {
  id: number;
  name: string;
  createdOn: string; // local yyyy-mm-dd, inclusive
  stoppedOn: string | null; // local yyyy-mm-dd, exclusive; null = still tracking
}
export interface HabitLogEntry { habitId: number; date: string }

export async function getHabits(date: string) {
  return (await getDb()).select<Habit[]>(
    `SELECT id, name, EXISTS(SELECT 1 FROM habitLog WHERE habitId = habits.id AND date = $1) AS done
       FROM habits
      WHERE createdOn <= $1 AND (stoppedOn IS NULL OR stoppedOn > $1)
      ORDER BY id`,
    [date]);
}
export async function getAllHabits() {
  return (await getDb()).select<HabitInfo[]>(
    "SELECT id, name, createdOn, stoppedOn FROM habits ORDER BY id");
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
export async function addHabit(name: string, date: string) {
  await (await getDb()).execute(
    "INSERT INTO habits (name, createdOn) VALUES ($1, $2)",
    [name, date]);
}
export async function setHabitDone(habitId: number, date: string, done: boolean) {
  await (await getDb()).execute(
    done ? "INSERT OR IGNORE INTO habitLog (habitId, date) VALUES ($1, $2)"
         : "DELETE FROM habitLog WHERE habitId = $1 AND date = $2",
    [habitId, date]);
}
export async function toggleHabit(h: Habit, date: string) {
  await setHabitDone(h.id, date, !h.done);
}
export async function stopHabit(id: number, date: string) {
  await (await getDb()).execute(
    "UPDATE habits SET stoppedOn = $1 WHERE id = $2 AND stoppedOn IS NULL",
    [date, id]);
}
export async function deleteHabit(id: number) {
  const db = await getDb();
  await db.execute("DELETE FROM habitLog WHERE habitId = $1", [id]);
  await db.execute("DELETE FROM habits WHERE id = $1", [id]);
}
