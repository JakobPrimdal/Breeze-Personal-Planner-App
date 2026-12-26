export type ShelfStyle = "shelf" | "bookcase" | "dark-bookcase";

export interface ShelfStyleOption {
  id: ShelfStyle;
  name: string;
}

export const shelfStyles: ShelfStyleOption[] = [
  { id: "shelf", name: "Bookshelf" },
  { id: "bookcase", name: "Bookcase" },
  { id: "dark-bookcase", name: "Dark bookcase" },
];

const STORAGE_KEY = "planner-library-shelf-style";

export function getStoredShelfStyle(): ShelfStyle {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (shelfStyles.some((s) => s.id === saved)) return saved as ShelfStyle;
  } catch {
    // localStorage unavailable: fall back to the default shelf style
  }
  return "shelf";
}

export function saveShelfStyle(id: ShelfStyle) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Style still applies for this session even if it cannot be saved
  }
}
