import type { NavPage } from "./NavIcon";

export const defaultNavPages: NavPage[] = [
  "Today", "This Week", "Calendar", "Goals", "Vision Board", "Habit Tracking", "Meals", "My Library",
];

const STORAGE_KEY = "planner-nav-order";

export function getStoredNavOrder(): NavPage[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved)) {
      const ordered: NavPage[] = [];
      for (const item of saved) {
        if (defaultNavPages.includes(item as NavPage) && !ordered.includes(item as NavPage)) {
          ordered.push(item as NavPage);
        }
      }
      for (const page of defaultNavPages) {
        if (!ordered.includes(page)) ordered.push(page);
      }
      return ordered;
    }
  } catch {
    // localStorage unavailable or saved order is invalid: fall back to the default order
  }
  return [...defaultNavPages];
}

export function saveNavOrder(order: NavPage[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(order));
  } catch {
    // Order still applies for this session even if it cannot be saved
  }
}
