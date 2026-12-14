import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import { PageHeader } from "../../components/ui/PageHeader";
import { apiClient } from "../../services/apiClient";

const initialForm = { donationId: "", unitId: "", component: "", collectionDate: "", expiryDate: "", storageLocation: "", status: "AVAILABLE", reason: "" };
const components = ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"];

export function RegisterBloodUnitPage() {
  const [form, setForm] = useState(initialForm);
  const [donations, setDonations] = useState([]);
  const [loadingDonations, setLoadingDonations] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    apiClient
      .get("/screenings/donations", { params: { page: 1, limit: 100 } })
      .then((response) => setDonations(response.data.data.items))
      .catch((requestError) => setError(requestError.response?.data?.error?.message || "Unable to load donation records."))
      .finally(() => setLoadingDonations(false));
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await apiClient.post("/inventory", {
        ...form,
        collectionDate: new Date(`${form.collectionDate}T00:00:00`).toISOString(),
        expiryDate: new Date(`${form.expiryDate}T00:00:00`).toISOString()
      });
      navigate(`/inventory/units/${response.data.data._id}`);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to register blood unit.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-3xl space-y-5">
      <PageHeader
        title="Register blood unit"
        subtitle="Select an existing recorded donation. Registration is explicit; donations do not automatically create inventory."
        backTo="/inventory/units"
        backLabel="Back to inventory"
      />
      <ErrorBanner message={error} className="mt-0" />
      {loadingDonations ? (
        <LoadingState message="Loading donations…" className="mt-0" />
      ) : donations.length === 0 ? (
        <EmptyState message="No donation records are available for unit registration." className="mt-0" />
      ) : (
        <form onSubmit={submit} className="ui-card grid gap-4 p-6 md:grid-cols-2">
          <label className="ui-label md:col-span-2">
            Recorded donation
            <select required className="ui-input" value={form.donationId} onChange={(event) => setForm({ ...form, donationId: event.target.value })}>
              <option value="">Select donation</option>
              {donations.map((donation) => (
                <option key={donation._id} value={donation._id}>
                  {donation.donationId} · {donation.donor?.fullName} · {donation.donor?.bloodGroup} · {new Date(donation.donationDate).toLocaleDateString()}
                </option>
              ))}
            </select>
          </label>
          <label className="ui-label">
            Unit ID
            <input
              required
              minLength="2"
              maxLength="40"
              pattern="[A-Za-z0-9-]+"
              placeholder="e.g. UNIT-2026-001"
              className="ui-input font-mono"
              value={form.unitId}
              onChange={(event) => setForm({ ...form, unitId: event.target.value })}
            />
          </label>
          <label className="ui-label">
            Component
            <select required className="ui-input" value={form.component} onChange={(event) => setForm({ ...form, component: event.target.value })}>
              <option value="">Select component</option>
              {components.map((item) => (
                <option key={item} value={item}>
                  {item.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="ui-label">
            Collection date
            <input required type="date" className="ui-input" value={form.collectionDate} onChange={(event) => setForm({ ...form, collectionDate: event.target.value })} />
          </label>
          <label className="ui-label">
            Expiry date
            <input required type="date" className="ui-input" value={form.expiryDate} onChange={(event) => setForm({ ...form, expiryDate: event.target.value })} />
          </label>
          <label className="ui-label">
            Storage location
            <input maxLength="100" placeholder="e.g. Cold Room A · Rack 2" className="ui-input" value={form.storageLocation} onChange={(event) => setForm({ ...form, storageLocation: event.target.value })} />
          </label>
          <label className="ui-label">
            Initial status
            <select className="ui-input" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="AVAILABLE">Available</option>
              <option value="DISCARDED">Discarded</option>
            </select>
          </label>
          {form.status === "DISCARDED" && (
            <label className="ui-label md:col-span-2">
              Reason
              <input required minLength="3" maxLength="500" className="ui-input" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
            </label>
          )}
          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4 md:col-span-2">
            <button disabled={saving} className="ui-btn-primary">
              {saving ? "Saving…" : "Register unit"}
            </button>
            <Link className="ui-btn-outline" to="/inventory/units">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}
