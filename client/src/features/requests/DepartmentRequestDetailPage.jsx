import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import { LifecycleStepper, RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { BloodGroupBadge, StatusBadge, UrgencyBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

function display(value = "") {
  return value.replaceAll("_", " ");
}

function buildRequestSteps(req) {
  const rejected = req.status === "REJECTED" || req.status === "CANCELLED";
  const approved = ["APPROVED", "PARTIALLY_FULFILLED", "FULFILLED"].includes(req.status);
  const allocated = (req.allocatedQuantity || 0) > 0;
  const fulfilled = req.status === "FULFILLED";

  return [
    { label: "Submitted", caption: req.requestRef, state: "done" },
    {
      label: rejected ? display(req.status) : "Reviewed",
      caption: approved ? "Approved" : rejected ? "Closed" : "In review",
      state: rejected ? "rejected" : approved ? "done" : "active"
    },
    {
      label: "Allocated",
      caption: allocated ? `${req.allocatedQuantity} unit(s)` : "Awaiting units",
      state: allocated ? "done" : approved ? "active" : "pending"
    },
    {
      label: "Fulfilled",
      caption: fulfilled ? "Completed" : (req.issuedQuantity || 0) > 0 ? "In progress" : "Awaiting issue",
      state: fulfilled ? "done" : (req.issuedQuantity || 0) > 0 ? "active" : "pending"
    }
  ];
}

export function DepartmentRequestDetailPage() {
  const { id } = useParams();
  const [bloodRequest, setBloodRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient
      .get(`/requests/mine/${id}`)
      .then((response) => {
        if (active) setBloodRequest(response.data.data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.error?.message || "Unable to load the request.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  if (loading) return <LoadingState message="Loading request details…" />;
  if (!bloodRequest) {
    return (
      <section className="max-w-4xl">
        <ErrorBanner message={error || "Request unavailable."} />
        <Link className="mt-4 inline-block text-sm font-medium text-blue-700 hover:underline" to="/department/requests">
          Back to my requests
        </Link>
      </section>
    );
  }

  return (
    <section className="max-w-4xl space-y-6">
      <PageHeader
        title={`Request ${bloodRequest.requestRef}`}
        subtitle={`Submitted ${new Date(bloodRequest.createdAt).toLocaleString()}`}
        backTo="/department/requests"
        backLabel="My requests"
        actions={
          <div className="flex items-center gap-2">
            <UrgencyBadge urgency={bloodRequest.urgency} />
            <StatusBadge status={bloodRequest.status} />
          </div>
        }
      />

      <LifecycleStepper steps={buildRequestSteps(bloodRequest)} />

      <ErrorBanner message={error} className="mt-0" />

      <RevealSection>
        <div className="ui-card grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Blood group</p>
            <div className="mt-1.5">
              <BloodGroupBadge bloodGroup={bloodRequest.requestedBloodGroup} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Component</p>
            <p className="mt-1 text-sm font-medium text-slate-900">{display(bloodRequest.component)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Quantity</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900">{bloodRequest.requestedQuantity}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Urgency</p>
            <div className="mt-1">
              <UrgencyBadge urgency={bloodRequest.urgency} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Allocated</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900">{bloodRequest.allocatedQuantity || 0}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Issued</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900">
              {bloodRequest.issuedQuantity || 0}/{bloodRequest.requestedQuantity}
            </p>
          </div>
          <div className="border-t border-slate-100 pt-3 sm:col-span-2 lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Clinical reference</p>
            <p className="mt-1 text-sm text-slate-800">{bloodRequest.clinicalReference}</p>
          </div>
          {bloodRequest.rejectionReason && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-sm text-rose-900 sm:col-span-2 lg:col-span-3">
              <span className="font-semibold">Reason:</span> {bloodRequest.rejectionReason}
            </div>
          )}
        </div>
      </RevealSection>

      <RevealSection delay={80}>
        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Request history</h3>
          {bloodRequest.history?.length ? (
            <ol className="mt-4 space-y-3.5 border-l-2 border-blue-200 pl-4">
              {bloodRequest.history.map((item) => (
                <li key={item._id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-700" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-900">{display(item.action)}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(item.at).toLocaleString()} · {item.actor?.name || "System"}
                  </p>
                  {item.details && <p className="mt-1 text-sm text-slate-700">{item.details}</p>}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No history has been recorded.</p>
          )}
        </section>
      </RevealSection>
    </section>
  );
}
