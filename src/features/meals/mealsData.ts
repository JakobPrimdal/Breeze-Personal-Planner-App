import { getDb } from "../../shared/db";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface Meal {
  id: number;
  date: string; // local yyyy-mm-dd
  mealType: MealType;
  text: string;
}

export type MealEntry = Pick<Meal, "date" | "mealType" | "text">;

export async function getMeals(from: string, to: string) {
  return (await getDb()).select<Meal[]>(
    "SELECT * FROM meals WHERE date >= $1 AND date <= $2 ORDER BY date, mealType",
    [from, to]);
}

export async function setMeal(date: string, mealType: MealType, text: string) {
  const db = await getDb();
  if (!text.trim()) {
    await db.execute("DELETE FROM meals WHERE date = $1 AND mealType = $2", [date, mealType]);
    return;
  }
  await db.execute(
    `INSERT INTO meals (date, mealType, text)
     VALUES ($1, $2, $3)
     ON CONFLICT(date, mealType) DO UPDATE SET text = excluded.text`,
    [date, mealType, text]);
}
