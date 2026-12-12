import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";

export function AppLayout() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  return (
    <div className="min-h-screen">
      <header className="bg-red-800 text-white px-6 py-4 flex justify-between items-center">
        <h1 className="font-semibold">Hospital Blood Bank</h1>
        <button onClick={logout} className="border border-white/60 rounded px-3 py-1">Logout</button>
      </header>
      <div className="flex">
        <nav className="w-56 min-h-[calc(100vh-64px)] bg-white border-r p-4 space-y-2">
          <NavLink className="block rounded px-3 py-2 hover:bg-red-50" to="/dashboard">Dashboard</NavLink>
          {isAdmin && <>
            <NavLink className="block rounded px-3 py-2 hover:bg-red-50" to="/users">Users</NavLink>
            <NavLink className="block rounded px-3 py-2 hover:bg-red-50" to="/departments">Departments</NavLink>
          </>}
        </nav>
        <main className="flex-1 p-6"><Outlet /></main>
      </div>
    </div>
  );
}
