export type CustomComponentId =
  | "today-todos"
  | "habits"
  | "progress"
  | "daily-goals"
  | "library";

export interface CustomComponentOption {
  id: CustomComponentId;
  name: string;
  description: string;
}

export const customComponents: CustomComponentOption[] = [
  { id: "today-todos", name: "Today's to-dos", description: "Today's to-do list with checkboxes, priorities, and quick add." },
  { id: "habits", name: "Habits", description: "Today's habit checklist with progress and add/delete." },
  { id: "progress", name: "Progress donut", description: "A donut chart showing how much of today is done." },
  { id: "daily-goals", name: "Daily goals", description: "Today's goals with checkboxes and quick add." },
  { id: "library", name: "Library shelf", description: "Your finished books, displayed as covers." },
];

export function isCustomComponentId(value: string): value is CustomComponentId {
  return customComponents.some((c) => c.id === value);
}
