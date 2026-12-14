import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import { PlusIcon, SearchIcon } from "../../components/ui/Icons";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar } from "../../components/ui/PaginationBar";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const components = ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"];
const statuses = ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"];

export function InventoryUnitsPage() {
  const [searchParams] = useSearchParams();
  const initialExpiry = searchParams.get("expiry") || "";
  const [result, setResult] = useState({ items: [], pagination: { total: 0, pages: 0 } });
  const [filters, setFilters] = useState({
    search: "",
    bloodGroup: "",
    component: "",
    status: initialExpiry === "EXPIRED" ? "EXPIRED" : "",
    expiry: initialExpiry
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(nextPage = page, nextFilters = filters) {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/inventory", { params: { ...nextFilters, page: nextPage, limit: 20 } });
      setResult(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load blood units.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [page]);

  function changeFilter(key, value) {
    const updated = { ...filters, [key]: value };
    setFilters(updated);
    setPage(1);
    load(1, updated);
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Blood units"
        subtitle={`${result.pagination.total || 0} matching inventory unit(s)`}
        backTo="/inventory"
        backLabel="Back to inventory dashboard"
        actions={
          <Link to="/inventory/new" className="ui-btn-primary">
            <PlusIcon className="h-4 w-4" />
            <span>Register blood unit</span>
          </Link>
        }
      />

      <div className="ui-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="ui-label">
          Search unit ID
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Search unit ID"
              placeholder="UNIT-..."
              className="ui-input pl-9 font-mono"
              value={filters.search}
              onChange={(event) => changeFilter("search", event.target.value)}
            />
          </div>
        </label>
        <label className="ui-label">
          Blood group
          <select aria-label="Filter blood group" className="ui-input" value={filters.bloodGroup} onChange={(event) => changeFilter("bloodGroup", event.target.value)}>
            <option value="">All groups</option>
            {bloodGroups.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="ui-label">
          Component
          <select aria-label="Filter component" className="ui-input" value={filters.component} onChange={(event) => changeFilter("component", event.target.value)}>
            <option value="">All components</option>
            {components.map((item) => (
              <option key={item} value={item}>
                {item.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
        <label className="ui-label">
          Status
          <select aria-label="Filter status" className="ui-input" value={filters.status} onChange={(event) => changeFilter("status", event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="ui-label">
          Expiry
          <select aria-label="Filter expiry" className="ui-input" value={filters.expiry} onChange={(event) => changeFilter("expiry", event.target.value)}>
            <option value="">Any expiry</option>
            <option value="EXPIRING_SOON">Expiring soon</option>
            <option value="EXPIRED">Expired</option>
            <option value="NOT_EXPIRED">Not expired</option>
          </select>
        </label>
      </div>

      <ErrorBanner message={error} className="mt-0" />

      {loading ? (
        <LoadingState message="Loading inventory…" className="mt-0" />
      ) : result.items.length === 0 ? (
        <EmptyState message="No units match these filters." className="mt-0" />
      ) : (
        <div className="ui-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Unit ID</th>
                  <th>Blood group</th>
                  <th>Component</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th className="text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((unit) => (
                  <tr key={unit._id}>
                    <td className="font-mono text-xs font-semibold text-slate-900">{unit.unitId}</td>
                    <td>
                      <BloodGroupBadge bloodGroup={unit.bloodGroup} />
                    </td>
                    <td className="font-medium text-slate-800">{unit.component.replaceAll("_", " ")}</td>
                    <td className="text-slate-600">{new Date(unit.expiryDate).toLocaleDateString()}</td>
                    <td>
                      <StatusBadge status={unit.status} />
                    </td>
                    <td className="text-right">
                      <Link className="font-medium text-rose-700 hover:text-rose-900 hover:underline" to={`/inventory/units/${unit._id}`}>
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

      {!loading && <PaginationBar pagination={result.pagination} page={page} setPage={setPage} />}
    </section>
  );
}
