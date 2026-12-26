import { useCallback, useEffect, useState } from "react";
import { addDays, key, monday } from "../../shared/dates";
import type { Item } from "../../shared/types";
import { addItem, deleteItem, getWeek, updateItem } from "../week/weekData";
import DayCard from "../week/DayCard";
import HabitsCard from "./HabitsCard";
import Donut from "./Donut";

const USER = "Cece <3";

export default function TodayView() {
  const now = new Date();
  const date = key(now);
  const week = key(monday(now));
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setItems(await getWeek(week));
  }, [week]);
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
        <HabitsCard date={date} />
      </div>
    </>
  );
}
