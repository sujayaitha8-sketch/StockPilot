import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";

const nav = [
  { to: "/",          label: "Dashboard" },
  { to: "/setup",     label: "Store Setup" },
  { to: "/sales",     label: "Sales" },
  { to: "/scan",      label: "Scan Receipt" },
  { to: "/plan",      label: "AI Plan" },
  { to: "/discards",  label: "Discards" },
  { to: "/purchases", label: "Stock Received" },
  { to: "/impact",    label: "Impact Report" },
  { to: "/results",   label: "Results" },
  { to: "/settings",  label: "Settings" },
];

export function Sidebar() {
  const { theme, toggle } = useTheme();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-56 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex h-14 items-center gap-2.5 px-5 border-b border-zinc-100 dark:border-zinc-800">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white text-xs font-bold">
          S
        </div>
        <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          StockPilot
        </span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === "/"}
            className={({ isActive }) =>
              cn(
                "flex items-center rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                  : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              )
            }
          >
            {l.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-zinc-100 dark:border-zinc-800 p-4">
        <div className="flex items-center justify-between">
          <span className="text-[12px] text-zinc-400">{theme === "dark" ? "Dark" : "Light"}</span>
          <button
            onClick={toggle}
            className={cn(
              "relative h-5 w-9 rounded-full transition-colors",
              theme === "dark" ? "bg-emerald-600" : "bg-zinc-300"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                theme === "dark" ? "translate-x-4" : "translate-x-0.5"
              )}
            />
          </button>
        </div>
      </div>
    </aside>
  );
}
