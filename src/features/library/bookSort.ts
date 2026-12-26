import type { Book } from "./booksData";

export type BookSort = "created" | "finished" | "series";

export interface BookSortOption {
  id: BookSort;
  name: string;
}

export const bookSorts: BookSortOption[] = [
  { id: "created", name: "Default (newest added)" },
  { id: "finished", name: "Finished date" },
  { id: "series", name: "Series" },
];

const STORAGE_KEY = "planner-library-book-sort";
const BOOKS_PER_SHELF = 5;

export function getStoredBookSort(): BookSort {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (bookSorts.some((s) => s.id === saved)) return saved as BookSort;
  } catch {
    // localStorage unavailable: fall back to the default sort
  }
  return "created";
}

export function saveBookSort(id: BookSort) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Sort still applies for this session even if it cannot be saved
  }
}

export interface LibraryShelf {
  key: string;
  series?: string;
  rows: Book[][];
}

function toRows(books: Book[]): Book[][] {
  const rows: Book[][] = [];
  for (let i = 0; i < books.length; i += BOOKS_PER_SHELF) {
    rows.push(books.slice(i, i + BOOKS_PER_SHELF));
  }
  return rows;
}

const byTitle = (a: Book, b: Book) =>
  a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) || a.id - b.id;

export function getLibraryShelves(books: Book[], sort: BookSort): LibraryShelf[] {
  if (sort === "created") {
    const sorted = [...books].sort((a, b) => b.id - a.id);
    return toRows(sorted).map((row, i) => ({ key: `shelf:${i}`, rows: [row] }));
  }

  if (sort === "finished") {
    const sorted = [...books].sort((a, b) =>
      b.finished.localeCompare(a.finished) || b.id - a.id);
    return toRows(sorted).map((row, i) => ({ key: `shelf:${i}`, rows: [row] }));
  }

  // One series per shelf, sorted A-Z. Books inside a series start with the
  // earliest finished book, so the series reads in order read.
  const groups = new Map<string, { name: string; books: Book[] }>();
  const standalone: Book[] = [];
  for (const book of books) {
    const name = book.series.trim();
    if (!name) {
      standalone.push(book);
      continue;
    }
    const key = name.toLocaleLowerCase();
    const group = groups.get(key);
    if (group) group.books.push(book);
    else groups.set(key, { name, books: [book] });
  }

  const shelves: LibraryShelf[] = [...groups.values()]
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .map((group) => {
      const ordered = [...group.books].sort((a, b) =>
        a.finished.localeCompare(b.finished) || a.id - b.id);
      return {
        key: `series:${group.name.toLocaleLowerCase()}`,
        series: group.name,
        rows: toRows(ordered),
      };
    });

  // Books without a series each get their own shelf.
  for (const book of [...standalone].sort(byTitle)) {
    shelves.push({ key: `standalone:${book.id}`, rows: [[book]] });
  }
  return shelves;
}
