import { useCallback, useEffect, useState } from "react";
import { addDays, key, monday, short } from "../../shared/dates";
import type { Item } from "../../shared/types";
import { addItem, deleteItem, getWeek, updateItem } from "./weekData";
import DayCard from "./DayCard";

const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function WeekView() {
  const [start, setStart] = useState(() => monday(new Date()));
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const week = key(start);

  const load = useCallback(() => getWeek(week).then(setItems), [week]);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  const run = (change: Promise<void>) => change.then(load).catch(fail);

  const actions = {
    onToggle: (i: Item) => run(updateItem({ ...i, isDone: i.isDone ? 0 : 1 })),
    onStar: (i: Item) =>
      // a priority without a day would vanish if unstarred, so delete it
      run(i.date ? updateItem({ ...i, isPriority: i.isPriority ? 0 : 1 }) : deleteItem(i.id)),
    onDelete: (i: Item) => run(deleteItem(i.id)),
  };

  return (
    <>
      <span className="script">one week</span>
      <h1>To do this week</h1>
      <div className="pager">
        <button aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}>‹</button>
        <strong>{short(start)} to {short(addDays(start, 6))}</strong>
        <button aria-label="Next week" onClick={() => setStart(addDays(start, 7))}>›</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="grid">
        <DayCard key={week} title="Priorities" className="priority" forcePriority
          items={items.filter((i) => i.isPriority)}
          onAdd={(t) => run(addItem(t, week, null, true))} {...actions} />
        {names.map((name, n) => {
          const day = addDays(start, n);
          const date = key(day);
          return (
            <DayCard key={date} title={name} label={short(day)}
              className={date === key(new Date()) ? "today" : ""}
              items={items.filter((i) => i.date === date)}
              onAdd={(t, isPriority) => run(addItem(t, week, date, isPriority))} {...actions} />
          );
        })}
      </div>
    </>
  );
}
