import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState, SuccessBanner } from "../../components/ui/FeedbackBanner";
import { PlusIcon } from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

export function ScreeningPage() {
  const [donors, setDonors] = useState([]);
  const [screenings, setScreenings] = useState([]);
  const [donorId, setDonorId] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadScreenings(nextStatus = status) {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/screenings", { params: { status: nextStatus || undefined, page: 1, limit: 50 } });
      setScreenings(response.data.data.items);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load screenings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiClient
      .get("/donors", { params: { status: "ACTIVE", page: 1, limit: 100 } })
      .then((response) => setDonors(response.data.data.items))
      .catch((requestError) => setError(requestError.response?.data?.error?.message || "Unable to load donors."));
  }, []);

  useEffect(() => { loadScreenings(); }, [status]);

  async function create(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await apiClient.post("/screenings", { donorId });
      setDonorId("");
      setMessage(`Screening ${response.data.data.screeningId} created.`);
      await loadScreenings();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to create screening.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <PageHeader
        title="Screening records"
        subtitle="Qualified staff record and review screening decisions. No eligibility is inferred automatically."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={message} />

      <form onSubmit={create} className="ui-card mt-5 flex flex-wrap items-end gap-3 p-4">
        <label className="ui-label min-w-[260px] flex-1">
          Donor
          <select required aria-label="Donor" className="ui-input" value={donorId} onChange={(event) => setDonorId(event.target.value)}>
            <option value="">Select a donor</option>
            {donors.map((donor) => (
              <option key={donor._id} value={donor._id}>
                {donor.donorId} — {donor.fullName}
              </option>
            ))}
          </select>
        </label>
        <button disabled={saving || donors.length === 0} className="ui-btn-primary">
          <PlusIcon className="h-4 w-4" />
          <span>{saving ? "Creating…" : "Create screening"}</span>
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{screenings.length} screening record(s)</p>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>Filter status</span>
          <select
            aria-label="Filter screening status"
            className="ui-input w-auto min-w-[160px]"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
      </div>

      {loading ? (
        <LoadingState message="Loading screening records…" className="mt-4" />
      ) : screenings.length === 0 ? (
        <EmptyState message="No screening records found." className="mt-4" />
      ) : (
        <RevealSection className="ui-card mt-4 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Screening ID</th>
                  <th>Donor</th>
                  <th>Blood group</th>
                  <th>Status</th>
                  <th className="text-right">Review</th>
                </tr>
              </thead>
              <tbody>
                {screenings.map((screening) => (
                  <tr key={screening._id}>
                    <td className="font-mono text-xs font-semibold text-slate-900">{screening.screeningId}</td>
                    <td className="font-medium text-slate-900">{screening.donor?.fullName || "Donor record"}</td>
                    <td>
                      <BloodGroupBadge bloodGroup={screening.donor?.bloodGroup} />
                    </td>
                    <td>
                      <StatusBadge status={screening.status} />
                    </td>
                    <td className="text-right">
                      <Link className="font-medium text-rose-700 hover:text-rose-900 hover:underline" to={`/screenings/${screening._id}`}>
                        Open record
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealSection>
      )}
    </section>
  );
}
