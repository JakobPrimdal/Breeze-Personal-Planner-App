import { useCallback, useEffect, useState } from "react";
import { addDays, key, monday } from "../../shared/dates";
import type { Item } from "../../shared/types";
import { addItem, deleteItem, getWeek, updateItem } from "../week/weekData";
import DayCard from "../week/DayCard";
import { addHabit, deleteHabit, getHabits, toggleHabit, type Habit } from "./habitData";
import Donut from "./Donut";

const USER = "Cece <3";

export default function TodayView() {
  const now = new Date();
  const date = key(now);
  const week = key(monday(now));
  const [items, setItems] = useState<Item[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habit, setHabit] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setItems(await getWeek(week));
    setHabits(await getHabits(date));
  }, [week, date]);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  const run = (change: Promise<void>) => change.then(load).catch(fail);

  const today = items.filter((i) => i.date === date);
  const hour = now.getHours();
  const greeting = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";

  return (
    <>
      <span className="script">up top</span>
      <h1>Good {greeting}, {USER}</h1>
      <p>{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}.{" "}
        {items.filter((i) => i.isPriority && !i.isDone).length} open priorities this week.</p>
      {error && <p role="alert">{error}</p>}

      <div className="days">
        {[0, 1, 2, 3, 4, 5, 6].map((n) => {
          const day = addDays(monday(now), n);
          const open = items.filter((i) => i.date === key(day) && !i.isDone).length;
          return (
            <div key={n} className={key(day) === date ? "now" : ""}>
              {day.toLocaleDateString("en-US", { weekday: "short" })}
              <strong>{day.getDate()}</strong>
              <small>{open ? `${open} left` : "\u00a0"}</small>
            </div>
          );
        })}
      </div>

      <div className="columns">
        <Donut done={today.filter((i) => i.isDone).length} total={today.length} />
        <DayCard title="Today's to-dos" className="" items={today}
          onAdd={(t) => run(addItem(t, week, date))}
          onToggle={(i) => run(updateItem({ ...i, isDone: i.isDone ? 0 : 1 }))}
          onStar={(i) => run(updateItem({ ...i, isPriority: i.isPriority ? 0 : 1 }))}
          onDelete={(i) => run(deleteItem(i.id))} />
        <section className="card">
          <header><h3>Habits</h3><span>{habits.filter((h) => h.done).length} of {habits.length} done</span></header>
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
          <form onSubmit={(e) => { e.preventDefault(); if (habit.trim()) run(addHabit(habit.trim())); setHabit(""); }}>
            <input value={habit} onChange={(e) => setHabit(e.target.value)} placeholder="+ Add habit" aria-label="Add habit" />
          </form>
        </section>
      </div>
    </>
  );
}
