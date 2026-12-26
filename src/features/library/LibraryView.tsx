import { useCallback, useEffect, useState } from "react";
import { fromKey, medium, short } from "../../shared/dates";
import { addBook, deleteBook, getBooks, type Book, type NewBook } from "./booksData";
import BookCover from "./BookCover";
import BookForm from "./BookForm";
import LibraryCat from "./LibraryCat";
import type { ShelfStyle } from "./shelfStyle";

const BOOKS_PER_SHELF = 5;

function Stars({ value }: { value: number }) {
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= value ? "on" : ""}>★</span>)}
    </span>
  );
}

function BookDetail({ book, seed, onClose, onDelete }: {
  book: Book;
  seed: number;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={book.title}
        onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button>
        <div className="book-detail-cover">
          <BookCover book={book} seed={Math.max(seed, 0)} large />
        </div>
        <div className="book-detail-body">
          <span className="script">finished {short(fromKey(book.finished))}</span>
          <h2>{book.title}</h2>
          <p className="book-author">{book.author || "Unknown author"}</p>
          {book.rating > 0
            ? <Stars value={book.rating} />
            : <p className="book-muted">Not rated</p>}
          <dl className="book-facts">
            <div><dt>Finished</dt><dd>{medium(fromKey(book.finished))}</dd></div>
            {book.genre && <div><dt>Genre</dt><dd>{book.genre}</dd></div>}
            {book.pages != null && <div><dt>Pages</dt><dd>{book.pages}</dd></div>}
          </dl>
          {book.notes && <blockquote className="book-notes">{book.notes}</blockquote>}
          <button type="button" className="btn-danger" onClick={onDelete}>Remove from library</button>
        </div>
      </div>
    </div>
  );
}

export default function LibraryView({ shelfStyle }: { shelfStyle: ShelfStyle }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<Book | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => getBooks().then(setBooks), []);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  const run = (change: Promise<void>) => change.then(load).catch(fail);

  const add = async (book: NewBook) => {
    await addBook(book);
    await load();
  };
  const remove = (book: Book) => {
    run(deleteBook(book.id));
    setSelected(null);
  };

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSelected(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  // Each shelf holds a fixed number of books; more books add more shelves
  const shelves: Book[][] = [];
  for (let i = 0; i < books.length; i += BOOKS_PER_SHELF) {
    shelves.push(books.slice(i, i + BOOKS_PER_SHELF));
  }

  return (
    <>
      <span className="script">shelf love</span>
      <div className="library-stage">
        <div className="library-head">
          <div>
            <h1>My Library</h1>
            <p className="lede">
              {books.length
                ? `${books.length} ${books.length === 1 ? "book" : "books"} on your shelf.`
                : "Every book you finish earns a spot on the shelf."}
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Close" : "+ Add book"}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}

        {showForm && (
          <section className="card book-form-card">
            <header><h3>Add a finished book</h3><span>for your shelf</span></header>
            <BookForm onAdd={add} onSaved={() => setShowForm(false)} onCancel={() => setShowForm(false)} />
          </section>
        )}

        <div className={`bookshelf${shelfStyle === "shelf" ? "" : " bookcase"}${shelfStyle === "dark-bookcase" ? " dark-wood" : ""}`}>
          {books.length === 0 ? (
            <>
              <div className="shelf-empty">Your bookshelf is waiting for its first book.</div>
              <div className="shelf-plank" aria-hidden="true" />
            </>
          ) : shelves.map((shelf, shelfIndex) => (
            <div className="shelf" key={shelfIndex}>
              <div className="shelf-books">
                {shelf.map((book, i) => (
                  <button key={book.id} type="button" className="book-cover-btn"
                    aria-label={`Open details for ${book.title}`}
                    onClick={() => setSelected(book)}>
                    <BookCover book={book} seed={shelfIndex * BOOKS_PER_SHELF + i} />
                  </button>
                ))}
              </div>
              <div className="shelf-plank" aria-hidden="true" />
              <div className="shelf-labels">
                {shelf.map((book) => (
                  <button key={book.id} type="button" className="book-label"
                    onClick={() => setSelected(book)}>
                    <strong>{book.title}</strong>
                    <span>{book.author || short(fromKey(book.finished))}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <LibraryCat />
      </div>

      {selected && (
        <BookDetail book={selected} seed={books.findIndex((b) => b.id === selected.id)}
          onClose={() => setSelected(null)} onDelete={() => remove(selected)} />
      )}
    </>
  );
}
