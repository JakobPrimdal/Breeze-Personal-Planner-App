import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { key } from "../../shared/dates";
import type { NewBook } from "./booksData";

interface Props {
  onAdd: (book: NewBook) => Promise<void>;
  onSaved: () => void;
  onCancel: () => void;
}

// Read the chosen picture, shrink it and return a local data URL
function shrinkImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Not a valid image"));
      img.onload = () => {
        const maxW = 360, maxH = 540;
        const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) { reject(new Error("Could not process the image")); return; }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function BookForm({ onAdd, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [series, setSeries] = useState("");
  const [finished, setFinished] = useState(() => key(new Date()));
  const [genre, setGenre] = useState("");
  const [pages, setPages] = useState("");
  const [rating, setRating] = useState(0);
  const [notes, setNotes] = useState("");
  const [cover, setCover] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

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

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) { setFormError("Please enter a title."); return; }
    if (!finished) { setFormError("Please pick the date you finished the book."); return; }
    const pageCount = pages.trim() ? Math.floor(Number(pages)) : null;
    if (pageCount !== null && (!Number.isFinite(pageCount) || pageCount < 1)) {
      setFormError("Pages must be a positive number.");
      return;
    }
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
      });
      onSaved();
    } catch (err) {
      setFormError(`Could not save the book: ${err instanceof Error ? err.message : String(err)}`);
      setBusy(false);
    }
  };

  return (
    <form className="book-form" onSubmit={submit}>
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
      <div className="form-actions">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Add to shelf"}
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}
