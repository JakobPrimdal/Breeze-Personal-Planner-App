import type { Book } from "./booksData";

const VALUE_STORAGE_KEY = "planner-library-show-value";
const COUNT_STORAGE_KEY = "planner-library-show-count";

function getStoredFlag(storageKey: string): boolean {
  try {
    return localStorage.getItem(storageKey) === "true";
  } catch {
    // localStorage unavailable: keep the stat hidden by default
    return false;
  }
}

function saveFlag(storageKey: string, show: boolean) {
  try {
    localStorage.setItem(storageKey, show ? "true" : "false");
  } catch {
    // Setting still applies for this session even if it cannot be saved
  }
}

export function getStoredShowLibraryValue(): boolean {
  return getStoredFlag(VALUE_STORAGE_KEY);
}

export function saveShowLibraryValue(show: boolean) {
  saveFlag(VALUE_STORAGE_KEY, show);
}

export function getStoredShowLibraryCount(): boolean {
  return getStoredFlag(COUNT_STORAGE_KEY);
}

export function saveShowLibraryCount(show: boolean) {
  saveFlag(COUNT_STORAGE_KEY, show);
}

export function formatPrice(amount: number, currency: string): string {
  const code = currency.trim().toUpperCase();
  if (!code) return amount.toFixed(2);
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: code }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

export interface CurrencyTotal {
  currency: string;
  total: number;
}

// Group saved prices by currency; no exchange rates are used.
export function getLibraryValueTotals(
  books: Pick<Book, "price" | "currency">[],
): CurrencyTotal[] {
  const totals = new Map<string, number>();
  for (const book of books) {
    if (book.price == null || !Number.isFinite(book.price)) continue;
    const currency = book.currency.trim().toUpperCase();
    if (!currency) continue;
    totals.set(currency, (totals.get(currency) ?? 0) + book.price);
  }
  return [...totals.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([currency, total]) => ({ currency, total: Math.round(total * 100) / 100 }));
}
