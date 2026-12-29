import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, key, monday, short } from "../../shared/dates";
import type { Item } from "../../shared/types";
import { addItem, deleteItem, getItemsInRange, toggleItemDone, updateItem } from "../week/weekData";
import { getHabitCounts, getHabits, toggleHabit, type Habit } from "../today/habitData";
import DayCard from "../week/DayCard";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const firstOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const dayLabel = (d: Date) =>
  d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

export default function CalendarView() {
  const now = new Date();
  const todayKey = key(now);
  const [cursor, setCursor] = useState(() => firstOfMonth(now));
  const [selected, setSelected] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const [items, setItems] = useState<Item[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitCounts, setHabitCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState("");

  // The visible grid is always six Monday-to-Sunday weeks
  const gridStart = monday(firstOfMonth(cursor));
  const gridEnd = addDays(gridStart, 41);
  const from = key(gridStart);
  const to = key(gridEnd);
  const selectedKey = key(selected);
  const selectedWeek = key(monday(selected));

  const load = useCallback(async () => {
    const [monthItems, dayHabits, counts] = await Promise.all([
      getItemsInRange(from, to),
      getHabits(selectedKey),
      getHabitCounts(from, to),
    ]);
    setItems(monthItems);
    setHabits(dayHabits);
    setHabitCounts(Object.fromEntries(counts.map((c) => [c.date, c.done])));
  }, [from, to, selectedKey]);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  const run = (change: Promise<void>) => change.then(load).catch(fail);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const i of items) {
      if (!i.date) continue;
      const list = map.get(i.date);
      if (list) list.push(i); else map.set(i.date, [i]);
    }
    return map;
  }, [items]);

  const cells = Array.from({ length: 42 }, (_, n) => addDays(gridStart, n));
  const selectedItems = itemsByDate.get(selectedKey) ?? [];
  const habitsTotal = habits.length;

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
    const t = new Date();
    setCursor(next);
    setSelected(next.getFullYear() === t.getFullYear() && next.getMonth() === t.getMonth()
      ? new Date(t.getFullYear(), t.getMonth(), t.getDate())
      : next);
  };
  const goToday = () => {
    const t = new Date();
    setCursor(firstOfMonth(t));
    setSelected(new Date(t.getFullYear(), t.getMonth(), t.getDate()));
  };

  return (
    <>
      <span className="script">looking ahead</span>
      <h1>Calendar</h1>
      <div className="pager">
        <button aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button>
        <strong>{cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong>
        <button aria-label="Next month" onClick={() => shiftMonth(1)}>›</button>
        {selectedKey !== todayKey && (
          <button className="pill" onClick={goToday}>Today</button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}

      <div className="calendar-layout">
        <section className="card calendar-card">
          <div className="cal-weekdays" aria-hidden="true">
            {weekdays.map((w) => <span key={w}>{w}</span>)}
          </div>
          <div className="cal-grid">
            {cells.map((d) => {
              const date = key(d);
              const dayItems = itemsByDate.get(date) ?? [];
              const inMonth = d.getMonth() === cursor.getMonth() && d.getFullYear() === cursor.getFullYear();
              const doneHabits = habitCounts[date] ?? 0;
              const className = [
                "cal-day",
                !inMonth && "other",
                date === todayKey && "today",
                date === selectedKey && "selected",
              ].filter(Boolean).join(" ");
              return (
                <button type="button" key={date} className={className}
                  aria-label={`${dayLabel(d)}, ${dayItems.length} to-dos`}
                  aria-pressed={date === selectedKey}
                  aria-current={date === todayKey ? "date" : undefined}
                  onClick={() => setSelected(d)}>
                  <span className="num">{d.getDate()}</span>
                  <span className="cal-items">
                    {dayItems.slice(0, 3).map((i) => (
                      <span key={i.id} title={i.title}
                        className={`cal-item${i.isDone ? " done" : ""}${i.isPriority ? " priority" : ""}`}>
                        {i.isPriority ? "★ " : ""}{i.title}
                      </span>
                    ))}
                    {dayItems.length > 3 && (
                      <span className="cal-more">+{dayItems.length - 3} more</span>
                    )}
                  </span>
                  {habitsTotal > 0 && doneHabits > 0 && (
                    <span className="cal-habits">✓ {doneHabits}/{habitsTotal} habits</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <aside className="calendar-side">
          <DayCard key={selectedKey}
            title={selected.toLocaleDateString("en-US", { weekday: "long" })}
            label={short(selected)}
            className={selectedKey === todayKey ? "today" : ""}
            items={selectedItems}
            onAdd={(t, isPriority) => run(addItem(t, selectedWeek, selectedKey, isPriority))}
            onToggle={(i) => run(toggleItemDone(i))}
            onStar={(i) => run(updateItem({ ...i, isPriority: i.isPriority ? 0 : 1 }))}
            onDelete={(i) => run(deleteItem(i.id))} />
          <section className="card calendar-habits">
            <header>
              <h3>Habits</h3>
              <span>{habits.filter((h) => h.done).length} of {habits.length} done</span>
            </header>
            {habits.length ? (
              <ul>
                {habits.map((h) => (
                  <li key={h.id} className={h.done ? "done" : ""}>
                    <label>
                      <input type="checkbox" checked={!!h.done}
                        onChange={() => run(toggleHabit(h, selectedKey))} />
                      <span>{h.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">No habits yet. Add some on Today.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
