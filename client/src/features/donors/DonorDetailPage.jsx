import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorBanner, LoadingState, SuccessBanner } from "../../components/ui/FeedbackBanner";
import { ShieldCheckIcon } from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

export function DonorDetailPage() {
  const { id } = useParams();
  const [donor, setDonor] = useState(null);
  const [history, setHistory] = useState({ screenings: [], donations: [] });
  const [contactNumber, setContactNumber] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([apiClient.get(`/donors/${id}`), apiClient.get(`/donors/${id}/history`)])
      .then(([response, historyResponse]) => {
        setDonor(response.data.data);
        setContactNumber(response.data.data.contactNumber);
        setStatus(response.data.data.status);
        setHistory(historyResponse.data.data);
      })
      .catch((requestError) => setError(requestError.response?.data?.error?.message || "Unable to load donor profile."))
      .finally(() => setLoading(false));
  }, [id]);

  async function save(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const response = await apiClient.patch(`/donors/${id}`, { contactNumber, status });
      setDonor(response.data.data);
      setMessage("Donor profile updated.");
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to update donor profile.");
    }
  }

  if (loading) return <LoadingState message="Loading donor profile…" />;
  if (!donor) {
    return (
      <section className="max-w-3xl">
        <ErrorBanner message={error || "Donor profile unavailable."} />
        <Link to="/donors" className="mt-4 inline-block text-sm font-medium text-rose-700 hover:underline">
          Back to donors
        </Link>
      </section>
    );
  }

  const initials = (donor.fullName || "D")
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <section className="max-w-4xl space-y-6">
      <PageHeader
        title={donor.fullName}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-700">Donor ID: {donor.donorId}</span>
            <span>·</span>
            <BloodGroupBadge bloodGroup={donor.bloodGroup} />
            <span>·</span>
            <span>Age: {donor.age}</span>
            <span>·</span>
            <StatusBadge status={donor.status} />
          </span>
        }
        backTo="/donors"
        backLabel="Back to donors"
        actions={
          <Link to="/screenings" className="ui-btn-outline">
            <ShieldCheckIcon className="h-4 w-4 text-rose-700" />
            <span>Open screening workflow</span>
          </Link>
        }
      />

      <div className="ui-card flex flex-wrap items-center gap-4 bg-gradient-to-r from-white via-white to-rose-50/50 p-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-700 to-rose-900 text-lg font-bold text-white shadow-sm">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Registered Clinical Profile</p>
          <p className="mt-0.5 text-sm text-slate-600">
            {history.screenings.length} screening(s) · {history.donations.length} donation(s) recorded
          </p>
        </div>
        <BloodGroupBadge bloodGroup={donor.bloodGroup} />
      </div>

      <ErrorBanner message={error} className="mt-0" />
      <SuccessBanner message={message} className="mt-0" />

      <RevealSection>
        <form onSubmit={save} className="ui-card grid gap-4 p-6 md:grid-cols-2">
          <label className="ui-label">
            Contact number
            <input
              required
              minLength="5"
              maxLength="30"
              className="ui-input"
              value={contactNumber}
              onChange={(event) => setContactNumber(event.target.value)}
            />
          </label>
          <label className="ui-label">
            Donor status
            <select className="ui-input" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
          <div className="md:col-span-2">
            <button className="ui-btn-primary">Save profile</button>
          </div>
        </form>
      </RevealSection>

      <RevealSection delay={80} className="grid gap-6 md:grid-cols-2">
        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Screening history</h3>
          {history.screenings.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No screening records yet.</p>
          ) : (
            <ul className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4">
              {history.screenings.map((item) => (
                <li key={item._id} className="relative flex items-center justify-between gap-3">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-600" aria-hidden="true" />
                  <div>
                    <Link className="font-mono text-xs font-semibold text-rose-700 hover:underline" to={`/screenings/${item._id}`}>
                      {item.screeningId}
                    </Link>
                    {item.reviewedBy && <p className="text-xs text-slate-500">Reviewed by {item.reviewedBy.name}</p>}
                  </div>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Donation history</h3>
          {history.donations.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No recorded donations.</p>
          ) : (
            <ul className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4">
              {history.donations.map((item) => (
                <li key={item._id} className="relative flex items-center justify-between gap-3">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-600" aria-hidden="true" />
                  <div>
                    <p className="font-mono text-xs font-semibold text-slate-900">{item.donationId}</p>
                    <p className="text-xs text-slate-500">{new Date(item.donationDate).toLocaleDateString()}</p>
                  </div>
                  {item.screening?.status && <StatusBadge status={item.screening.status} />}
                </li>
              ))}
            </ul>
          )}
        </section>
      </RevealSection>
    </section>
  );
}
