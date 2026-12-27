import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { key } from "../../shared/dates";
import type { Book, NewBook } from "./booksData";
import { downloadCoverDataUrl, lookupBookByIsbn } from "./googleBooks";
import { formatPrice } from "./libraryValue";
import { shrinkImage } from "./image";

interface Props {
  book?: Book;
  onAdd?: (book: NewBook) => Promise<void>;
  onUpdate?: (book: Book) => Promise<void>;
  onDone: () => void;
}

export default function BookForm({ book, onAdd, onUpdate, onDone }: Props) {
  const isEdit = Boolean(book);
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [series, setSeries] = useState(book?.series ?? "");
  const [finished, setFinished] = useState(() => book?.finished ?? key(new Date()));
  const [genre, setGenre] = useState(book?.genre ?? "");
  const [pages, setPages] = useState(book?.pages != null ? String(book.pages) : "");
  const [rating, setRating] = useState(book?.rating ?? 0);
  const [notes, setNotes] = useState(book?.notes ?? "");
  const [cover, setCover] = useState<string | null>(book?.cover ?? null);
  const [isbn, setIsbn] = useState(book?.isbn ?? "");
  const [description, setDescription] = useState(book?.description ?? "");
  const [price, setPrice] = useState<{ amount: number; currency: string } | null>(
    book && book.price != null && book.currency
      ? { amount: book.price, currency: book.currency }
      : null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMessage, setLookupMessage] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const fileInput = useRef<HTMLInputElement>(null);

  const skipInitialSave = useRef(true);
  const pendingTimer = useRef<number | null>(null);
  const pendingSave = useRef<Book | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveSeq = useRef(0);
  const mountedRef = useRef(true);

  const lookup = async () => {
    if (!isbn.trim()) { setLookupError("Please enter an ISBN first."); return; }
    setLookupBusy(true);
    setLookupError("");
    setLookupMessage("");
    try {
      const result = await lookupBookByIsbn(isbn);
      setIsbn(result.isbn);
      setTitle(result.title);
      setAuthor(result.author);
      setPages(result.pages !== null ? String(result.pages) : "");
      setGenre(result.genre);
      setDescription(result.description);
      setPrice(result.price);
      let coverNote = "";
      let nextCover: string | null = cover;
      if (result.coverUrl) {
        try {
          nextCover = await downloadCoverDataUrl(result.coverUrl);
        } catch {
          coverNote = " The cover picture could not be downloaded.";
        }
      } else if (!isEdit) {
        nextCover = null;
      }
      setCover(nextCover);
      const priceNote = result.price
        ? ` Average price ${formatPrice(result.price.amount, result.price.currency)} from Near Fine.`
        : result.priceError
          ? ` Could not fetch Near Fine pricing: ${result.priceError}`
          : " Near Fine returned no offers, so no price was saved.";
      setLookupMessage(`Found “${result.title}”.${priceNote}${coverNote}`);
      setFormError("");
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : String(err));
    } finally {
      setLookupBusy(false);
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please choose an image file.");
      input.value = "";
      return;
    }
    try {
      const resized = await shrinkImage(file);
      setCover(resized);
      setFormError("");
    } catch (err) {
      setFormError(`Could not read that picture: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      input.value = "";
    }
  };

  // Edit mode saves automatically as fields change; the Done button only closes.
  useEffect(() => {
    if (!book || !onUpdate) return;
    if (skipInitialSave.current) {
      skipInitialSave.current = false;
      return;
    }
    const cancelPending = () => {
      if (pendingTimer.current !== null) {
        window.clearTimeout(pendingTimer.current);
        pendingTimer.current = null;
      }
      pendingSave.current = null;
    };
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      cancelPending();
      setSaveStatus("idle");
      setFormError("Please enter a title to save your changes.");
      return;
    }
    if (!finished) {
      cancelPending();
      setSaveStatus("idle");
      setFormError("Please pick the date you finished the book.");
      return;
    }
    const pageCount = pages.trim() ? Math.floor(Number(pages)) : null;
    if (pageCount !== null && (!Number.isFinite(pageCount) || pageCount < 1)) {
      cancelPending();
      setSaveStatus("idle");
      setFormError("Pages must be a positive number.");
      return;
    }
    setFormError("");
    const next: Book = {
      id: book.id,
      title: cleanTitle,
      author: author.trim(),
      series: series.trim(),
      cover,
      finished,
      rating,
      genre: genre.trim(),
      pages: pageCount,
      notes: notes.trim(),
      isbn: isbn.trim(),
      price: price?.amount ?? null,
      currency: price?.currency ?? "",
      description,
    };
    pendingSave.current = next;
    setSaveStatus("saving");
    const seq = ++saveSeq.current;
    if (pendingTimer.current !== null) window.clearTimeout(pendingTimer.current);
    pendingTimer.current = window.setTimeout(() => {
      pendingTimer.current = null;
      const toSave = pendingSave.current;
      if (!toSave) return;
      pendingSave.current = null;
      saveQueue.current = saveQueue.current
        .then(() => onUpdate(toSave))
        .then(() => {
          if (mountedRef.current && saveSeq.current === seq) setSaveStatus("saved");
        })
        .catch((err: unknown) => {
          if (mountedRef.current && saveSeq.current === seq) {
            setSaveStatus("idle");
            setFormError(`Could not save changes: ${err instanceof Error ? err.message : String(err)}`);
          }
        });
    }, 350);
  }, [book, onUpdate, title, author, series, finished, genre, pages, rating, notes, cover, isbn, description, price]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pendingTimer.current !== null) {
        window.clearTimeout(pendingTimer.current);
        pendingTimer.current = null;
      }
      const pending = pendingSave.current;
      pendingSave.current = null;
      if (pending && onUpdate) void onUpdate(pending);
    };
  }, [onUpdate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isEdit) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) { setFormError("Please enter a title."); return; }
    if (!finished) { setFormError("Please pick the date you finished the book."); return; }
    const pageCount = pages.trim() ? Math.floor(Number(pages)) : null;
    if (pageCount !== null && (!Number.isFinite(pageCount) || pageCount < 1)) {
      setFormError("Pages must be a positive number.");
      return;
    }
    if (!onAdd) { setFormError("Could not save the book."); return; }
    setBusy(true);
    setFormError("");
    try {
      await onAdd({
        title: cleanTitle,
        author: author.trim(),
        series: series.trim(),
        cover,
        finished,
        rating,
        genre: genre.trim(),
        pages: pageCount,
        notes: notes.trim(),
        isbn: isbn.trim(),
        price: price?.amount ?? null,
        currency: price?.currency ?? "",
        description,
      });
      onDone();
    } catch (err) {
      setFormError(`Could not save the book: ${err instanceof Error ? err.message : String(err)}`);
      setBusy(false);
    }
  };

  return (
    <form className="book-form" onSubmit={(e) => { void submit(e); }}>
      <div className="isbn-lookup">
        <label className="field isbn-field">
          <span>ISBN <em>(optional — look up title, cover &amp; average price)</em></span>
          <input value={isbn} onChange={(e) => {
            setIsbn(e.target.value);
            setLookupError("");
            setLookupMessage("");
          }}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); void lookup(); }
            }}
            placeholder="e.g. 9780131103627" inputMode="numeric" />
        </label>
        <button type="button" className="btn-secondary" onClick={() => void lookup()}
          disabled={lookupBusy || !isbn.trim()}>
          {lookupBusy ? "Looking up…" : "Look up ISBN"}
        </button>
      </div>
      {lookupError && <p className="form-error" role="alert">{lookupError}</p>}
      {lookupMessage && <p className="form-note" role="status">{lookupMessage}</p>}
      <div className="book-form-grid">
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="The book's title" required autoFocus />
        </label>
        <label className="field">
          <span>Author</span>
          <input value={author} onChange={(e) => setAuthor(e.target.value)}
            placeholder="Who wrote it?" />
        </label>
        <label className="field">
          <span>Series <em>(optional)</em></span>
          <input value={series} onChange={(e) => setSeries(e.target.value)}
            placeholder="e.g. A series name" />
        </label>
        <label className="field">
          <span>Finished reading</span>
          <input type="date" value={finished} max={key(new Date())}
            onChange={(e) => setFinished(e.target.value)} required />
        </label>
        <label className="field">
          <span>Genre</span>
          <input value={genre} onChange={(e) => setGenre(e.target.value)}
            placeholder="Fiction, memoir, poetry…" />
        </label>
        <label className="field">
          <span>Pages</span>
          <input type="number" min="1" step="1" value={pages}
            onChange={(e) => setPages(e.target.value)} placeholder="e.g. 320" />
        </label>
        <div className="field">
          <span>Rating</span>
          <div className="rating-picker" role="group" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} className={n <= rating ? "on" : ""}
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                aria-pressed={n <= rating}
                onClick={() => setRating(rating === n ? 0 : n)}>★</button>
            ))}
          </div>
        </div>
      </div>

      <label className="field">
        <span>Notes <em>(optional)</em></span>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="A favourite quote or a quick thought…" />
      </label>

      <div className="cover-field">
        <div className="cover-preview">
          {cover ? <img src={cover} alt="Book cover preview" /> : <span>No cover yet</span>}
        </div>
        <div className="cover-actions">
          <span className="field-label">Cover picture</span>
          <div>
            <button type="button" className="btn-secondary" onClick={() => fileInput.current?.click()}>
              {cover ? "Change picture" : "Upload picture"}
            </button>
            {cover && (
              <button type="button" className="btn-ghost" onClick={() => setCover(null)}>Remove</button>
            )}
          </div>
          <small>Stored locally and resized to keep your library light.</small>
          <input ref={fileInput} type="file" accept="image/*" onChange={onFile} hidden />
        </div>
      </div>

      {formError && <p className="form-error" role="alert">{formError}</p>}
      {isEdit ? (
        <div className="form-actions">
          <button type="button" className="btn-primary" onClick={onDone}>Done</button>
          <span className="autosave-status" role="status" aria-live="polite">
            {saveStatus === "saving"
              ? "Saving…"
              : saveStatus === "saved"
                ? "Saved automatically"
                : "Changes save automatically"}
          </span>
        </div>
      ) : (
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Add to shelf"}
          </button>
          <button type="button" className="btn-ghost" onClick={onDone} disabled={busy}>Cancel</button>
        </div>
      )}
    </form>
  );
}
