import { getDb } from "../../shared/db";

export type GoalScope = "day" | "month" | "year";

export interface Goal {
  id: number;
  title: string;
  scope: GoalScope;
  period: string; // day: yyyy-mm-dd, month: yyyy-mm, year: yyyy (local time)
  isDone: number;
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
  await (await getDb()).execute("UPDATE goals SET isDone = $1 WHERE id = $2",
    [g.isDone ? 0 : 1, g.id]);
}
export async function deleteGoal(id: number) {
  await (await getDb()).execute("DELETE FROM goals WHERE id = $1", [id]);
}
