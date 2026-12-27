import { useCallback, useEffect, useState } from "react";
import { addHabit, deleteHabit, getHabits, stopHabit, toggleHabit, type Habit } from "./habitData";

export default function HabitsCard({ date, onChanged, onSummary }: {
  date: string;
  onChanged?: () => void;
  onSummary?: (done: number, total: number) => void;
}) {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habit, setHabit] = useState("");
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Habit | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => getHabits(date).then(setHabits), [date]);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  useEffect(() => {
    onSummary?.(habits.filter((h) => h.done).length, habits.length);
  }, [habits, onSummary]);
  const run = (change: Promise<void>) => change.then(load).then(() => onChanged?.()).catch(fail);

  useEffect(() => {
    if (!removing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setRemoving(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [removing, busy]);

  const remove = async (change: () => Promise<void>) => {
    setBusy(true);
    try {
      await change();
      await load();
      onChanged?.();
      setRemoving(null);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="card">
        <header><h3>Habits</h3><span>{habits.filter((h) => h.done).length} of {habits.length} done</span></header>
        {error && <p role="alert">{error}</p>}
        <ul>
          {habits.map((h) => (
            <li key={h.id} className={h.done ? "done" : ""}>
              <label>
                <input type="checkbox" checked={!!h.done} onChange={() => run(toggleHabit(h, date))} />
                <span>{h.name}</span>
              </label>
              <button type="button" aria-label={`Remove ${h.name}`} onClick={() => setRemoving(h)}>×</button>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); if (habit.trim()) run(addHabit(habit.trim(), date)); setHabit(""); }}>
          <input value={habit} onChange={(e) => setHabit(e.target.value)} placeholder="+ Add habit" aria-label="Add habit" />
        </form>
      </section>

      {removing && (
        <div className="modal-backdrop" onClick={() => { if (!busy) setRemoving(null); }}>
          <div className="modal habit-remove-modal" role="dialog" aria-modal="true"
            aria-labelledby="habit-remove-title" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Close"
              onClick={() => setRemoving(null)} disabled={busy}>×</button>
            <span className="script">habit history</span>
            <h2 id="habit-remove-title">Stop tracking “{removing.name}”?</h2>
            <p>Do you want to delete this habit for every date that already uses it, or just stop tracking it from today on?</p>
            <div className="habit-remove-actions">
              <button type="button" className="btn-primary" disabled={busy}
                onClick={() => { void remove(() => stopHabit(removing.id, date)); }}>
                Stop tracking from today
              </button>
              <button type="button" className="btn-danger" disabled={busy}
                onClick={() => { void remove(() => deleteHabit(removing.id)); }}>
                Delete for every date
              </button>
              <button type="button" className="btn-ghost" disabled={busy}
                onClick={() => setRemoving(null)}>
                Cancel
              </button>
            </div>
            <p className="hint">
              Stopping keeps past completions in Habit Tracking. Deleting removes every checked date too.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
