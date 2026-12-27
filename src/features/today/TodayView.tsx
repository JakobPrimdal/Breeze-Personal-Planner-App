import { useCallback, useEffect, useState } from "react";
import { addDays, key, monday } from "../../shared/dates";
import type { Item } from "../../shared/types";
import { addItem, deleteItem, getWeek, updateItem } from "../week/weekData";
import DayCard from "../week/DayCard";
import HabitsCard from "./HabitsCard";
import Donut from "./Donut";

const USER = "Cece <3";

export default function TodayView({ usageDays, usageError }: {
  usageDays: number | null;
  usageError?: string;
}) {
  const now = new Date();
  const date = key(now);
  const week = key(monday(now));
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");
  const [habitProgress, setHabitProgress] = useState({ done: 0, total: 0 });

  const load = useCallback(async () => {
    setItems(await getWeek(week));
  }, [week]);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  const run = (change: Promise<void>) => change.then(load).catch(fail);
  const updateHabitProgress = useCallback((done: number, total: number) => {
    setHabitProgress((prev) => prev.done === done && prev.total === total ? prev : { done, total });
  }, []);

  const today = items.filter((i) => i.date === date);
  const hour = now.getHours();
  const greeting = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";

  return (
    <>
      <div className="today-head">
        <div>
          <span className="script">up top</span>
          <h1>Good {greeting}, {USER}</h1>
          <p>{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}.{" "}
            {items.filter((i) => i.isPriority && !i.isDone).length} open priorities this week.</p>
        </div>
        <div className="streak-counter"
          aria-label={`Streak: ${usageDays ?? 0} ${usageDays === 1 ? "day" : "days"} used`}>
          <span className="streak-label">Streak</span>
          <strong>{usageDays ?? "—"}</strong>
          <span>{usageDays === 1 ? "day used" : "days used"}</span>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {usageError && <p role="alert">{usageError}</p>}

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

      <div className="today-columns">
        <div className="today-column">
          <Donut done={today.filter((i) => i.isDone).length} total={today.length} />
          <DayCard title="Today's to-dos" className="" items={today}
            onAdd={(t, isPriority) => run(addItem(t, week, date, isPriority))}
            onToggle={(i) => run(updateItem({ ...i, isDone: i.isDone ? 0 : 1 }))}
            onStar={(i) => run(updateItem({ ...i, isPriority: i.isPriority ? 0 : 1 }))}
            onDelete={(i) => run(deleteItem(i.id))} />
        </div>
        <div className="today-column">
          <Donut title="Habits" empty="Add a habit to get started."
            done={habitProgress.done} total={habitProgress.total} />
          <HabitsCard date={date} onSummary={updateHabitProgress} />
        </div>
      </div>
    </>
  );
}
