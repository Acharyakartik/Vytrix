import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-lg px-3.5 py-2 text-sm font-medium transition ${
    isActive
      ? "bg-indigo-600 text-white"
      : "text-slate-300 hover:bg-slate-800 hover:text-white"
  }`;

export default function AppLayout() {
  const { user, businesses, activeBusiness, selectBusiness, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 shrink-0 bg-slate-900 text-white flex flex-col">
        <div className="px-6 py-5 border-b border-slate-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            General SMB
          </p>
          <h1 className="text-xl font-bold tracking-tight">VyaparOS</h1>
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          <NavLink to="/dashboard" className={navLinkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/team" className={navLinkClass}>
            Team &amp; Roles
          </NavLink>
          <NavLink to="/settings" className={navLinkClass}>
            Business Settings
          </NavLink>
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400">
          <p className="font-medium text-slate-200 truncate">{user?.full_name}</p>
          <p className="truncate">{user?.email}</p>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label htmlFor="business-switcher" className="text-xs font-semibold uppercase text-slate-500">
              Active Business
            </label>
            <select
              id="business-switcher"
              value={activeBusiness?.id ?? ""}
              onChange={(e) => selectBusiness(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              {businesses.map((biz) => (
                <option key={biz.id} value={biz.id}>
                  {biz.name} ({biz.role})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => navigate("/setup")}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
            >
              + New Business
            </button>
          </div>

          <div className="flex items-center gap-3">
            {activeBusiness && (
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                Role: {activeBusiness.role}
              </span>
            )}
            <button
              type="button"
              onClick={logout}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 transition"
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-5xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
