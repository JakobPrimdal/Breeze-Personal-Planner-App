import { useCallback, useEffect, useState } from "react";
import { addDays, key, monday, short } from "../../shared/dates";
import type { Item } from "../../shared/types";
import { addItem, deleteItem, getWeek, updateItem } from "../week/weekData";
import DayCard from "../week/DayCard";
import HabitsCard from "./HabitsCard";
import Donut from "./Donut";

const USER = "Cece <3";

const localToday = () => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};

export default function TodayView({ usageDays, usageError }: {
  usageDays: number | null;
  usageError?: string;
}) {
  const [selectedDay, setSelectedDay] = useState(localToday);
  const now = new Date();
  const todayKey = key(now);
  const date = key(selectedDay);
  const isToday = date === todayKey;
  const week = key(monday(selectedDay));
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

  const shiftDay = (delta: number) => setSelectedDay((day) => addDays(day, delta));
  const goToday = () => setSelectedDay(localToday());

  const dayItems = items.filter((i) => i.date === date);
  const weekStart = monday(selectedDay);
  const hour = now.getHours();
  const greeting = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const openPriorities = items.filter((i) => i.isPriority && !i.isDone).length;
  const selectedLabel = selectedDay.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
    ...(selectedDay.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
  const dayTitle = isToday
    ? "Today's to-dos"
    : `${selectedDay.toLocaleDateString("en-US", { weekday: "long" })}'s to-dos`;

  return (
    <>
      <div className="today-head">
        <div>
          <span className="script">up top</span>
          <h1>Good {greeting}, {USER}</h1>
          <div className="today-subline">
            <p>{selectedLabel}. {openPriorities} open priorities this week.</p>
            <div className="day-nav" role="group" aria-label="Browse days">
              <button type="button" aria-label="Previous day" title="Previous day"
                onClick={() => shiftDay(-1)}>‹</button>
              {!isToday && (
                <button type="button" className="day-nav-today" title="Jump to today"
                  onClick={goToday}>Today</button>
              )}
              <button type="button" aria-label="Next day" title="Next day"
                onClick={() => shiftDay(1)}>›</button>
            </div>
          </div>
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
          const day = addDays(weekStart, n);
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
          <Donut done={dayItems.filter((i) => i.isDone).length} total={dayItems.length} />
          <DayCard title={dayTitle} label={isToday ? undefined : short(selectedDay)}
            className="" items={dayItems}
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
