import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, key, monday, monthKey, short } from "../../shared/dates";
import {
  getAllHabits,
  getHabitLogs,
  setHabitDone,
  type HabitInfo,
  type HabitLogEntry,
} from "../today/habitData";

type Scope = "day" | "week" | "month" | "year";

const scopes: { id: Scope; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

const localToday = () => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};

function rangeFor(scope: Scope, anchor: Date) {
  if (scope === "day") return { start: anchor, end: anchor };
  if (scope === "week") {
    const start = monday(anchor);
    return { start, end: addDays(start, 6) };
  }
  if (scope === "month") {
    return {
      start: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
      end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0),
    };
  }
  return {
    start: new Date(anchor.getFullYear(), 0, 1),
    end: new Date(anchor.getFullYear(), 11, 31),
  };
}

function shift(scope: Scope, d: Date, dir: number) {
  if (scope === "day") return addDays(d, dir);
  if (scope === "week") return addDays(d, dir * 7);
  // Reset to the 1st so the 31st never overflows into the following month
  if (scope === "month") return new Date(d.getFullYear(), d.getMonth() + dir, 1);
  return new Date(d.getFullYear() + dir, 0, 1);
}

function labelOf(scope: Scope, anchor: Date) {
  if (scope === "day") {
    return anchor.toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric", year: "numeric",
    });
  }
  if (scope === "week") {
    const start = monday(anchor);
    const end = addDays(start, 6);
    return `${short(start)} – ${short(end)}, ${end.getFullYear()}`;
  }
  if (scope === "month") {
    return anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  return String(anchor.getFullYear());
}

const jumpLabel = (scope: Scope) =>
  scope === "day" ? "Today"
    : scope === "week" ? "This week"
    : scope === "month" ? "This month"
    : "This year";

interface Column {
  key: string;
  label: string;
  title: string;
  start: string;
  end: string;
}

function columnsFor(scope: Scope, anchor: Date): Column[] {
  if (scope === "year") {
    const year = anchor.getFullYear();
    return Array.from({ length: 12 }, (_, month) => {
      const first = new Date(year, month, 1);
      const last = new Date(year, month + 1, 0);
      return {
        key: monthKey(first),
        label: first.toLocaleDateString("en-US", { month: "short" }),
        title: first.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        start: key(first),
        end: key(last),
      };
    });
  }
  const { start, end } = rangeFor(scope, anchor);
  const columns: Column[] = [];
  for (let d = start; d.getTime() <= end.getTime(); d = addDays(d, 1)) {
    const date = key(d);
    if (scope === "day") {
      columns.push({
        key: date,
        label: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
        title: d.toLocaleDateString("en-US", {
          weekday: "long", month: "long", day: "numeric", year: "numeric",
        }),
        start: date,
        end: date,
      });
    } else if (scope === "week") {
      columns.push({
        key: date,
        label: d.toLocaleDateString("en-US", { weekday: "short" }),
        title: d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
        start: date,
        end: date,
      });
    } else {
      columns.push({
        key: date,
        label: String(d.getDate()),
        title: d.toLocaleDateString("en-US", {
          weekday: "long", month: "long", day: "numeric", year: "numeric",
        }),
        start: date,
        end: date,
      });
    }
  }
  return columns;
}

function existsInColumn(habit: HabitInfo, column: Column) {
  return habit.createdOn <= column.end
    && (!habit.stoppedOn || habit.stoppedOn > column.start);
}

