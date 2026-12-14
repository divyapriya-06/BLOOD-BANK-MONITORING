import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorBanner } from "../../components/ui/FeedbackBanner";
import { PageHeader } from "../../components/ui/PageHeader";
import { apiClient } from "../../services/apiClient";

const initialForm = { donorId: "", fullName: "", age: "", contactNumber: "", bloodGroup: "" };
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function DonorRegistrationPage() {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await apiClient.post("/donors", { ...form, age: Number(form.age) });
      navigate(`/donors/${response.data.data._id}`);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to register donor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-3xl">
      <PageHeader
        title="Register donor"
        subtitle="Create a donor record before initiating clinical screening."
        backTo="/donors"
        backLabel="Back to donors"
      />
      <ErrorBanner message={error} />
      <form onSubmit={submit} className="ui-card mt-5 grid gap-4 p-6 md:grid-cols-2">
        <label className="ui-label">
          Donor ID
          <input
            required
            minLength="2"
            maxLength="40"
            pattern="[A-Za-z0-9-]+"
            placeholder="e.g. DNR-2026-001"
            className="ui-input font-mono"
            value={form.donorId}
            onChange={(event) => setForm({ ...form, donorId: event.target.value })}
          />
        </label>
        <label className="ui-label">
          Full name
          <input
            required
            minLength="2"
            maxLength="120"
            placeholder="Full legal name"
            className="ui-input"
            value={form.fullName}
            onChange={(event) => setForm({ ...form, fullName: event.target.value })}
          />
        </label>
        <label className="ui-label">
          Age
          <input
            required
            type="number"
            min="0"
            max="120"
            placeholder="Years"
            className="ui-input"
            value={form.age}
            onChange={(event) => setForm({ ...form, age: event.target.value })}
          />
        </label>
        <label className="ui-label">
          Contact number
          <input
            required
            minLength="5"
            maxLength="30"
            placeholder="Phone number"
            className="ui-input"
            value={form.contactNumber}
            onChange={(event) => setForm({ ...form, contactNumber: event.target.value })}
          />
        </label>
        <label className="ui-label">
          Blood group
          <select
            required
            className="ui-input"
            value={form.bloodGroup}
            onChange={(event) => setForm({ ...form, bloodGroup: event.target.value })}
          >
            <option value="">Select blood group</option>
            {bloodGroups.map((group) => (
              <option key={group}>{group}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Registration does not determine donation eligibility. Screening decisions are recorded separately by authorized staff.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4 md:col-span-2">
          <button disabled={saving} className="ui-btn-primary">
            {saving ? "Saving…" : "Register donor"}
          </button>
          <Link className="ui-btn-outline" to="/donors">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
