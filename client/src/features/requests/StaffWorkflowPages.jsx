import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState, SuccessBanner } from "../../components/ui/FeedbackBanner";
import { LifecycleStepper, RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar } from "../../components/ui/PaginationBar";
import { BloodGroupBadge, StatusBadge, UrgencyBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

const requestStatuses = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"];
const allocationStatuses = ["RESERVING", "ACTIVE", "PARTIALLY_ISSUED", "ISSUED", "CANCELLING", "CANCELLED"];
const issueStatuses = ["ISSUING", "ISSUED", "FAILED"];
const display = (value = "") => value.replaceAll("_", " ");
const messageFrom = (error, fallback) => error.response?.data?.error?.message || fallback;

function buildStaffRequestSteps(req) {
  const rejected = req.status === "REJECTED" || req.status === "CANCELLED";
  const approved = ["APPROVED", "PARTIALLY_FULFILLED", "FULFILLED"].includes(req.status);
  const allocated = (req.allocatedQuantity || 0) > 0;
  const fulfilled = req.status === "FULFILLED";

  return [
    { label: "Submitted", caption: req.requestRef, state: "done" },
    {
      label: rejected ? display(req.status) : "Staff Review",
      caption: approved ? "Approved" : rejected ? "Rejected" : "Awaiting decision",
      state: rejected ? "rejected" : approved ? "done" : "active"
    },
    {
      label: "Allocation",
      caption: allocated ? `${req.allocatedQuantity} unit(s) reserved` : "Select units",
      state: allocated ? "done" : approved ? "active" : "pending"
    },
    {
      label: "Issue",
      caption: `${req.issuedQuantity || 0}/${req.requestedQuantity} issued`,
      state: fulfilled ? "done" : (req.issuedQuantity || 0) > 0 ? "active" : "pending"
    }
  ];
}

export function StaffRequestsPage() {
  const [result, setResult] = useState({ items: [], pagination: { page: 1, pages: 0, total: 0 } });
  const [filters, setFilters] = useState({ search: "", status: "PENDING", urgency: "" });
  const [query, setQuery] = useState(filters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/requests", {
        params: { ...query, search: query.search || undefined, status: query.status || undefined, urgency: query.urgency || undefined, page, limit: 20 }
      });
      setResult(response.data.data);
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to load blood requests."));
    } finally {
      setLoading(false);
    }
  }, [page, query]);
  useEffect(() => { load(); }, [load]);

  function search(event) {
    event.preventDefault();
    setPage(1);
    setQuery(filters);
  }

  return (
    <section className="space-y-5">
      <PageHeader title="Blood request review" subtitle="Search and process department-submitted requests." />

      <form onSubmit={search} className="ui-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="ui-label">
          Search reference
          <input
            aria-label="Search request reference"
            placeholder="REQ-..."
            className="ui-input font-mono"
            value={filters.search}
            onChange={(event) => setFilters({ ...filters, search: event.target.value })}
          />
        </label>
        <label className="ui-label">
          Status
          <select aria-label="Filter request status" className="ui-input" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
            <option value="">All statuses</option>
            {requestStatuses.map((status) => (
              <option key={status} value={status}>
                {display(status)}
              </option>
            ))}
          </select>
        </label>
        <label className="ui-label">
          Urgency
          <select aria-label="Filter request urgency" className="ui-input" value={filters.urgency} onChange={(event) => setFilters({ ...filters, urgency: event.target.value })}>
            <option value="">All urgency levels</option>
            <option value="ROUTINE">Routine</option>
            <option value="URGENT">Urgent</option>
            <option value="EMERGENCY">Emergency</option>
          </select>
        </label>
        <div className="flex items-end">
          <button className="ui-btn-secondary w-full sm:w-auto">Apply filters</button>
        </div>
      </form>

      <ErrorBanner message={error} className="mt-0" />

      {loading ? (
        <LoadingState message="Loading requests…" className="mt-0" />
      ) : result.items.length === 0 ? (
        <EmptyState message="No requests match these filters." className="mt-0" />
      ) : (
        <div className="ui-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Department</th>
                  <th>Blood</th>
                  <th>Component</th>
                  <th>Quantity</th>
                  <th>Urgency</th>
                  <th>Status</th>
                  <th className="text-right">Review</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item) => (
                  <tr key={item._id}>
                    <td className="font-mono text-xs font-semibold text-slate-900">{item.requestRef}</td>
                    <td className="font-medium text-slate-800">{item.department?.name || "Department"}</td>
                    <td>
                      <BloodGroupBadge bloodGroup={item.requestedBloodGroup} />
                    </td>
                    <td>{display(item.component)}</td>
                    <td className="tabular-nums">{item.requestedQuantity}</td>
                    <td>
                      <UrgencyBadge urgency={item.urgency} />
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="text-right">
                      <Link className="font-medium text-blue-700 hover:text-blue-900 hover:underline" to={`/staff/requests/${item._id}`}>
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && <PaginationBar pagination={result.pagination} page={page} setPage={setPage} />}
    </section>
  );
}

