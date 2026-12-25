import { useState } from "react";
import TodayView from "./features/today/TodayView";
import WeekView from "./features/week/WeekView";
import CalendarView from "./features/calendar/CalendarView";
import GoalsView from "./features/goals/GoalsView";
import LibraryView from "./features/library/LibraryView";
import NavIcon, { type NavPage } from "./shared/NavIcon";

const pages: NavPage[] = ["Today", "This Week", "Calendar", "Goals", "My Library"];

export default function App() {
  const [page, setPage] = useState<NavPage>("Today");
  return (
    <div className="app">
      <nav>
        <h2>My<br />Dashboard</h2>
        {pages.map((p) => (
          <button key={p} className={p === page ? "active" : ""} onClick={() => setPage(p)}>
            <NavIcon page={p} />
            <span>{p}</span>
          </button>
        ))}
        <small>Private to you</small>
      </nav>
      <main>
        {page === "Today" ? <TodayView />
          : page === "This Week" ? <WeekView />
          : page === "Calendar" ? <CalendarView />
          : page === "Goals" ? <GoalsView />
          : <LibraryView />}
      </main>
    </div>
  );
}
