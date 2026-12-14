import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";
import { useScrollProgress } from "../../hooks/useMotion";
import { ErrorBanner } from "../ui/FeedbackBanner";
import {
  BuildingIcon,
  ChartBarIcon,
  ClipboardIcon,
  CloseIcon,
  DashboardIcon,
  DropletIcon,
  FlaskIcon,
  HistoryIcon,
  LogoutIcon,
  MenuIcon,
  PackageCheckIcon,
  PulseIcon,
  ShieldCheckIcon,
  UsersIcon
} from "../ui/Icons";
import { ScrollProgressBar, ScrollToTopButton } from "../ui/Motion";

const ROLE_LABELS = {
  ADMIN: "Administrator",
  BLOOD_BANK_STAFF: "Blood Bank Staff",
  DEPARTMENT_STAFF: "Department Staff",
  AUDITOR: "Auditor"
};

function SidebarLink({ to, icon: Icon, children, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
          isActive
            ? "bg-gradient-to-r from-rose-700 to-rose-800 text-white shadow-sm"
            : "text-slate-600 hover:bg-slate-100/90 hover:text-slate-900"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${isActive ? "text-rose-100" : "text-slate-400 group-hover:text-rose-700"}`} />
          <span className="truncate">{children}</span>
          {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-rose-200" aria-hidden="true" />}
        </>
      )}
    </NavLink>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const { isScrolled } = useScrollProgress();
  const [logoutError, setLogoutError] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isAdmin = user?.role === "ADMIN";
  const closeNav = () => setMobileNavOpen(false);

  async function handleLogout() {
    setLogoutError("");
    try {
      await logout();
    } catch {
      setLogoutError("Unable to securely end the session. Check your connection and try again.");
    }
  }

  return (
    <div className="min-h-screen text-slate-900">
      <header
        className={`sticky top-0 z-30 border-b transition-all duration-300 ${
          isScrolled
            ? "border-rose-900/30 bg-rose-950/95 shadow-lg backdrop-blur-md"
            : "border-rose-900/20 bg-gradient-to-r from-rose-950 via-rose-900 to-rose-800 shadow-sm"
        } text-white`}
      >
        <div className="flex h-16 items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((open) => !open)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 sm:hidden"
              aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {mobileNavOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 transition-transform duration-300 hover:scale-105">
              <DropletIcon className="h-5 w-5 text-rose-100" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight sm:text-lg">Hospital Blood Bank</h1>
              <p className="hidden items-center gap-1.5 text-[11px] font-medium text-rose-200/90 sm:flex">
                <PulseIcon className="h-3 w-3 text-rose-300" />
                <span>Hematology Observatory &amp; Monitoring</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden items-center gap-2.5 rounded-xl bg-white/10 px-3 py-1.5 ring-1 ring-white/15 backdrop-blur-sm md:flex">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-700 text-xs font-bold text-white ring-1 ring-white/30">
                  {(user.name || "U").slice(0, 2).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-white">{user.name}</p>
                  <p className="text-[11px] text-rose-200">{ROLE_LABELS[user.role] || user.role}</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-white/20 active:scale-95"
            >
              <LogoutIcon className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
        <ScrollProgressBar />
      </header>

      {logoutError && (
        <div className="px-4 sm:px-6">
          <ErrorBanner message={logoutError} className="mt-3" />
        </div>
      )}

      <div className="flex flex-col sm:flex-row">
        {mobileNavOpen && (
          <div
            className="fixed inset-0 top-16 z-20 bg-slate-950/40 backdrop-blur-xs sm:hidden"
            onClick={closeNav}
            aria-hidden="true"
          />
        )}

        <nav
          aria-label="Primary navigation"
          className={`${
            mobileNavOpen ? "block animate-fade-in" : "hidden"
          } relative z-20 flex w-full shrink-0 flex-col justify-between border-b border-slate-200/80 bg-white/90 p-4 backdrop-blur-md sm:sticky sm:top-16 sm:flex sm:h-[calc(100vh-4rem)] sm:w-64 sm:overflow-y-auto sm:border-b-0 sm:border-r`}
        >
          <div>
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Workspace</p>
            <div className="space-y-1">
              <SidebarLink to="/dashboard" icon={DashboardIcon} onClick={closeNav}>Dashboard</SidebarLink>
              {user?.role === "BLOOD_BANK_STAFF" && (
                <>
                  <SidebarLink to="/donors" icon={UsersIcon} onClick={closeNav}>Donors</SidebarLink>
                  <SidebarLink to="/screenings" icon={ShieldCheckIcon} onClick={closeNav}>Screening</SidebarLink>
                  <SidebarLink to="/inventory" icon={FlaskIcon} onClick={closeNav}>Inventory</SidebarLink>
                  <SidebarLink to="/staff/requests" icon={ClipboardIcon} onClick={closeNav}>Blood requests</SidebarLink>
                  <SidebarLink to="/staff/allocations" icon={PackageCheckIcon} onClick={closeNav}>Allocations &amp; issue</SidebarLink>
                  <SidebarLink to="/staff/issues" icon={HistoryIcon} onClick={closeNav}>Issue history</SidebarLink>
                  <SidebarLink to="/reports" icon={ChartBarIcon} onClick={closeNav}>Reports</SidebarLink>
                </>
              )}
              {user?.role === "DEPARTMENT_STAFF" && (
                <>
                  <SidebarLink to="/department/requests" icon={ClipboardIcon} onClick={closeNav}>Blood requests</SidebarLink>
                  <SidebarLink to="/reports" icon={ChartBarIcon} onClick={closeNav}>My reports</SidebarLink>
                </>
              )}
              {isAdmin && (
                <>
                  <SidebarLink to="/inventory" icon={FlaskIcon} onClick={closeNav}>Inventory summary</SidebarLink>
                  <SidebarLink to="/admin/requests" icon={ClipboardIcon} onClick={closeNav}>Request &amp; issue overview</SidebarLink>
                  <SidebarLink to="/reports" icon={ChartBarIcon} onClick={closeNav}>Reports</SidebarLink>
                </>
              )}
            </div>

            {isAdmin && (
              <>
                <p className="mt-6 px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Administration</p>
                <div className="space-y-1">
                  <SidebarLink to="/users" icon={UsersIcon} onClick={closeNav}>Users</SidebarLink>
                  <SidebarLink to="/departments" icon={BuildingIcon} onClick={closeNav}>Departments</SidebarLink>
                </div>
              </>
            )}
          </div>

          {user && (
            <div className="mt-6 hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-rose-50/40 p-3.5 sm:block">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>Clinical Session Active</span>
              </div>
              <p className="mt-1 truncate text-xs text-slate-500">{ROLE_LABELS[user.role] || user.role}</p>
            </div>
          )}
        </nav>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div key={location.pathname} className="mx-auto max-w-7xl animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>

      <ScrollToTopButton />
    </div>
  );
}
