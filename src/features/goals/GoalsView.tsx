import { useCallback, useEffect, useState } from "react";
import { addDays, key, monthKey, yearKey } from "../../shared/dates";
import { addGoal, deleteGoal, getGoals, toggleGoal, type Goal, type GoalScope } from "./goalsData";
import Donut from "../today/Donut";

const scopes: { id: GoalScope; label: string; adjective: string }[] = [
  { id: "day", label: "Day", adjective: "daily" },
  { id: "month", label: "Month", adjective: "monthly" },
  { id: "year", label: "Year", adjective: "yearly" },
];

const localToday = () => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};

function periodOf(scope: GoalScope, d: Date) {
  if (scope === "day") return key(d);
  if (scope === "month") return monthKey(d);
  return yearKey(d);
}

function labelOf(scope: GoalScope, d: Date) {
  if (scope === "day") {
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  }
  if (scope === "month") return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return String(d.getFullYear());
}

function shift(scope: GoalScope, d: Date, dir: number) {
  if (scope === "day") return addDays(d, dir);
  // Reset to the 1st so the 31st never overflows into the following month
  if (scope === "month") return new Date(d.getFullYear(), d.getMonth() + dir, 1);
  return new Date(d.getFullYear() + dir, d.getMonth(), 1);
}

const jumpLabel = (scope: GoalScope) =>
  scope === "day" ? "Today" : scope === "month" ? "This month" : "This year";

export default function GoalsView() {
  const [scope, setScope] = useState<GoalScope>("day");
  const [anchor, setAnchor] = useState(localToday);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const period = periodOf(scope, anchor);
  const info = scopes.find((s) => s.id === scope) ?? scopes[0];

  const load = useCallback(() => getGoals(scope, period).then(setGoals), [scope, period]);
  const fail = (e: unknown) => setError(`Could not use the database: ${e}`);
  useEffect(() => { load().catch(fail); }, [load]);
  const run = (change: Promise<void>) => change.then(load).catch(fail);

  const move = (dir: number) => {
    setAnchor(shift(scope, anchor, dir));
    setText("");
  };
  const jumpToNow = () => {
    setAnchor(localToday());
    setText("");
  };
  const pickScope = (next: GoalScope) => {
    setScope(next);
    setText("");
  };

  const done = goals.filter((g) => g.isDone).length;
  const today = localToday();
  const isCurrentPeriod = scope === "day" ? period === key(today)
    : scope === "month" ? period === monthKey(today)
    : period === yearKey(today);

  return (
    <>
      <span className="script">aim high</span>
      <h1>Goals</h1>
      <p className="lede">Sort your goals by day, month, or year — whatever keeps you moving.</p>
      {error && <p role="alert">{error}</p>}

      <div className="tabs" role="group" aria-label="Sort goals by">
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

      <div className="columns">
        <Donut title={`${info.label} goals`} empty={`Add a ${info.adjective} goal to get started.`}
          done={done} total={goals.length} />
        <section className="card goals-card">
          <header>
            <h3>{info.label} goals</h3>
            <span>{done} of {goals.length} done</span>
          </header>
          {goals.length ? (
            <ul>
              {goals.map((g) => (
                <li key={g.id} className={g.isDone ? "done" : ""}>
                  <label>
                    <input type="checkbox" checked={!!g.isDone} onChange={() => run(toggleGoal(g))} />
                    <span>{g.title}</span>
                  </label>
                  <button aria-label="Delete goal" onClick={() => run(deleteGoal(g.id))}>×</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">No {info.adjective} goals yet.</p>
          )}
          <form onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) run(addGoal(text.trim(), scope, period));
            setText("");
          }}>
            <input value={text} onChange={(e) => setText(e.target.value)}
              placeholder={`+ Add a ${info.adjective} goal`}
              aria-label={`Add a ${info.adjective} goal`} />
          </form>
        </section>
      </div>
    </>
  );
}
