import { useEffect, useState } from "react";
import { ErrorBanner } from "../../components/ui/FeedbackBanner";
import { BuildingIcon, PlusIcon } from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { apiClient } from "../../services/apiClient";

export function DepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", code: "" });

  async function load() {
    try {
      setDepartments((await apiClient.get("/departments")).data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load departments.");
    }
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
    <section className="max-w-4xl space-y-6">
      <PageHeader title="Departments" subtitle="Register hospital departments authorized to request blood components." />
      <ErrorBanner message={error} className="mt-0" />

      <RevealSection>
        <form onSubmit={createDepartment} className="ui-card flex flex-wrap gap-3 p-5">
          <input
            required
            minLength="2"
            aria-label="Department name"
            className="ui-input flex-1 min-w-[200px]"
            placeholder="Department name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <input
            required
            minLength="2"
            aria-label="Department code"
            className="ui-input w-36 font-mono uppercase"
            placeholder="Code"
            value={form.code}
            onChange={(event) => setForm({ ...form, code: event.target.value })}
          />
          <button className="ui-btn-primary">
            <PlusIcon className="h-4 w-4" />
            <span>Create department</span>
          </button>
        </form>
      </RevealSection>

      <RevealSection delay={60}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {departments.map((department) => (
            <li key={department.id} className="ui-card-interactive flex items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200/70">
                  <BuildingIcon className="h-4 w-4" />
                </div>
                <span className="font-medium text-slate-900">
                  {department.name} ({department.code})
                </span>
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">{department.code}</span>
            </li>
          ))}
        </ul>
      </RevealSection>
    </section>
  );
}
