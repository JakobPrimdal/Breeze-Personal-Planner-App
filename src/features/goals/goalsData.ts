import { getDb } from "../../shared/db";
import { key } from "../../shared/dates";

export type GoalScope = "day" | "month" | "year";

export interface Goal {
  id: number;
  title: string;
  scope: GoalScope;
  period: string; // day: yyyy-mm-dd, month: yyyy-mm, year: yyyy (local time)
  isDone: number;
  completedAt: string | null; // local yyyy-mm-dd when marked done; null while open
}

export async function getGoals(scope: GoalScope, period: string) {
  return (await getDb()).select<Goal[]>(
    "SELECT * FROM goals WHERE scope = $1 AND period = $2 ORDER BY id",
    [scope, period]);
}
export async function addGoal(title: string, scope: GoalScope, period: string) {
  await (await getDb()).execute(
    "INSERT INTO goals (title, scope, period) VALUES ($1, $2, $3)",
    [title, scope, period]);
}
export async function toggleGoal(g: Goal) {
  const isDone = g.isDone ? 0 : 1;
  const completedAt = isDone ? key(new Date()) : null;
  await (await getDb()).execute(
    "UPDATE goals SET isDone = $1, completedAt = $2 WHERE id = $3",
    [isDone, completedAt, g.id]);
}
export async function deleteGoal(id: number) {
  await (await getDb()).execute("DELETE FROM goals WHERE id = $1", [id]);
}
