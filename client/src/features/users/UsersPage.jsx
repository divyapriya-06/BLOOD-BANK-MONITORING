import { useEffect, useState } from "react";
import { apiClient } from "../../services/apiClient";

export function UsersPage() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", identifier: "", password: "", role: "DEPARTMENT_STAFF" });

  async function load() {
    try { setUsers((await apiClient.get("/users")).data.data); }
    catch (requestError) { setError(requestError.response?.data?.error?.message || "Unable to load users."); }
  }

  useEffect(() => { load(); }, []);

  async function deactivate(id) {
    await apiClient.patch(`/users/${id}/deactivate`);
    load();
  }

  async function createUser(event) {
    event.preventDefault();
    setError("");
    try {
      await apiClient.post("/users", form);
      setForm({ name: "", identifier: "", password: "", role: "DEPARTMENT_STAFF" });
      load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to create user.");
    }
  }

  return (
    <section>
      <h2 className="text-2xl font-semibold">Users</h2>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      <form onSubmit={createUser} className="mt-4 grid gap-3 rounded bg-white p-4 shadow md:grid-cols-5">
        <input required minLength="2" aria-label="Name" className="rounded border p-2" placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <input required minLength="2" aria-label="Identifier" className="rounded border p-2" placeholder="Identifier" value={form.identifier} onChange={(event) => setForm({ ...form, identifier: event.target.value })} />
        <input required minLength="8" type="password" aria-label="Password" className="rounded border p-2" placeholder="Password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        <select aria-label="Role" className="rounded border p-2" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
          <option value="ADMIN">Administrator</option>
          <option value="BLOOD_BANK_STAFF">Blood bank staff</option>
          <option value="DEPARTMENT_STAFF">Department staff</option>
          <option value="AUDITOR">Auditor</option>
        </select>
        <button className="rounded bg-red-800 px-3 py-2 text-white">Create user</button>
      </form>
      <div className="mt-4 overflow-x-auto rounded bg-white shadow">
        <table className="w-full text-left">
          <thead><tr><th className="p-3">Name</th><th>Identifier</th><th>Role</th><th>Status</th><th /></tr></thead>
          <tbody>{users.map((user) => (
            <tr key={user.id} className="border-t"><td className="p-3">{user.name}</td><td>{user.identifier}</td><td>{user.role}</td><td>{user.active ? "Active" : "Inactive"}</td><td>{user.active && <button className="rounded border px-2 py-1" onClick={() => deactivate(user.id)}>Deactivate</button>}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
