import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { getVisionBoard, saveVisionBoard, type VisionBoard } from "./visionBoardData";

// Read the chosen picture, shrink it and return a local data URL
function shrinkImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Not a valid image"));
      img.onload = () => {
        const max = 1600;
        const scale = Math.min(1, max / img.naturalWidth, max / img.naturalHeight);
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
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function VisionBoardView() {
  const [board, setBoard] = useState<VisionBoard>({ image: null, notes: "" });
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const stored = await getVisionBoard();
    setBoard(stored);
    setNotes(stored.notes);
  }, []);

  useEffect(() => {
    load().catch((e: unknown) => setError(`Could not use the database: ${e}`));
  }, [load]);

  const persist = async (next: VisionBoard, failure: string) => {
    setBusy(true);
    setError("");
    try {
      await saveVisionBoard(next);
      await load();
      setConfirmRemove(false);
    } catch (err) {
      setError(`${failure}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const image = await shrinkImage(file);
      await saveVisionBoard({ image, notes });
      await load();
      setConfirmRemove(false);
    } catch (err) {
      setError(`Could not save that picture: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const submitNotes = (e: FormEvent) => {
    e.preventDefault();
    if (notes === board.notes) return;
    void persist({ image: board.image, notes }, "Could not save your notes");
  };

  const removePicture = () => {
    void persist({ image: null, notes }, "Could not remove the picture");
  };

  const changed = notes !== board.notes;

  return (
    <>
      <span className="script">look ahead</span>
      <h1>Vision Board</h1>
      <p className="lede">Keep a picture of where you're headed close, with a few notes to remind you why.</p>
      {error && <p role="alert">{error}</p>}

      <section className="card vision-board-card">
        {board.image ? (
          <>
            <div className="vision-board-frame">
              <img src={board.image} alt="My vision board" />
            </div>
            <div className="vision-board-actions">
              {confirmRemove ? (
                <>
                  <button type="button" className="btn-danger" onClick={removePicture} disabled={busy}>
                    Yes, remove picture
                  </button>
                  <button type="button" className="btn-ghost"
                    onClick={() => setConfirmRemove(false)} disabled={busy}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn-secondary"
                    onClick={() => fileInput.current?.click()} disabled={busy}>
                    Change picture
                  </button>
                  <button type="button" className="btn-ghost"
                    onClick={() => setConfirmRemove(true)} disabled={busy}>
                    Remove picture
                  </button>
                </>
              )}
              <small>Stored locally and resized to keep your planner light.</small>
            </div>
          </>
        ) : (
          <div className="vision-board-empty">
            <strong>Your vision board starts here</strong>
            <p>Upload a picture of your vision board — a collage, a drawing, anything that shows where you're headed.</p>
            <button type="button" className="btn-primary"
              onClick={() => fileInput.current?.click()} disabled={busy}>
              {busy ? "Saving…" : "Upload picture"}
            </button>
          </div>
        )}
        <input ref={fileInput} type="file" accept="image/*" onChange={onFile} hidden />

        <form className="vision-board-notes" onSubmit={submitNotes}>
          <label className="field" htmlFor="vision-board-notes"><span>Notes</span></label>
          <textarea id="vision-board-notes" rows={5} value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write what this vision means to you…" />
          <div className="vision-board-notes-foot">
            <span className="vision-board-status">
              {busy ? "Saving…" : changed ? "Unsaved changes" : "Saved locally"}
            </span>
            <button type="submit" className="btn-primary" disabled={busy || !changed}>
              Save notes
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
