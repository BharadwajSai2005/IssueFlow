import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { BarChart3, Bug, FolderKanban, KanbanSquare, LayoutDashboard, ListChecks, LogOut, Menu, Settings, Sparkles, UserCheck, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV = [
  ["/", "Dashboard", LayoutDashboard, true], ["/projects", "My Projects", FolderKanban], ["/issues", "All Issues", Bug],
  ["/issues?mine=1", "My Issues", UserCheck], ["/kanban", "Kanban Board", KanbanSquare], ["/ai", "AI Assistant", Sparkles],
  ["/team", "Team", Users], ["/analytics", "Analytics", BarChart3], ["/profile", "Settings", Settings],
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen md:flex">
      <aside className={`${open ? "block" : "hidden"} w-60 shrink-0 border-r border-paper-line bg-white md:block`}>
        <Link to="/" className="flex items-center gap-2 px-5 py-4 text-lg font-semibold text-brand"><ListChecks className="h-5 w-5" />IssueFlow</Link>
        <nav className="space-y-0.5 px-2" onClick={() => setOpen(false)}>
          {NAV.map(([to, text, Icon, end]) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm ${isActive && !to.includes("?") ? "bg-brand-tint font-medium text-brand-dark" : "text-ink-soft hover:bg-paper"}`}>
              <Icon className="h-4 w-4" />{text}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-paper-line bg-white px-4 py-3">
          <button className="md:hidden" aria-label="Toggle menu" onClick={() => setOpen(!open)}><Menu className="h-5 w-5" /></button>
          <span className="hidden text-sm text-ink-soft md:block">Signed in as <b className="text-ink">{user.full_name}</b> ({user.role.replace("_", " ")})</span>
          <button className="btn-ghost" onClick={logout}><LogOut className="h-4 w-4" />Log out</button>
        </header>
        <main className="mx-auto max-w-6xl p-4 md:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
