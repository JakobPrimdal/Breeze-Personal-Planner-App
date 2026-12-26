import { useEffect, useState } from "react";
import TodayView from "./features/today/TodayView";
import WeekView from "./features/week/WeekView";
import CalendarView from "./features/calendar/CalendarView";
import GoalsView from "./features/goals/GoalsView";
import LibraryView from "./features/library/LibraryView";
import NavIcon, { type NavPage } from "./shared/NavIcon";
import SettingsMenu from "./shared/SettingsMenu";
import { applyTheme, getStoredTheme, type ThemeId } from "./shared/theme";
import { getStoredShelfStyle, saveShelfStyle, type ShelfStyle } from "./features/library/shelfStyle";

const pages: NavPage[] = ["Today", "This Week", "Calendar", "Goals", "My Library"];

export default function App() {
  const [page, setPage] = useState<NavPage>("Today");
  const [theme, setTheme] = useState<ThemeId>(() => {
    const initial = getStoredTheme();
    applyTheme(initial, false);
    return initial;
  });
  useEffect(() => { applyTheme(theme); }, [theme]);
  const [shelfStyle, setShelfStyle] = useState<ShelfStyle>(() => getStoredShelfStyle());
  useEffect(() => { saveShelfStyle(shelfStyle); }, [shelfStyle]);

  return (
    <div className="app">
      <nav>
        <h2>Breeze</h2>
        {pages.map((p) => (
          <button key={p} className={p === page ? "active" : ""} onClick={() => setPage(p)}>
            <NavIcon page={p} />
            <span>{p}</span>
          </button>
        ))}
          <div className="nav-bottom">
              <SettingsMenu theme={theme} onChange={setTheme}
                showShelfStyle={page === "My Library"}
                shelfStyle={shelfStyle} onShelfStyleChange={setShelfStyle} />
              <small>Private to you</small>
              <small style={{ display: "block", fontSize: 10, opacity: 0.6, marginTop: 2 }}>
                  Version 1.0
              </small>
          </div>
      </nav>
      <main>
        {page === "Today" ? <TodayView />
          : page === "This Week" ? <WeekView />
          : page === "Calendar" ? <CalendarView />
          : page === "Goals" ? <GoalsView />
          : <LibraryView shelfStyle={shelfStyle} />}
      </main>
    </div>
  );
}
