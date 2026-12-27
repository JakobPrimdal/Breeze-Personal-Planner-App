import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addDays, fromKey, key, monday, short } from "../../shared/dates";
import { getMeals, setMeal, type MealEntry, type MealType } from "./mealsData";

type Scope = "day" | "week" | "month";

const scopes: { id: Scope; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

const mealTypes: {
  id: MealType;
  label: string;
  placeholder: string;
  optional?: boolean;
}[] = [
  { id: "breakfast", label: "Breakfast", placeholder: "What's for breakfast?" },
  { id: "lunch", label: "Lunch", placeholder: "What's for lunch?" },
  { id: "dinner", label: "Dinner", placeholder: "What's for dinner?" },
  { id: "snack", label: "Snack", placeholder: "Optional snack", optional: true },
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
  return {
    start: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
    end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0),
  };
}

function shift(scope: Scope, d: Date, dir: number) {
  if (scope === "day") return addDays(d, dir);
  if (scope === "week") return addDays(d, dir * 7);
  // Reset to the 1st so the 31st never overflows into the following month
  return new Date(d.getFullYear(), d.getMonth() + dir, 1);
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
  return anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

const jumpLabel = (scope: Scope) =>
  scope === "day" ? "Today" : scope === "week" ? "This week" : "This month";

const cellKey = (date: string, mealType: MealType) => `${date}|${mealType}`;

function AutoGrowTextarea({
  id,
  value,
  placeholder,
  onChange,
}: {
  id: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const resize = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [value]);

  return (
    <textarea ref={ref} id={id} rows={1} value={value} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)} />
  );
}

function MealDayCard({
  date,
  values,
  onChange,
  variant,
}: {
  date: string;
  values: Record<string, string>;
  onChange: (date: string, mealType: MealType, text: string) => void;
  variant: "day" | "grid";
}) {
  const day = fromKey(date);
  const weekday = day.toLocaleDateString("en-US", { weekday: "long" });
  const isToday = date === key(localToday());
  return (
    <section className={`card meal-day-card${variant === "day" ? " meal-day-single" : ""}${isToday ? " today" : ""}`}>
      <header>
        <h3>{weekday}</h3>
        <span>{short(day)}</span>
      </header>
      <div className="meal-fields">
        {mealTypes.map((m) => {
          const inputId = `meal-${date}-${m.id}`;
          return (
            <label key={m.id} htmlFor={inputId}
              className={`meal-field${m.optional ? " meal-field-optional" : ""}`}>
              <span className="meal-field-label">
                {m.label}
                {m.optional && <em>optional</em>}
              </span>
              <AutoGrowTextarea id={inputId}
                value={values[cellKey(date, m.id)] ?? ""}
                placeholder={m.placeholder}
                onChange={(text) => onChange(date, m.id, text)} />
            </label>
          );
        })}
      </div>
    </section>
  );
}

interface PendingMeal extends MealEntry {}

