import { useCallback, useEffect, useState } from "react";
import { fromKey, medium, short } from "../../shared/dates";
import { addBook, deleteBook, getBooks, updateBook, type Book, type NewBook } from "./booksData";
import BookCover from "./BookCover";
import BookForm from "./BookForm";
import LibraryCats from "./LibraryCat";
import CatShop from "./CatShop";
import {
  buyCat,
  getCatProgress,
  setCatActive,
  syncBookRewards,
  type CatProgress,
} from "./catProgress";
import type { ShelfStyle } from "./shelfStyle";
import { formatPrice, getLibraryValueTotals } from "./libraryValue";
import {
  bookSorts,
  getLibraryShelves,
  getStoredBookSort,
  saveBookSort,
  type BookSort,
} from "./bookSort";

function Stars({ value }: { value: number }) {
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= value ? "on" : ""}>★</span>)}
    </span>
  );
}

function BookDetail({ book, seed, onClose, onEdit, onDelete }: {
  book: Book;
  seed: number;
  onClose: () => void;
  onEdit: () => void;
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
            {book.series && <div><dt>Series</dt><dd>{book.series}</dd></div>}
            {book.genre && <div><dt>Genre</dt><dd>{book.genre}</dd></div>}
            {book.pages != null && <div><dt>Pages</dt><dd>{book.pages}</dd></div>}
            {book.isbn && <div><dt>ISBN</dt><dd>{book.isbn}</dd></div>}
            {book.price != null && book.currency && (
              <div><dt>Avg. price</dt><dd>{formatPrice(book.price, book.currency)}</dd></div>
            )}
          </dl>
          {book.description && (
            <div className="book-description">
              <h3>About this book</h3>
              <p>{book.description}</p>
            </div>
          )}
          {book.notes && <blockquote className="book-notes">{book.notes}</blockquote>}
          <div className="book-detail-actions">
            <button type="button" className="btn-secondary" onClick={onEdit}>Edit book</button>
            <button type="button" className="btn-danger" onClick={onDelete}>Remove from library</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LibraryView({ shelfStyle, showValue, showCount }: {
  shelfStyle: ShelfStyle;
  showValue: boolean;
  showCount: boolean;
}) {
  const [books, setBooks] = useState<Book[]>([]);
  const [progress, setProgress] = useState<CatProgress | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<Book | null>(null);
  const [editing, setEditing] = useState<Book | null>(null);
  const [showCats, setShowCats] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<BookSort>(() => getStoredBookSort());

  useEffect(() => { saveBookSort(sort); }, [sort]);

  const load = useCallback(
    () => Promise.all([getBooks(), syncBookRewards().then(getCatProgress)]).then(([nextBooks, nextProgress]) => {
      setBooks(nextBooks);
      setProgress(nextProgress);
      setLoaded(true);
    }),
    [],
  );
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  const run = (change: Promise<void>) => change.then(load).catch(fail);

  const add = async (book: NewBook) => {
    await addBook(book);
    await load();
  };
  const update = useCallback(async (book: Book) => {
    await updateBook(book);
    await load();
  }, [load]);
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

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setEditing(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing]);

  useEffect(() => {
    if (!showCats) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setShowCats(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCats]);

  // Shelves are derived from the current sort, so changing the sort adds or
  // removes shelves automatically.
  const shelves = getLibraryShelves(books, sort);
  const seeds = new Map(books.map((book, i) => [book.id, i]));
  const valueTotals = getLibraryValueTotals(books);
  const activeCatIds = progress?.owned.filter((cat) => cat.active).map((cat) => cat.catId) ?? [];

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
          <div className="library-head-side">
            {(showValue || showCount) && (
              <div className="library-stats">
                {showCount && (
                  <div className="library-value" aria-label={`${books.length} ${books.length === 1 ? "book" : "books"} in library`}>
                    <span>Books</span>
                    <strong>{books.length}</strong>
                  </div>
                )}
                {showValue && (
                  <div className="library-value" title="Based on the average prices saved with your books">
                    <span>Estimated value</span>
                    <strong>
                      {valueTotals.length
                        ? valueTotals.map((t) => formatPrice(t.total, t.currency)).join(" · ")
                        : "No prices yet"}
                    </strong>
                  </div>
                )}
              </div>
            )}
            <div className="library-head-actions">
              <label className="sort-control">
                <span>Sort by</span>
                <select value={sort} aria-label="Sort books by"
                  onChange={(e) => setSort(e.target.value as BookSort)}>
                  {bookSorts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              {progress && (
                <button type="button" className="btn-secondary" aria-haspopup="dialog"
                  onClick={() => setShowCats(true)}>
                  Cats
                </button>
              )}
              <button type="button" className="btn-primary" onClick={() => setShowForm((v) => !v)}>
                {showForm ? "Close" : "+ Add book"}
              </button>
            </div>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}

        {showForm && (
          <section className="card book-form-card">
            <header><h3>Add a finished book</h3><span>for your shelf</span></header>
            <BookForm onAdd={add} onDone={() => setShowForm(false)} />
          </section>
        )}

        <div className={`bookshelf${shelfStyle === "shelf" ? "" : " bookcase"}${shelfStyle === "dark-bookcase" ? " dark-wood" : ""}`}>
          {books.length === 0 ? (
            <>
              <div className="shelf-empty">Your bookshelf is waiting for its first book.</div>
              <div className="shelf-plank" aria-hidden="true" />
            </>
          ) : shelves.map((shelf) => (
            <div className={`shelf${shelf.series ? " series-shelf" : ""}`} key={shelf.key}>
              {shelf.series && (
                <div className="shelf-series-heading"><span>{shelf.series}</span></div>
              )}
              {shelf.rows.map((row, rowIndex) => (
                <div className="shelf-row" key={rowIndex}>
                  <div className="shelf-books">
                    {row.map((book) => (
                      <button key={book.id} type="button" className="book-cover-btn"
                        aria-label={`Open details for ${book.title}`}
                        onClick={() => setSelected(book)}>
                        <BookCover book={book} seed={seeds.get(book.id) ?? 0} />
                      </button>
                    ))}
                  </div>
                  <div className="shelf-plank" aria-hidden="true" />
                  <div className="shelf-labels">
                    {row.map((book) => (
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
          ))}
        </div>
        {loaded && progress && <LibraryCats activeCatIds={activeCatIds} />}
      </div>

      {showCats && progress && (
        <div className="modal-backdrop" onClick={() => setShowCats(false)}>
          <div className="modal card cat-shop-modal" role="dialog" aria-modal="true"
            aria-label="Cat companions" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Close"
              onClick={() => setShowCats(false)}>×</button>
            <CatShop
              progress={progress}
              onBuy={(catId) => run(buyCat(catId))}
              onToggleRoam={(catId, active) => run(setCatActive(catId, active))}
            />
          </div>
        </div>
      )}

      {selected && (
        <BookDetail book={selected} seed={books.findIndex((b) => b.id === selected.id)}
          onClose={() => setSelected(null)}
          onEdit={() => { setEditing(selected); setSelected(null); }}
          onDelete={() => remove(selected)} />
      )}

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal card book-edit-modal" role="dialog" aria-modal="true"
            aria-label={`Edit ${editing.title}`} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Close"
              onClick={() => setEditing(null)}>×</button>
            <span className="script">edit book</span>
            <h2>{editing.title}</h2>
            <BookForm book={editing} onUpdate={update} onDone={() => setEditing(null)} />
          </div>
        </div>
      )}
    </>
  );
}
