import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";

export function AppLayout() {
  const { user, logout } = useAuth();
  const [logoutError, setLogoutError] = useState("");
  const isAdmin = user?.role === "ADMIN";

  async function handleLogout() {
    setLogoutError("");
    try {
      await logout();
    } catch {
      setLogoutError("Unable to securely end the session. Check your connection and try again.");
    }
  }

  return (
    <div className="min-h-screen">
      <header className="bg-red-800 text-white px-6 py-4 flex justify-between items-center">
        <h1 className="font-semibold">Hospital Blood Bank</h1>
        <button onClick={handleLogout} className="border border-white/60 rounded px-3 py-1">Logout</button>
      </header>
      {logoutError && <p role="alert" className="bg-red-50 px-6 py-3 text-red-700">{logoutError}</p>}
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
