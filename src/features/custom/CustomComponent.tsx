import { useEffect, useState } from "react";
import { key, monday } from "../../shared/dates";
import type { Item } from "../../shared/types";
import { addItem, deleteItem, getWeek, updateItem } from "../week/weekData";
import DayCard from "../week/DayCard";
import Donut from "../today/Donut";
import HabitsCard from "../today/HabitsCard";
import { addGoal, deleteGoal, getGoals, toggleGoal, type Goal } from "../goals/goalsData";
import { getBooks, type Book } from "../library/booksData";
import BookCover from "../library/BookCover";
import type { CustomComponentId } from "./components";

function TodayTodosCard({ onChanged }: { onChanged: () => void }) {
  const now = new Date();
  const date = key(now);
  const week = key(monday(now));
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getWeek(week)
      .then((all) => setItems(all.filter((i) => i.date === date)))
      .catch((e: unknown) => setError(`Could not use the database: ${e}`));
  }, [week, date]);
  const run = (change: Promise<void>) => change
    .then(() => getWeek(week))
    .then((all) => { setItems(all.filter((i) => i.date === date)); onChanged(); })
    .catch((e: unknown) => setError(`Could not use the database: ${e}`));

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <DayCard title="Today's to-dos" className="" items={items}
        onAdd={(t, isPriority) => run(addItem(t, week, date, isPriority))}
        onToggle={(i) => run(updateItem({ ...i, isDone: i.isDone ? 0 : 1 }))}
        onStar={(i) => run(updateItem({ ...i, isPriority: i.isPriority ? 0 : 1 }))}
        onDelete={(i) => run(deleteItem(i.id))} />
    </>
  );
}

function TodayProgressCard() {
  const now = new Date();
  const date = key(now);
  const week = key(monday(now));
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getWeek(week)
      .then((all) => setItems(all.filter((i) => i.date === date)))
      .catch((e: unknown) => setError(`Could not use the database: ${e}`));
  }, [week, date]);

  const today = items.filter((i) => i.date === date);
  return (
    <>
      {error && <p role="alert" className="form-error">{error}</p>}
      <Donut title="Today's progress" done={today.filter((i) => i.isDone).length} total={today.length} />
    </>
  );
}

function DailyGoalsCard({ onChanged }: { onChanged: () => void }) {
  const now = new Date();
  const date = key(now);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const load = () => getGoals("day", date).then(setGoals);
  useEffect(() => {
    load().catch((e: unknown) => setError(`Could not use the database: ${e}`));
  }, [date]);
  const run = (change: Promise<void>) => change.then(load).then(onChanged)
    .catch((e: unknown) => setError(`Could not use the database: ${e}`));
  const done = goals.filter((g) => g.isDone).length;

  return (
    <section className="card goals-card">
      <header>
        <h3>Daily goals</h3>
        <span>{done} of {goals.length} done</span>
      </header>
      {error && <p role="alert">{error}</p>}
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
        <p className="hint">No daily goals yet.</p>
      )}
      <form onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) run(addGoal(text.trim(), "day", date));
        setText("");
      }}>
        <input value={text} onChange={(e) => setText(e.target.value)}
          placeholder="+ Add a daily goal" aria-label="Add a daily goal" />
      </form>
    </section>
  );
}

function LibraryShelfWidget() {
  const [books, setBooks] = useState<Book[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getBooks().then(setBooks).catch((e: unknown) => setError(`Could not use the database: ${e}`));
  }, []);

  return (
    <section className="card custom-library-widget">
      <header>
        <h3>My Library</h3>
        <span>{books.length} {books.length === 1 ? "book" : "books"}</span>
      </header>
      {error && <p role="alert">{error}</p>}
      {books.length ? (
        <div className="custom-library-grid">
          {books.map((book, i) => (
            <div key={book.id} className="custom-library-book">
              <BookCover book={book} seed={i} />
              <strong>{book.title}</strong>
              <span>{book.author || "Unknown author"}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="hint">No finished books yet. Add some in My Library.</p>
      )}
    </section>
  );
}

export default function CustomComponent({ id, onChanged }: { id: CustomComponentId; onChanged: () => void }) {
  switch (id) {
    case "today-todos": return <TodayTodosCard onChanged={onChanged} />;
    case "habits": return <HabitsCard date={key(new Date())} onChanged={onChanged} />;
    case "progress": return <TodayProgressCard />;
    case "daily-goals": return <DailyGoalsCard onChanged={onChanged} />;
    case "library": return <LibraryShelfWidget />;
  }
}
