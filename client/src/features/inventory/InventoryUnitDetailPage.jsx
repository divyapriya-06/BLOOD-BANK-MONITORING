import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorBanner, LoadingState, SuccessBanner } from "../../components/ui/FeedbackBanner";
import { LifecycleStepper, RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

const nextStatuses = {
  AVAILABLE: ["RESERVED", "DISCARDED"],
  RESERVED: ["AVAILABLE", "ISSUED", "DISCARDED"],
  ISSUED: [],
  EXPIRED: ["DISCARDED"],
  DISCARDED: []
};

function buildUnitSteps(unit) {
  const status = unit.status;
  const terminalBad = status === "EXPIRED" || status === "DISCARDED";
  return [
    { label: "Registered", caption: unit.unitId, state: "done" },
    {
      label: "Available",
      caption: status === "AVAILABLE" ? "Ready in stock" : "Processed",
      state: status === "AVAILABLE" ? "active" : "done"
    },
    {
      label: "Reserved",
      caption: status === "RESERVED" ? "Held for request" : status === "ISSUED" ? "Allocated" : "Pending",
      state: status === "RESERVED" ? "active" : status === "ISSUED" ? "done" : "pending"
    },
    {
      label: terminalBad ? status : "Issued",
      caption: status === "ISSUED" ? "Released" : terminalBad ? "Terminal" : "Final stage",
      state: terminalBad ? "rejected" : status === "ISSUED" ? "done" : "pending"
    }
  ];
}

export function InventoryUnitDetailPage() {
  const { id } = useParams();
  const [unit, setUnit] = useState(null);
  const [storageLocation, setStorageLocation] = useState("");
  const [targetStatus, setTargetStatus] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await apiClient.get(`/inventory/${id}`);
      setUnit(response.data.data);
      setStorageLocation(response.data.data.storageLocation || "");
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load blood unit.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function saveLocation(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const response = await apiClient.patch(`/inventory/${id}`, { storageLocation });
      setUnit(response.data.data);
      setMessage("Storage location updated.");
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to update unit.");
    }
  }

  async function changeStatus(event) {
    event.preventDefault();
    if (!targetStatus) return;
    if (!window.confirm(`Confirm changing ${unit.unitId} from ${unit.status} to ${targetStatus}?`)) return;
    setError("");
    setMessage("");
    try {
      await apiClient.post(`/inventory/${id}/status`, { status: targetStatus, reason });
      setMessage(`Unit status changed to ${targetStatus}.`);
      setTargetStatus("");
      setReason("");
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to change unit status.");
    }
  }

  if (loading) return <LoadingState message="Loading blood unit…" />;
  if (!unit) {
    return (
      <section className="max-w-4xl">
        <ErrorBanner message={error || "Blood unit unavailable."} />
        <Link to="/inventory/units" className="mt-4 inline-block text-sm font-medium text-rose-700 hover:underline">
          Back to units
        </Link>
      </section>
    );
  }

  return (
    <section className="max-w-4xl space-y-5">
      <PageHeader
        title={`Unit ${unit.unitId}`}
        subtitle={`${unit.bloodGroup} · ${unit.component.replaceAll("_", " ")}`}
        backTo="/inventory/units"
        backLabel="Back to units"
        actions={
          <div className="flex items-center gap-2">
            <BloodGroupBadge bloodGroup={unit.bloodGroup} />
            <StatusBadge status={unit.status} />
          </div>
        }
      />

      <LifecycleStepper steps={buildUnitSteps(unit)} />

      <ErrorBanner message={error} className="mt-0" />
      <SuccessBanner message={message} className="mt-0" />

      <RevealSection>
        <dl className="ui-card grid gap-4 p-6 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Status</dt>
            <dd className="mt-1 font-semibold text-slate-900">{unit.status}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Blood group / component</dt>
            <dd className="mt-1 text-sm text-slate-800">
              {unit.bloodGroup} · {unit.component.replaceAll("_", " ")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Donor / donation</dt>
            <dd className="mt-1 text-sm text-slate-800">
              {unit.donor?.fullName} ({unit.donor?.donorId}) · {unit.donation?.donationId}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Dates</dt>
            <dd className="mt-1 text-sm text-slate-800">
              Collected {new Date(unit.collectionDate).toLocaleDateString()} · Expires {new Date(unit.expiryDate).toLocaleDateString()}
            </dd>
          </div>
        </dl>
      </RevealSection>

      <RevealSection delay={60}>
        <form onSubmit={saveLocation} className="ui-card flex flex-wrap items-end gap-3 p-6">
          <label className="ui-label flex-1">
            Storage location
            <input maxLength="100" className="ui-input" value={storageLocation} onChange={(event) => setStorageLocation(event.target.value)} />
          </label>
          <button className="ui-btn-outline">Save location</button>
        </form>
      </RevealSection>

      {nextStatuses[unit.status].length > 0 && (
        <RevealSection delay={90}>
          <form onSubmit={changeStatus} className="ui-card flex flex-wrap items-end gap-3 p-6">
            <label className="ui-label min-w-[200px]">
              Change status
              <select required className="ui-input" value={targetStatus} onChange={(event) => setTargetStatus(event.target.value)}>
                <option value="">Select allowed transition</option>
                {nextStatuses[unit.status].map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
            <label className="ui-label flex-1">
              Reason
              <input maxLength="500" placeholder="Optional transition reason" className="ui-input" value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
            <button disabled={!targetStatus} className="ui-btn-primary">
              Confirm status change
            </button>
          </form>
        </RevealSection>
      )}

      <RevealSection delay={120}>
        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Inventory history</h3>
          {unit.history.length ? (
            <ol className="mt-4 space-y-3.5 border-l-2 border-rose-200 pl-4">
              {[...unit.history].reverse().map((entry) => (
                <li key={entry._id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-700" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-900">
                    {entry.fromStatus || "Created"} → {entry.toStatus} · {new Date(entry.changedAt).toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-500">
                    By {entry.changedBy?.name || "System"}
                    {entry.reason ? ` · ${entry.reason}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No history recorded.</p>
          )}
        </section>
      </RevealSection>
    </section>
  );
}
