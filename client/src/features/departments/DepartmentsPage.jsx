import { useEffect, useState } from "react";
import { apiClient } from "../../services/apiClient";

export function DepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", code: "" });

  async function load() {
    try { setDepartments((await apiClient.get("/departments")).data.data); }
    catch (requestError) { setError(requestError.response?.data?.error?.message || "Unable to load departments."); }
  }

  useEffect(() => { load(); }, []);

  async function createDepartment(event) {
    event.preventDefault();
    setError("");
    try {
      await apiClient.post("/departments", form);
      setForm({ name: "", code: "" });
      load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to create department.");
    }
  }

  return (
    <section>
      <h2 className="text-2xl font-semibold">Departments</h2>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      <form onSubmit={createDepartment} className="mt-4 flex gap-3 rounded bg-white p-4 shadow">
        <input required minLength="2" aria-label="Department name" className="rounded border p-2" placeholder="Department name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <input required minLength="2" aria-label="Department code" className="rounded border p-2" placeholder="Code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} />
        <button className="rounded bg-red-800 px-3 py-2 text-white">Create department</button>
      </form>
      <ul className="mt-4 space-y-2">{departments.map((department) => (
        <li key={department.id} className="rounded bg-white p-4 shadow">{department.name} ({department.code})</li>
      ))}</ul>
    </section>
  );
}