export default function HabitTrackerView() {
  const [scope, setScope] = useState<Scope>("day");
  const [anchor, setAnchor] = useState(localToday);
  const [habits, setHabits] = useState<HabitInfo[]>([]);
  const [logs, setLogs] = useState<HabitLogEntry[]>([]);
  const [error, setError] = useState("");
  const [busyCell, setBusyCell] = useState<string | null>(null);

  const today = localToday();
  const todayKey = key(today);
  const range = rangeFor(scope, anchor);
  const from = key(range.start);
  const to = key(range.end);
  const isCurrentPeriod = scope === "day" ? key(anchor) === todayKey
    : scope === "week" ? key(monday(anchor)) === key(monday(today))
    : scope === "month" ? monthKey(anchor) === monthKey(today)
    : anchor.getFullYear() === today.getFullYear();

  const load = useCallback(async () => {
    const [allHabits, entries] = await Promise.all([getAllHabits(), getHabitLogs(from, to)]);
    setHabits(allHabits);
    setLogs(entries);
  }, [from, to]);

  useEffect(() => {
    load().catch((e: unknown) => setError(`Could not use the database: ${e}`));
  }, [load]);

  const columns = useMemo(() => columnsFor(scope, anchor), [scope, anchor]);

  const tally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of logs) {
      const bucket = scope === "year" ? log.date.slice(0, 7) : log.date;
      const mapKey = `${log.habitId}|${bucket}`;
      counts.set(mapKey, (counts.get(mapKey) ?? 0) + 1);
    }
    return counts;
  }, [logs, scope]);

  const visibleHabits = useMemo(
    () => habits.filter((h) => h.createdOn <= to && (!h.stoppedOn || h.stoppedOn > from)),
    [habits, from, to]);

  const completedCount = useMemo(() => {
    let total = 0;
    for (const habit of visibleHabits) {
      for (const col of columns) {
        if (!existsInColumn(habit, col)) continue;
        total += tally.get(`${habit.id}|${col.key}`) ?? 0;
      }
    }
    return total;
  }, [visibleHabits, columns, tally]);

  const move = (dir: number) => setAnchor(shift(scope, anchor, dir));
  const jumpToNow = () => setAnchor(localToday());
  const pickScope = (next: Scope) => setScope(next);

  const toggleCell = async (habitId: number, date: string, done: boolean) => {
    const cellId = `${habitId}|${date}`;
    setBusyCell(cellId);
    try {
      await setHabitDone(habitId, date, !done);
      await load();
      setError("");
    } catch (e) {
      setError(`Could not use the database: ${e}`);
    } finally {
      setBusyCell(null);
    }
  };

  return (
    <>
      <span className="script">look back</span>
      <h1>Habit Tracking</h1>
      <p className="lede">See which habits you kept up with, viewed by day, week, month, or year.</p>
      {error && <p role="alert">{error}</p>}

      <div className="tabs" role="group" aria-label="View habits by">
        {scopes.map((s) => (
          <button key={s.id} className={s.id === scope ? "active" : ""}
            aria-pressed={s.id === scope} onClick={() => pickScope(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="pager">
        <button aria-label={`Previous ${scope}`} onClick={() => move(-1)}>‹</button>
        <strong>{labelOf(scope, anchor)}</strong>
        <button aria-label={`Next ${scope}`} onClick={() => move(1)}>›</button>
        {!isCurrentPeriod && (
          <button className="pill" onClick={jumpToNow}>{jumpLabel(scope)}</button>
        )}
      </div>

      <section className="card habit-history-card">
        <header>
          <h3>Completed habits</h3>
          <span>{completedCount} completed</span>
        </header>
        {scope === "year" && visibleHabits.length > 0 && (
          <p className="hint habit-history-hint">
            Each number is how many days that habit was completed in the month.
          </p>
        )}
        {scope !== "year" && visibleHabits.length > 0 && (
          <p className="hint habit-history-hint">
            Click a day up to today to tick or untick a habit.
          </p>
        )}
        {habits.length === 0 ? (
          <p className="hint">No habits yet. Add some on Today to start tracking.</p>
        ) : visibleHabits.length === 0 ? (
          <p className="hint">No habits were tracked during this period.</p>
        ) : (
          <div className="habit-history-scroll">
            <table className="habit-history-table">
              <thead>
                <tr>
                  <th scope="col">Habit</th>
                  {columns.map((col) => (
                    <th scope="col" key={col.key} title={col.title}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleHabits.map((habit) => (
                  <tr key={habit.id}>
                    <th scope="row">{habit.name}</th>
                    {columns.map((col) => {
                      if (!existsInColumn(habit, col)) {
                        const missingLabel = `${habit.name}: not tracked in ${col.title}`;
                        return (
                          <td key={col.key} className="habit-history-inactive"
                            aria-label={missingLabel} title={missingLabel} />
                        );
                      }
                      const count = tally.get(`${habit.id}|${col.key}`) ?? 0;
                      const done = count > 0;
                      const cellClass = done ? "is-done" : "";
                      if (scope === "year") {
                        const cellLabel = `${habit.name}: completed ${count} ${count === 1 ? "day" : "days"} in ${col.title}`;
                        return (
                          <td key={col.key} className={cellClass}
                            aria-label={cellLabel} title={cellLabel}>
                            {count > 0
                              ? <span className="habit-history-count">{count}</span>
                              : <span className="habit-history-dot">·</span>}
                          </td>
                        );
                      }
                      const cellLabel = `${habit.name}: ${done ? "completed" : "not completed"} on ${col.title}`;
                      const content = done
                        ? <span className="habit-history-check">✓</span>
                        : <span className="habit-history-dot">·</span>;
                      if (col.key > todayKey) {
                        const futureLabel = `${cellLabel} (future date)`;
                        return (
                          <td key={col.key} className={`${cellClass} habit-history-future`}
                            aria-label={futureLabel} title={futureLabel}>
                            {content}
                          </td>
                        );
                      }
                      const cellId = `${habit.id}|${col.key}`;
                      return (
                        <td key={col.key} className={cellClass}>
                          <button type="button" className="habit-history-cell"
                            disabled={busyCell === cellId}
                            aria-pressed={done}
                            aria-label={`${cellLabel}. Click to ${done ? "untick" : "tick"}.`}
                            title={`${cellLabel} — click to ${done ? "untick" : "tick"}`}
                            onClick={() => { void toggleCell(habit.id, col.key, done); }}>
                            {content}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
