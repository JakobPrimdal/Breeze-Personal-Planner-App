export interface Item {
  id: number;
  title: string;
  week: string; // Monday of the week, yyyy-mm-dd
  date: string | null; // null = priority without a day
  isDone: number; // SQLite has no boolean: 0 or 1
  isPriority: number;
  completedAt: string | null; // local yyyy-mm-dd when marked done; null while open
}
