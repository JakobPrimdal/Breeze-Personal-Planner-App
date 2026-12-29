import { getDb } from "../../shared/db";

export interface Book {
  id: number;
  title: string;
  author: string;
  series: string;
  cover: string | null; // resized image as a local data URL
  finished: string; // local yyyy-mm-dd
  rating: number; // 0 = unrated, 1..5 stars
  genre: string;
  pages: number | null;
  notes: string;
  isbn: string;
  price: number | null; // average price from Near Fine in DKK
  currency: string; // ISO currency code for price, '' when no price
  description: string; // book description from Google Books
}

export type NewBook = Omit<Book, "id">;

export async function getBooks() {
  return (await getDb()).select<Book[]>("SELECT * FROM books ORDER BY id DESC");
}
export async function addBook(b: NewBook) {
  await (await getDb()).execute(
    `INSERT INTO books (title, author, cover, finished, rating, genre, pages, notes, series, isbn, price, currency, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [b.title, b.author, b.cover, b.finished, b.rating, b.genre, b.pages, b.notes, b.series,
      b.isbn, b.price, b.currency, b.description]);
}
export async function updateBook(b: Book) {
  await (await getDb()).execute(
    `UPDATE books SET title = $1, author = $2, series = $3, cover = $4, finished = $5,
       rating = $6, genre = $7, pages = $8, notes = $9, isbn = $10, price = $11,
       currency = $12, description = $13
     WHERE id = $14`,
    [b.title, b.author, b.series, b.cover, b.finished, b.rating, b.genre, b.pages,
      b.notes, b.isbn, b.price, b.currency, b.description, b.id]);
}
export async function deleteBook(id: number) {
  const db = await getDb();
  // Remove the book's reward first so a failed delete cannot leave orphaned XP/coins.
  await db.execute("DELETE FROM bookRewards WHERE bookId = $1", [id]);
  await db.execute("DELETE FROM books WHERE id = $1", [id]);
}
