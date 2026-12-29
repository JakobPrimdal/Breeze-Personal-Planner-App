export type NavPage = "Today" | "This Week" | "Calendar" | "Goals" | "Vision Board" | "Habit Tracking" | "Meals" | "My Library";

export default function NavIcon({ page }: { page: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {page === "Today" && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </>
      )}
      {page === "This Week" && (
        <>
          <rect x="3" y="4" width="18" height="17" rx="2.5" />
          <path d="M3 9h18M9 9v12M15 9v12" />
        </>
      )}
      {page === "Calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2.5" />
          <path d="M16 3v4M8 3v4M3 10h18" />
          <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01M16 17.5h.01" strokeWidth="2.4" />
        </>
      )}
      {page === "Goals" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </>
      )}
      {page === "Vision Board" && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M4 17l5-5 4 4 2-2 5 5" />
        </>
      )}
      {page === "Habit Tracking" && (
        <>
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
          <path d="M4 8l6-4 6 6 5-4" />
        </>
      )}
      {page === "Meals" && (
        <>
          <path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10" />
          <path d="M16 3c-1.5 1-2 2.8-2 5s.5 4 2 5v8" />
        </>
      )}
      {page === "Stats" && (
        <>
          <path d="M4 20V13M10 20V7M16 20v-4M20 20H4" />
        </>
      )}
      {page === "My Library" && (
        <>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          <path d="M9 7h7M9 11h5" />
        </>
      )}
      {page.startsWith("custom:") && (
        <>
          <rect x="4" y="3" width="16" height="18" rx="2.5" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </>
      )}
    </svg>
  );
}