export default function MealsView() {
  const [scope, setScope] = useState<Scope>("day");
  const [anchor, setAnchor] = useState(localToday);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const pendingRef = useRef(new Map<string, PendingMeal>());
  const timersRef = useRef(new Map<string, number>());
  const rangeRef = useRef({ from: "", to: "" });

  const range = rangeFor(scope, anchor);
  const from = key(range.start);
  const to = key(range.end);

  const days = useMemo(() => {
    const list: Date[] = [];
    for (let d = range.start; d.getTime() <= range.end.getTime(); d = addDays(d, 1)) {
      list.push(d);
    }
    return list;
  }, [range.start, range.end]);

  const applyDb = useCallback(async (rFrom: string, rTo: string) => {
    const entries = await getMeals(rFrom, rTo);
    const next: Record<string, string> = {};
    for (const e of entries) next[cellKey(e.date, e.mealType)] = e.text;
    for (const [k, p] of pendingRef.current) {
      if (p.date >= rFrom && p.date <= rTo) next[k] = p.text;
    }
    if (rangeRef.current.from === rFrom && rangeRef.current.to === rTo) {
      setValues(next);
    }
  }, []);

  const flushAll = useCallback(async () => {
    for (const timer of timersRef.current.values()) window.clearTimeout(timer);
    timersRef.current.clear();
    const pending = Array.from(pendingRef.current.entries());
    await Promise.all(pending.map(async ([k, p]) => {
      try {
        await setMeal(p.date, p.mealType, p.text);
        if (pendingRef.current.get(k) === p) pendingRef.current.delete(k);
      } catch (e) {
        setError(`Could not save meals: ${e}`);
      }
    }));
  }, []);

  const persist = useCallback(async (k: string) => {
    timersRef.current.delete(k);
    const p = pendingRef.current.get(k);
    if (!p) return;
    try {
      await setMeal(p.date, p.mealType, p.text);
      if (pendingRef.current.get(k) === p) pendingRef.current.delete(k);
      setError("");
      const current = rangeRef.current;
      if (p.date >= current.from && p.date <= current.to) {
        const hasPending = Array.from(pendingRef.current.values())
          .some((item) => item.date >= current.from && item.date <= current.to);
        if (!hasPending) await applyDb(current.from, current.to);
      }
    } catch (e) {
      setError(`Could not save meal: ${e}`);
    }
  }, [applyDb]);

  useEffect(() => {
    rangeRef.current = { from, to };
    let cancelled = false;
    (async () => {
      await flushAll();
      const entries = await getMeals(from, to);
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const e of entries) next[cellKey(e.date, e.mealType)] = e.text;
      for (const [k, p] of pendingRef.current) {
        if (p.date >= from && p.date <= to) next[k] = p.text;
      }
      setValues(next);
      setError("");
    })().catch((e: unknown) => {
      if (!cancelled) setError(`Could not use the database: ${e}`);
    });
    return () => { cancelled = true; };
  }, [from, to, flushAll]);

  useEffect(() => () => {
    for (const timer of timersRef.current.values()) window.clearTimeout(timer);
    timersRef.current.clear();
    for (const p of pendingRef.current.values()) {
      void setMeal(p.date, p.mealType, p.text).catch(() => {});
    }
    pendingRef.current.clear();
  }, []);

  const updateMeal = useCallback((date: string, mealType: MealType, text: string) => {
    const k = cellKey(date, mealType);
    setValues((prev) => ({ ...prev, [k]: text }));
    pendingRef.current.set(k, { date, mealType, text });
    const existing = timersRef.current.get(k);
    if (existing !== undefined) window.clearTimeout(existing);
    timersRef.current.set(k, window.setTimeout(() => { void persist(k); }, 350));
  }, [persist]);

  const move = (dir: number) => setAnchor(shift(scope, anchor, dir));
  const jumpToNow = () => setAnchor(localToday());
  const pickScope = (next: Scope) => setScope(next);

  const today = localToday();
  const isCurrentPeriod = scope === "day"
    ? key(anchor) === key(today)
    : scope === "week"
      ? key(monday(anchor)) === key(monday(today))
      : anchor.getFullYear() === today.getFullYear() && anchor.getMonth() === today.getMonth();

  return (
    <>
      <span className="script">what's cooking</span>
      <h1>Meals</h1>
      <p className="lede">Plan breakfast, lunch, dinner, and an optional snack — sorted by day, week, or month.</p>
      {error && <p role="alert">{error}</p>}

      <div className="tabs" role="group" aria-label="Sort meals by">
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

      {scope === "day" ? (
        <div className="meal-day-view">
          <MealDayCard date={key(anchor)} values={values} onChange={updateMeal} variant="day" />
        </div>
      ) : (
        <div className={scope === "week" ? "meals-grid" : "meals-grid meals-month-grid"}>
          {days.map((day) => {
            const date = key(day);
            return (
              <MealDayCard key={date} date={date} values={values}
                onChange={updateMeal} variant="grid" />
            );
          })}
        </div>
      )}
    </>
  );
}
