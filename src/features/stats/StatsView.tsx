import { useCallback, useEffect, useState } from "react";
import { addDays, key, monday } from "../../shared/dates";
import { getStats, type StatsRange, type StatsSummary } from "./statsData";

type PeriodTab = "week" | "month" | "year" | "all";

const tabs: { id: PeriodTab; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
  { id: "all", label: "All time" },
];

const localToday = () => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};

function rangeOf(tab: PeriodTab, anchor: Date): StatsRange | null {
  if (tab === "all") return null;
  if (tab === "week") {
    const start = monday(anchor);
    return { from: key(start), to: key(addDays(start, 6)) };
  }
  if (tab === "month") {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    return { from: key(start), to: key(end) };
  }
  const start = new Date(anchor.getFullYear(), 0, 1);
  const end = new Date(anchor.getFullYear(), 11, 31);
  return { from: key(start), to: key(end) };
}

function labelOf(tab: PeriodTab, anchor: Date) {
  if (tab === "week") {
    const start = monday(anchor);
    const end = addDays(start, 6);
    const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return `${fmt(start)} to ${fmt(end)}`;
  }
  if (tab === "month") {
    return anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  return String(anchor.getFullYear());
}

function shift(tab: PeriodTab, anchor: Date, dir: number) {
  if (tab === "week") return addDays(anchor, dir * 7);
  if (tab === "month") return new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1);
  return new Date(anchor.getFullYear() + dir, 0, 1);
}

const jumpLabel = (tab: PeriodTab) =>
  tab === "week" ? "This week" : tab === "month" ? "This month" : "This year";

function isCurrentPeriod(tab: PeriodTab, anchor: Date) {
  const today = new Date();
  if (tab === "week") return key(monday(anchor)) === key(monday(today));
  if (tab === "month") {
    return anchor.getFullYear() === today.getFullYear() && anchor.getMonth() === today.getMonth();
  }
  return anchor.getFullYear() === today.getFullYear();
}

export default function StatsView() {
  const [tab, setTab] = useState<PeriodTab>("week");
  const [anchor, setAnchor] = useState(localToday);
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => getStats(rangeOf(tab, anchor)).then(setStats), [tab, anchor]);
  useEffect(() => { load().catch((e: unknown) => setError(`Could not use the database: ${e}`)); }, [load]);

  const periodName = tab === "all" ? "all time" : tab;

  return (
    <>
      <span className="script">look how far</span>
      <h1>Stats</h1>
      <p className="lede">A look at what you've completed — to-dos, habits, and goals, each on their own.</p>
      {error && <p role="alert">{error}</p>}

      <div className="tabs" role="group" aria-label="Stats period">
        {tabs.map((t) => (
          <button key={t.id} className={t.id === tab ? "active" : ""}
            aria-pressed={t.id === tab} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab !== "all" && (
        <div className="pager">
          <button aria-label={`Previous ${tab}`} onClick={() => setAnchor(shift(tab, anchor, -1))}>‹</button>
          <strong>{labelOf(tab, anchor)}</strong>
          <button aria-label={`Next ${tab}`} onClick={() => setAnchor(shift(tab, anchor, 1))}>›</button>
          {!isCurrentPeriod(tab, anchor) && (
            <button className="pill" onClick={() => setAnchor(localToday())}>{jumpLabel(tab)}</button>
          )}
        </div>
      )}

      {stats && (
        <div className="stats-grid">
          <section className="card stats-card">
            <header><h3>To-dos</h3><span>{periodName}</span></header>
            <div className="stats-number">{stats.todos}</div>
            <p className="stats-caption">to-dos completed</p>
          </section>
          <section className="card stats-card">
            <header><h3>Habits</h3><span>{periodName}</span></header>
            <div className="stats-number">{stats.habits}</div>
            <p className="stats-caption">habits completed</p>
          </section>
          <section className="card stats-card">
            <header><h3>Goals</h3><span>{periodName}</span></header>
            <div className="stats-number">{stats.goals.total}</div>
            <p className="stats-caption">goals completed</p>
            <ul className="stats-breakdown">
              <li><span>Daily</span><strong>{stats.goals.day}</strong></li>
              <li><span>Monthly</span><strong>{stats.goals.month}</strong></li>
              <li><span>Yearly</span><strong>{stats.goals.year}</strong></li>
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
