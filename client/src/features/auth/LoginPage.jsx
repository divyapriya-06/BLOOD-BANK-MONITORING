import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";

export function LoginPage() {
  const { user, login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  if (user) return <Navigate to="/dashboard" replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    try { await login(identifier, password); }
    catch (requestError) { setError(requestError.response?.data?.error?.message || "Login failed."); }
  }

  return (
    <main className="min-h-screen flex items-center justify-center">
      <form onSubmit={submit} className="w-full max-w-sm rounded-lg bg-white p-6 shadow">
        <h1 className="mb-6 text-xl font-semibold">Hospital Blood Bank</h1>
        {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        <label className="block mb-4">User identifier<input className="mt-1 block w-full rounded border p-2" value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" /></label>
        <label className="block mb-6">Password<input type="password" className="mt-1 block w-full rounded border p-2" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></label>
        <button className="w-full rounded bg-red-800 py-2 text-white">Sign in</button>
      </form>
    </main>
  );
}
