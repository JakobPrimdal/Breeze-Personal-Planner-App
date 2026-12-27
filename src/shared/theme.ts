export type ThemeId =
  | "rose" | "ocean" | "forest" | "lavender" | "sunset" | "buttercup" | "midnight"
  | "spring" | "summer" | "fall" | "christmas";

export interface ThemeOption {
  id: ThemeId;
  name: string;
  swatch: [string, string, string];
}

export const themes: ThemeOption[] = [
  { id: "rose", name: "Rose", swatch: ["#7a1248", "#f8e8ee", "#f1c6d6"] },
  { id: "ocean", name: "Ocean", swatch: ["#0f4c63", "#e6f2f6", "#bfdfe9"] },
  { id: "forest", name: "Forest", swatch: ["#1f5a3d", "#e9f3ea", "#c7e3cd"] },
  { id: "lavender", name: "Lavender", swatch: ["#5b3a8c", "#f0e9f8", "#ddcdf2"] },
  { id: "sunset", name: "Sunset", swatch: ["#9a3e1f", "#fbe9dd", "#f7cdb9"] },
  { id: "buttercup", name: "Buttercup", swatch: ["#8f355a", "#fbf0b8", "#fde4ec"] },
  { id: "midnight", name: "Midnight", swatch: ["#3b2f63", "#13111b", "#d8b4f0"] },
];

export const seasonalThemes: ThemeOption[] = [
  { id: "spring", name: "Spring", swatch: ["#3f7d4f", "#eef7e8", "#f8d7e3"] },
  { id: "summer", name: "Summer", swatch: ["#0e6b74", "#e2f4f4", "#ffd5c2"] },
  { id: "fall", name: "Fall", swatch: ["#8a3f1d", "#f7e6d2", "#e8b95c"] },
  { id: "christmas", name: "Christmas", swatch: ["#1e5b3e", "#f9ece8", "#9e2233"] },
];

const allThemes = [...themes, ...seasonalThemes];

const STORAGE_KEY = "planner-color-scheme";

export function getStoredTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (allThemes.some((t) => t.id === saved)) return saved as ThemeId;
  } catch {
    // localStorage unavailable: fall back to the default theme
  }
  return "rose";
}

export function applyTheme(id: ThemeId, persist = true) {
  document.documentElement.dataset.theme = id;
  if (!persist) return;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Theme still applies for this session even if it cannot be saved
  }
}
