import { getDb } from "../../shared/db";
import { key } from "../../shared/dates";
import type { Item } from "../../shared/types";

export async function getWeek(week: string) {
  return (await getDb()).select<Item[]>("SELECT * FROM items WHERE week = $1 ORDER BY id", [week]);
}
// All dated items in an inclusive date range, for the month calendar
export async function getItemsInRange(from: string, to: string) {
  return (await getDb()).select<Item[]>(
    "SELECT * FROM items WHERE date IS NOT NULL AND date >= $1 AND date <= $2 ORDER BY date, id",
    [from, to]);
}
export async function addItem(title: string, week: string, date: string | null, isPriority = date == null) {
  await (await getDb()).execute(
    "INSERT INTO items (title, week, date, isPriority) VALUES ($1, $2, $3, $4)",
    [title, week, date, isPriority ? 1 : 0]);
}
export async function updateItem(i: Item) {
  await (await getDb()).execute("UPDATE items SET isDone = $1, isPriority = $2 WHERE id = $3",
    [i.isDone, i.isPriority, i.id]);
}
export async function toggleItemDone(i: Item) {
  const isDone = i.isDone ? 0 : 1;
  const completedAt = isDone ? (i.completedAt ?? key(new Date())) : null;
  await (await getDb()).execute(
    "UPDATE items SET isDone = $1, completedAt = $2 WHERE id = $3",
    [isDone, completedAt, i.id]);
}
export async function deleteItem(id: number) {
  await (await getDb()).execute("DELETE FROM items WHERE id = $1", [id]);
}
