import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorBanner, LoadingState, SuccessBanner } from "../../components/ui/FeedbackBanner";
import { CheckCircleIcon } from "../../components/ui/Icons";
import { LifecycleStepper, RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

function buildScreeningSteps(screening) {
  const isRejected = screening.status === "REJECTED";
  const isApproved = screening.status === "APPROVED";
  const hasDonation = Boolean(screening.donation);
  const inProgress = screening.status === "IN_PROGRESS";

  return [
    {
      label: "Created",
      caption: screening.screeningId,
      state: "done"
    },
    {
      label: "In Progress",
      caption: inProgress ? "Active review" : isApproved || isRejected ? "Completed" : "Awaiting",
      state: inProgress ? "active" : isApproved || isRejected ? "done" : "pending"
    },
    {
      label: isRejected ? "Rejected" : "Decision",
      caption: isRejected ? "Not eligible" : isApproved ? "Approved" : "Pending sign-off",
      state: isRejected ? "rejected" : isApproved ? "done" : inProgress ? "active" : "pending"
    },
    {
      label: "Donation",
      caption: hasDonation ? screening.donation.donationId : isApproved ? "Ready to record" : "Locked",
      state: hasDonation ? "done" : isApproved ? "active" : "pending"
    }
  ];
}

export function ScreeningDetailPage() {
  const { id } = useParams();
  const [screening, setScreening] = useState(null);
  const [notes, setNotes] = useState("");
  const [donationDate, setDonationDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await apiClient.get(`/screenings/${id}`);
      setScreening(response.data.data);
      setNotes(response.data.data.notes || "");
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load screening record.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function update(path, data, successMessage) {
    setError("");
    setMessage("");
    try {
      await apiClient[path.method](path.url, data);
      setMessage(successMessage);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to update screening.");
    }
  }

  if (loading) return <LoadingState message="Loading screening record…" />;
  if (!screening) {
    return (
      <section className="max-w-3xl">
        <ErrorBanner message={error || "Screening record unavailable."} />
        <Link to="/screenings" className="mt-4 inline-block text-sm font-medium text-rose-700 hover:underline">
          Back to screenings
        </Link>
      </section>
    );
  }

  const canReview = ["PENDING", "IN_PROGRESS"].includes(screening.status);
  return (
    <section className="max-w-4xl space-y-5">
      <PageHeader
        title={`Screening ${screening.screeningId}`}
        subtitle={`Donor: ${screening.donor?.fullName} (${screening.donor?.donorId}) · ${screening.donor?.bloodGroup} · Status: ${screening.status}`}
        backTo="/screenings"
        backLabel="Back to screenings"
        actions={
          <div className="flex items-center gap-2">
            <BloodGroupBadge bloodGroup={screening.donor?.bloodGroup} />
            <StatusBadge status={screening.status} />
          </div>
        }
      />

      <LifecycleStepper steps={buildScreeningSteps(screening)} />

      {screening.reviewedBy && (
        <p className="text-xs text-slate-500">
          Reviewed by {screening.reviewedBy.name} on {new Date(screening.reviewedAt).toLocaleString()}
        </p>
      )}

      <ErrorBanner message={error} className="mt-0" />
      <SuccessBanner message={message} className="mt-0" />

      {screening.notes && (
        <RevealSection>
          <div className="ui-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Recorded review notes</p>
            <p className="mt-1.5 text-sm text-slate-700">Review notes: {screening.notes}</p>
          </div>
        </RevealSection>
      )}

      {screening.status === "PENDING" && (
        <div>
          <button
            className="ui-btn-outline"
            onClick={() => update({ method: "patch", url: `/screenings/${id}/progress` }, { notes }, "Screening marked in progress.")}
          >
            Mark in progress
          </button>
        </div>
      )}

      {canReview && (
        <RevealSection delay={60}>
          <div className="ui-card p-6">
            <h3 className="text-base font-semibold text-slate-900">Clinical screening decision</h3>
            <p className="mt-1 text-xs text-slate-500">Document findings before recording an explicit staff authorization.</p>
            <label className="ui-label mt-4">
              Qualified staff review notes
              <textarea
                maxLength="1000"
                rows={3}
                placeholder="Enter objective clinical screening observations…"
                className="ui-input"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-600 to-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:from-emerald-500 hover:to-emerald-700 active:scale-[0.98]"
                onClick={() => update({ method: "post", url: `/screenings/${id}/review` }, { decision: "APPROVED", notes }, "Screening approved by staff.")}
              >
                Approve screening
              </button>
              <button
                className="ui-btn-primary"
                onClick={() => update({ method: "post", url: `/screenings/${id}/review` }, { decision: "REJECTED", notes }, "Screening rejected by staff.")}
              >
                Reject screening
              </button>
            </div>
          </div>
        </RevealSection>
      )}

      {screening.status === "APPROVED" && !screening.donation && (
        <RevealSection delay={90}>
          <form
            className="ui-card flex flex-wrap items-end gap-4 p-6"
            onSubmit={(event) => {
              event.preventDefault();
              update(
                { method: "post", url: "/screenings/donations" },
                {
                  donorId: screening.donor?._id,
                  screeningId: screening._id,
                  donationDate: new Date(`${donationDate}T00:00:00`).toISOString()
                },
                "Donation recorded."
              );
            }}
          >
            <label className="ui-label min-w-[200px]">
              Donation date
              <input required type="date" className="ui-input" value={donationDate} onChange={(event) => setDonationDate(event.target.value)} />
            </label>
            <button className="ui-btn-primary">Record donation</button>
          </form>
        </RevealSection>
      )}

      {screening.donation && (
        <RevealSection delay={90}>
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900">
            <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-700" />
            <p className="font-medium">
              Donation {screening.donation.donationId} recorded on {new Date(screening.donation.donationDate).toLocaleDateString()}.
            </p>
          </div>
        </RevealSection>
      )}
    </section>
  );
}