export function StaffRequestDetailPage() {
  const { id } = useParams();
  const [bloodRequest, setBloodRequest] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [units, setUnits] = useState([]);
  const [selectedUnits, setSelectedUnits] = useState([]);
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get(`/requests/${id}`);
      const requestData = response.data.data;
      setBloodRequest(requestData);
      const allocationsResponse = await apiClient.get("/allocations", { params: { requestId: id, page: 1, limit: 100 } });
      setAllocations(allocationsResponse.data.data.items);
      if (requestData.status === "APPROVED") {
        const unitsResponse = await apiClient.get("/inventory", {
          params: { bloodGroup: requestData.requestedBloodGroup, component: requestData.component, status: "AVAILABLE", expiry: "NOT_EXPIRED", page: 1, limit: 100 }
        });
        setUnits(unitsResponse.data.data.items);
      } else {
        setUnits([]);
      }
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to load request details."));
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function review(decision) {
    if (decision === "REJECTED" && rejectionReason.trim().length < 3) {
      setError("Enter a rejection reason of at least three characters.");
      return;
    }
    const confirmation = decision === "APPROVED" ? "Confirm staff approval of this blood request?" : "Confirm rejection of this blood request?";
    if (!window.confirm(confirmation)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await apiClient.post(`/requests/${id}/review`, decision === "APPROVED" ? { decision } : { decision, rejectionReason });
      setMessage(`Request ${decision.toLowerCase()} by staff.`);
      await load();
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to process request review."));
    } finally {
      setSaving(false);
    }
  }

  async function allocate(event) {
    event.preventDefault();
    if (!selectedUnits.length) {
      setError("Select at least one available blood unit.");
      return;
    }
    if (!window.confirm(`Reserve ${selectedUnits.length} blood unit(s) for this request?`)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await apiClient.post("/allocations", { requestId: id, unitIds: selectedUnits });
      setSelectedUnits([]);
      setMessage("Selected units reserved for this request.");
      await load();
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to allocate units."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState message="Loading request details…" />;
  if (!bloodRequest) {
    return (
      <section className="max-w-4xl">
        <ErrorBanner message={error || "Request unavailable."} />
        <Link className="mt-4 inline-block text-sm font-medium text-blue-700 hover:underline" to="/staff/requests">
          Back to requests
        </Link>
      </section>
    );
  }
  const canReview = ["PENDING", "UNDER_REVIEW"].includes(bloodRequest.status);
  const remaining = bloodRequest.requestedQuantity - (bloodRequest.allocatedQuantity || 0);

  return (
    <section className="max-w-4xl space-y-6">
      <PageHeader
        title={`Review ${bloodRequest.requestRef}`}
        subtitle={`${bloodRequest.department?.name} · ${bloodRequest.requestedBy?.name}`}
        backTo="/staff/requests"
        backLabel="Request queue"
        actions={
          <div className="flex items-center gap-2">
            <UrgencyBadge urgency={bloodRequest.urgency} />
            <StatusBadge status={bloodRequest.status} />
          </div>
        }
      />

      <LifecycleStepper steps={buildStaffRequestSteps(bloodRequest)} />

      <ErrorBanner message={error} className="mt-0" />
      <SuccessBanner message={message} className="mt-0" />

      <RevealSection>
        <dl className="ui-card grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Requested blood</dt>
            <dd className="mt-1.5 flex items-center gap-2 text-sm font-medium text-slate-900">
              <BloodGroupBadge bloodGroup={bloodRequest.requestedBloodGroup} />
              <span>{display(bloodRequest.component)}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Quantity / urgency</dt>
            <dd className="mt-1.5 flex items-center gap-2 text-sm text-slate-900">
              <span className="font-semibold tabular-nums">{bloodRequest.requestedQuantity}</span>
              <span>·</span>
              <UrgencyBadge urgency={bloodRequest.urgency} />
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Allocated / issued</dt>
            <dd className="mt-1.5 text-sm font-semibold tabular-nums text-slate-900">
              {bloodRequest.allocatedQuantity || 0} / {bloodRequest.issuedQuantity || 0}
            </dd>
          </div>
          <div className="border-t border-slate-100 pt-3 sm:col-span-2 lg:col-span-3">
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Clinical reference</dt>
            <dd className="mt-1 text-sm text-slate-800">{bloodRequest.clinicalReference}</dd>
          </div>
        </dl>
      </RevealSection>

      {canReview && (
        <RevealSection delay={60}>
          <div className="ui-card p-6">
            <h3 className="text-base font-semibold text-slate-900">Staff review</h3>
            <p className="mt-1 text-xs text-slate-500">
              Review the submitted request according to hospital policy. Approval does not determine clinical compatibility or release.
            </p>
            <label className="ui-label mt-4">
              Rejection reason (required to reject)
              <textarea
                maxLength="500"
                rows={2}
                aria-label="Rejection reason"
                className="ui-input"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
              />
            </label>
            <div className="mt-4 flex flex-wrap gap-3">
              <button disabled={saving} onClick={() => review("APPROVED")} className="ui-btn-secondary">
                Approve request
              </button>
              <button disabled={saving} onClick={() => review("REJECTED")} className="ui-btn-danger-outline">
                Reject request
              </button>
            </div>
          </div>
        </RevealSection>
      )}

      {bloodRequest.status === "APPROVED" && remaining > 0 && (
        <RevealSection delay={90}>
          <form onSubmit={allocate} className="ui-card p-6">
            <h3 className="text-base font-semibold text-slate-900">Allocate available units</h3>
            <p className="mt-1 text-xs text-slate-500">
              Up to {remaining} additional unit(s) can be reserved. Qualified staff remain responsible for clinical release decisions.
            </p>
            {units.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No matching unexpired available units are currently listed.</p>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {units.map((unit) => {
                  const checked = selectedUnits.includes(unit._id);
                  return (
                    <label
                      key={unit._id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                        checked ? "border-blue-500 bg-blue-50/70 ring-1 ring-blue-300" : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                        checked={checked}
                        disabled={!checked && selectedUnits.length >= remaining}
                        onChange={(event) =>
                          setSelectedUnits((current) => (event.target.checked ? [...current, unit._id] : current.filter((value) => value !== unit._id)))
                        }
                      />
                      <span className="text-slate-700">
                        <strong className="font-mono text-xs text-slate-900">{unit.unitId}</strong> · {unit.bloodGroup} · {display(unit.component)} · Expires{" "}
                        {new Date(unit.expiryDate).toLocaleDateString()}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            <button disabled={saving || !selectedUnits.length} className="ui-btn-secondary mt-4">
              {saving ? "Reserving…" : "Reserve selected units"}
            </button>
          </form>
        </RevealSection>
      )}

      <RevealSection delay={120} className="space-y-3">
        <h3 className="text-lg font-semibold text-slate-900">Allocations</h3>
        {allocations.length ? (
          <div className="space-y-3">
            {allocations.map((allocation) => (
              <article key={allocation._id} className="ui-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">
                    <span className="font-mono text-xs">{allocation.allocationRef}</span> · {display(allocation.status)}
                  </p>
                  <StatusBadge status={allocation.status} />
                </div>
                <p className="mt-1.5 text-sm text-slate-600">
                  {allocation.quantity} unit(s) · {allocation.units.map((unit) => unit.unitId).join(", ")}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState message="No units have been allocated." className="mt-0" />
        )}
      </RevealSection>

      <RevealSection delay={150}>
        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Review history</h3>
          <ol className="mt-4 space-y-3.5 border-l-2 border-slate-200 pl-4">
            {bloodRequest.history.map((item) => (
              <li key={item._id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-600" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-900">{display(item.action)}</p>
                <p className="text-xs text-slate-500">
                  {new Date(item.at).toLocaleString()} · {item.actor?.name || "Staff"}
                </p>
                {item.details && <p className="mt-1 text-sm text-slate-700">{item.details}</p>}
              </li>
            ))}
          </ol>
        </section>
      </RevealSection>
    </section>
  );
}

function BloodIssueForm({ allocation, onIssued }) {
  const reservableUnits = allocation.units.filter((unit) => unit.status === "RESERVED" && new Date(unit.expiryDate) > new Date());
  const [unitIds, setUnitIds] = useState([]);
  const [form, setForm] = useState({
    issueReference: "",
    authorizedName: "",
    credential: "",
    clinicalAuthorizationReference: "",
    compatibilityDecisionReference: ""
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!unitIds.length) return setError("Select one or more reserved, unexpired units.");
    if (!window.confirm(`Confirm issue of ${unitIds.length} unit(s)?`)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await apiClient.post("/issues", {
        allocationId: allocation._id,
        unitIds,
        issueReference: form.issueReference,
        authorizedBy: { name: form.authorizedName, credential: form.credential },
        clinicalAuthorizationReference: form.clinicalAuthorizationReference,
        compatibilityDecisionReference: form.compatibilityDecisionReference,
        releaseAuthorized: true
      });
      setMessage("Issue recorded and units marked issued.");
      setUnitIds([]);
      onIssued();
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to record the issue."));
    } finally {
      setSaving(false);
    }
  }

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <form onSubmit={submit} className="mt-5 grid gap-3.5 border-t border-slate-200/80 pt-5 sm:grid-cols-2">
      <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs text-slate-600 sm:col-span-2">
        Record qualified-personnel authorization and compatibility/release references. This system does not make clinical decisions.
      </p>
      {reservableUnits.length ? (
        <fieldset className="grid gap-2 sm:col-span-2">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Reserved units to issue</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {reservableUnits.map((unit) => {
              const checked = unitIds.includes(unit._id);
              return (
                <label
                  key={unit._id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm transition ${
                    checked ? "border-blue-500 bg-blue-50/70" : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                    checked={checked}
                    onChange={(event) =>
                      setUnitIds((current) => (event.target.checked ? [...current, unit._id] : current.filter((id) => id !== unit._id)))
                    }
                  />
                  <span className="font-mono text-xs font-semibold text-slate-900">{unit.unitId}</span>
                  <span className="text-xs text-slate-500">· expires {new Date(unit.expiryDate).toLocaleDateString()}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <p className="text-sm text-slate-500 sm:col-span-2">No reserved, unexpired units remain to issue.</p>
      )}
      <label className="ui-label">
        Issue reference
        <input required minLength="2" maxLength="100" className="ui-input font-mono" value={form.issueReference} onChange={update("issueReference")} />
      </label>
      <label className="ui-label">
        Qualified authorizer name
        <input required minLength="2" maxLength="120" className="ui-input" value={form.authorizedName} onChange={update("authorizedName")} />
      </label>
      <label className="ui-label">
        Authorizer credential/reference
        <input required minLength="2" maxLength="120" className="ui-input" value={form.credential} onChange={update("credential")} />
      </label>
      <label className="ui-label">
        Clinical authorization reference
        <input required minLength="3" maxLength="200" className="ui-input" value={form.clinicalAuthorizationReference} onChange={update("clinicalAuthorizationReference")} />
      </label>
      <label className="ui-label sm:col-span-2">
        Compatibility decision reference
        <input required minLength="3" maxLength="200" className="ui-input" value={form.compatibilityDecisionReference} onChange={update("compatibilityDecisionReference")} />
      </label>
      <ErrorBanner message={error} className="mt-0 sm:col-span-2" />
      <SuccessBanner message={message} className="mt-0 sm:col-span-2" />
      <div className="sm:col-span-2">
        <button disabled={saving || !reservableUnits.length} className="ui-btn-secondary">
          {saving ? "Recording…" : "Record authorized issue"}
        </button>
      </div>
    </form>
  );
}

export function StaffAllocationsPage() {
  const [allocations, setAllocations] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/allocations", { params: { status: status || undefined, page: 1, limit: 100 } });
      setAllocations(response.data.data.items);
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to load allocations."));
    } finally {
      setLoading(false);
    }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  async function cancel(allocation) {
    if (!window.confirm(`Cancel ${allocation.allocationRef} and release only safely releasable units?`)) return;
    setError("");
    setMessage("");
    try {
      await apiClient.post(`/allocations/${allocation._id}/cancel`);
      setMessage(`Allocation ${allocation.allocationRef} cancelled.`);
      await load();
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to cancel allocation."));
    }
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Unit allocations and issue"
        subtitle="Review reservations, safely cancel allocations, record authorized issues, and inspect issue history."
      />

      <div className="ui-card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm font-medium text-slate-600">{allocations.length} allocation record(s)</p>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>Allocation status</span>
          <select aria-label="Filter allocation status" className="ui-input w-auto min-w-[170px]" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {allocationStatuses.map((value) => (
              <option key={value} value={value}>
                {display(value)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ErrorBanner message={error} className="mt-0" />
      <SuccessBanner message={message} className="mt-0" />

      {loading ? (
        <LoadingState message="Loading allocations…" className="mt-0" />
      ) : allocations.length ? (
        <div className="space-y-4">
          {allocations.map((allocation, index) => (
            <RevealSection key={allocation._id} delay={index * 45}>
              <article className="ui-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-mono text-base font-bold text-slate-900">{allocation.allocationRef}</h3>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {allocation.request?.requestRef} · {allocation.request?.department?.name} · {allocation.quantity} unit(s)
                    </p>
                  </div>
                  <StatusBadge status={allocation.status} />
                </div>
                <p className="mt-3 text-xs text-slate-600">{allocation.units.map((unit) => `${unit.unitId} (${unit.status})`).join(", ")}</p>
                {allocation.status === "ACTIVE" && (
                  <button className="ui-btn-danger-outline mt-4" onClick={() => cancel(allocation)}>
                    Cancel allocation
                  </button>
                )}
                {["ACTIVE", "PARTIALLY_ISSUED"].includes(allocation.status) && (
                  <BloodIssueForm key={`${allocation._id}-${allocation.issuedUnits?.length || 0}`} allocation={allocation} onIssued={load} />
                )}
              </article>
            </RevealSection>
          ))}
        </div>
      ) : (
        <EmptyState message="No allocations found." className="mt-0" />
      )}
    </section>
  );
}

export function StaffIssuesPage() {
  const [result, setResult] = useState({ items: [], pagination: { page: 1, pages: 0, total: 0 } });
  const [status, setStatus] = useState("ISSUED");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/issues", { params: { status: status || undefined, page, limit: 20 } });
      setResult(response.data.data);
    } catch (requestError) {
      setError(messageFrom(requestError, "Unable to load issue history."));
    } finally {
      setLoading(false);
    }
  }, [page, status]);
  useEffect(() => { load(); }, [load]);

  return (
    <section className="space-y-5">
      <PageHeader title="Blood issue history" subtitle="Auditable records of staff-authorized issues and their references." />

      <div className="ui-card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm font-medium text-slate-600">{result.pagination.total || 0} issue record(s)</p>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>Issue status</span>
          <select
            aria-label="Filter issue status"
            className="ui-input w-auto min-w-[160px]"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
          >
            <option value="">All statuses</option>
            {issueStatuses.map((value) => (
              <option key={value} value={value}>
                {display(value)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ErrorBanner message={error} className="mt-0" />

      {loading ? (
        <LoadingState message="Loading issue history…" className="mt-0" />
      ) : result.items.length ? (
        <div className="ui-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Request</th>
                  <th>Department</th>
                  <th>Units</th>
                  <th>Authorizer</th>
                  <th>References</th>
                  <th>Issued</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((issue) => (
                  <tr key={issue._id}>
                    <td>
                      <p className="font-mono text-xs font-semibold text-slate-900">{issue.issueRef}</p>
                      <div className="mt-1">
                        <StatusBadge status={issue.status} />
                      </div>
                    </td>
                    <td className="font-mono text-xs font-medium text-slate-800">{issue.request?.requestRef}</td>
                    <td className="font-medium text-slate-800">{issue.request?.department?.name}</td>
                    <td className="font-mono text-xs text-slate-700">{issue.units.map((unit) => unit.unitId).join(", ")}</td>
                    <td className="text-slate-700">
                      {issue.authorizedBy.name} · <span className="font-mono text-xs">{issue.authorizedBy.credential}</span>
                    </td>
                    <td className="text-xs text-slate-600">
                      {issue.issueReference}
                      <br />
                      {issue.compatibilityDecisionReference}
                    </td>
                    <td className="text-xs text-slate-500">{issue.issuedAt ? new Date(issue.issuedAt).toLocaleString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState message="No issue records found." className="mt-0" />
      )}

      {!loading && <PaginationBar pagination={result.pagination} page={page} setPage={setPage} />}
    </section>
  );
}

export function AdminRequestsOverviewPage() {
  const [requests, setRequests] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get("/requests", { params: { page: 1, limit: 50 } }),
      apiClient.get("/issues", { params: { page: 1, limit: 50 } })
    ])
      .then(([requestResponse, issueResponse]) => {
        if (!active) return;
        setRequests(requestResponse.data.data.items);
        setIssues(issueResponse.data.data.items);
      })
      .catch((requestError) => {
        if (active) setError(messageFrom(requestError, "Unable to load request and issue overview."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  if (loading) return <LoadingState message="Loading request and issue overview…" />;
  return (
    <section className="space-y-6">
      <PageHeader title="Requests and issues overview" subtitle="Read-only oversight of department requests and recorded blood issues." />
      <ErrorBanner message={error} className="mt-0" />

      <RevealSection className="space-y-3">
        <h3 className="text-lg font-semibold text-slate-900">Recent requests</h3>
        {requests.length ? (
          <div className="ui-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Department</th>
                    <th>Blood</th>
                    <th>Requested</th>
                    <th>Issued</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((item) => (
                    <tr key={item._id}>
                      <td className="font-mono text-xs font-semibold text-slate-900">{item.requestRef}</td>
                      <td className="font-medium text-slate-800">{item.department?.name}</td>
                      <td>
                        <span className="inline-flex items-center gap-2">
                          <BloodGroupBadge bloodGroup={item.requestedBloodGroup} />
                          <span>{display(item.component)}</span>
                        </span>
                      </td>
                      <td className="tabular-nums">{item.requestedQuantity}</td>
                      <td className="tabular-nums">{item.issuedQuantity || 0}</td>
                      <td>
                        <StatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState message="No requests recorded." className="mt-0" />
        )}
      </RevealSection>

      <RevealSection delay={80} className="space-y-3">
        <h3 className="text-lg font-semibold text-slate-900">Recent issues</h3>
        {issues.length ? (
          <div className="ui-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Issue</th>
                    <th>Request</th>
                    <th>Department</th>
                    <th>Units</th>
                    <th>Qualified authorizer</th>
                    <th>Issued</th>
                  </tr>
                </thead>
                <tbody>
                  {issues.map((issue) => (
                    <tr key={issue._id}>
                      <td className="font-mono text-xs font-semibold text-slate-900">{issue.issueRef}</td>
                      <td className="font-mono text-xs font-medium text-slate-800">{issue.request?.requestRef}</td>
                      <td className="font-medium text-slate-800">{issue.request?.department?.name}</td>
                      <td className="font-mono text-xs text-slate-700">{issue.units.map((unit) => unit.unitId).join(", ")}</td>
                      <td className="text-slate-700">{issue.authorizedBy.name}</td>
                      <td className="text-xs text-slate-500">{issue.issuedAt ? new Date(issue.issuedAt).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState message="No issue records recorded." className="mt-0" />
        )}
      </RevealSection>
    </section>
  );
}
