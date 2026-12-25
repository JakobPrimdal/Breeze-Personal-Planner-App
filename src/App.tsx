import { useState } from "react";
import TodayView from "./features/today/TodayView";
import WeekView from "./features/week/WeekView";

const pages = ["Today", "This Week", "Calendar"];

export default function App() {
  const [page, setPage] = useState("Today");
  return (
    <div className="app">
      <nav>
        <h2>My<br />Dashboard</h2>
        {pages.map((p) => (
          <button key={p} className={p === page ? "active" : ""} onClick={() => setPage(p)}>{p}</button>
        ))}
        <small>Private to you</small>
      </nav>
      <main>
        {page === "Today" ? <TodayView /> : page === "This Week" ? <WeekView /> : <><h1>{page}</h1><p>This page comes in a later version.</p></>}
      </main>
    </div>
  );
}
