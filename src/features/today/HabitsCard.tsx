import { useCallback, useEffect, useState } from "react";
import { addHabit, deleteHabit, getHabits, toggleHabit, type Habit } from "./habitData";

export default function HabitsCard({ date, onChanged, onSummary }: {
  date: string;
  onChanged?: () => void;
  onSummary?: (done: number, total: number) => void;
}) {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habit, setHabit] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => getHabits(date).then(setHabits), [date]);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  useEffect(() => {
    onSummary?.(habits.filter((h) => h.done).length, habits.length);
  }, [habits, onSummary]);
  const run = (change: Promise<void>) => change.then(load).then(() => onChanged?.()).catch(fail);

  return (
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
            <button aria-label="Delete habit" onClick={() => run(deleteHabit(h.id))}>×</button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); if (habit.trim()) run(addHabit(habit.trim(), date)); setHabit(""); }}>
        <input value={habit} onChange={(e) => setHabit(e.target.value)} placeholder="+ Add habit" aria-label="Add habit" />
      </form>
    </section>
  );
}
