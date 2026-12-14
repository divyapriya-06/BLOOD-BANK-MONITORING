import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState, SuccessBanner } from "../../components/ui/FeedbackBanner";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar } from "../../components/ui/PaginationBar";
import { BloodGroupBadge, StatusBadge, UrgencyBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const components = ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"];
const initialForm = {
  requestedBloodGroup: "",
  component: "",
  requestedQuantity: "1",
  urgency: "ROUTINE",
  clinicalReference: ""
};

function display(value) {
  return value.replaceAll("_", " ");
}

export function DepartmentRequestsPage() {
  const [requests, setRequests] = useState({ items: [], pagination: { page: 1, pages: 0, total: 0 } });
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(nextPage = page, nextStatus = status) {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/requests/mine", {
        params: { status: nextStatus || undefined, page: nextPage, limit: 20 }
      });
      setRequests(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load your blood requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [page, status]);

  async function createRequest(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const quantity = Number(form.requestedQuantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      setError("Quantity must be a whole number between 1 and 100.");
      return;
    }
    setSaving(true);
    try {
      const response = await apiClient.post("/requests", { ...form, requestedQuantity: quantity });
      setForm(initialForm);
      setPage(1);
      setStatus("");
      setMessage(`Request ${response.data.data.requestRef} submitted.`);
      await load(1, "");
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to submit the blood request.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Department blood requests"
        subtitle="Submit and track requests for your assigned department."
      />

      <ErrorBanner message={error} className="mt-0" />
      <SuccessBanner message={message} className="mt-0" />

      <RevealSection>
        <form onSubmit={createRequest} className="ui-card grid gap-4 p-6 md:grid-cols-2">
          <div className="md:col-span-2">
            <h3 className="text-base font-semibold text-slate-900">Create a blood request</h3>
            <p className="mt-0.5 text-xs text-slate-500">Requests are routed directly to blood bank staff for review and unit allocation.</p>
          </div>
          <label className="ui-label">
            Blood group
            <select
              required
              aria-label="Blood group"
              className="ui-input"
              value={form.requestedBloodGroup}
              onChange={(event) => setForm({ ...form, requestedBloodGroup: event.target.value })}
            >
              <option value="">Select blood group</option>
              {bloodGroups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </label>
          <label className="ui-label">
            Component
            <select
              required
              aria-label="Component"
              className="ui-input"
              value={form.component}
              onChange={(event) => setForm({ ...form, component: event.target.value })}
            >
              <option value="">Select component</option>
              {components.map((item) => (
                <option key={item} value={item}>
                  {display(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="ui-label">
            Quantity
            <input
              required
              aria-label="Quantity"
              className="ui-input"
              type="number"
              min="1"
              max="100"
              step="1"
              value={form.requestedQuantity}
              onChange={(event) => setForm({ ...form, requestedQuantity: event.target.value })}
            />
          </label>
          <label className="ui-label">
            Urgency
            <select
              required
              aria-label="Urgency"
              className="ui-input"
              value={form.urgency}
              onChange={(event) => setForm({ ...form, urgency: event.target.value })}
            >
              <option value="ROUTINE">Routine</option>
              <option value="URGENT">Urgent</option>
              <option value="EMERGENCY">Emergency</option>
            </select>
          </label>
          <label className="ui-label md:col-span-2">
            Clinical reference
            <textarea
              required
              minLength="3"
              maxLength="500"
              rows={2}
              placeholder="Ward, patient case reference, or clinical procedure note…"
              aria-label="Clinical reference"
              className="ui-input"
              value={form.clinicalReference}
              onChange={(event) => setForm({ ...form, clinicalReference: event.target.value })}
            />
          </label>
          <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 md:col-span-2">
            Clinical justification and final release decisions follow hospital policy and remain the responsibility of qualified personnel.
          </p>
          <div className="md:col-span-2">
            <button disabled={saving} className="ui-btn-secondary">
              {saving ? "Submitting…" : "Submit request"}
            </button>
          </div>
        </form>
      </RevealSection>

      <RevealSection delay={80} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">My requests</h3>
            <p className="text-xs text-slate-500">{requests.pagination.total} requests</p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <span>Status</span>
            <select
              aria-label="Filter request status"
              className="ui-input w-auto min-w-[170px]"
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value);
              }}
            >
              <option value="">All statuses</option>
              {["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"].map((item) => (
                <option key={item} value={item}>
                  {display(item)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading ? (
          <LoadingState message="Loading your requests…" className="mt-0" />
        ) : requests.items.length === 0 ? (
          <EmptyState message="No requests match this status." className="mt-0" />
        ) : (
          <div className="ui-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Blood</th>
                    <th>Component</th>
                    <th>Qty</th>
                    <th>Urgency</th>
                    <th>Status</th>
                    <th>Fulfilled</th>
                    <th className="text-right">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.items.map((item) => (
                    <tr key={item._id}>
                      <td className="font-mono text-xs font-semibold text-slate-900">{item.requestRef}</td>
                      <td>
                        <BloodGroupBadge bloodGroup={item.requestedBloodGroup} />
                      </td>
                      <td className="font-medium text-slate-800">{display(item.component)}</td>
                      <td className="tabular-nums">{item.requestedQuantity}</td>
                      <td>
                        <UrgencyBadge urgency={item.urgency} />
                      </td>
                      <td>
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="tabular-nums text-slate-700">
                        {item.issuedQuantity || 0}/{item.requestedQuantity}
                      </td>
                      <td className="text-right">
                        <Link className="font-medium text-blue-700 hover:text-blue-900 hover:underline" to={`/department/requests/${item._id}`}>
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && <PaginationBar pagination={requests.pagination} page={page} setPage={setPage} />}
      </RevealSection>
    </section>
  );
}
