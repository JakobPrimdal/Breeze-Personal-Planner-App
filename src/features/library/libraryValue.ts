import type { Book } from "./booksData";

const STORAGE_KEY = "planner-library-show-value";

export function getStoredShowLibraryValue(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    // localStorage unavailable: keep the value hidden by default
    return false;
  }
}

export function saveShowLibraryValue(show: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, show ? "true" : "false");
  } catch {
    // Setting still applies for this session even if it cannot be saved
  }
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

// Group saved list prices by currency; no exchange rates are used.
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
