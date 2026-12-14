import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../app/AuthContext";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar } from "../../components/ui/PaginationBar";
import { StatCard } from "../../components/ui/StatCard";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

const staffReports = [
  ["inventory", "Inventory and expiry"],
  ["donations", "Donation history"],
  ["screenings", "Screening history"],
  ["requests", "Department requests"],
  ["allocations", "Allocation history"],
  ["issues", "Blood issue history"]
];
const requestStatuses = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"];
const inventoryStatuses = ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"];
const components = ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"];
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const labels = (value) => String(value ?? "—").replaceAll("_", " ");

function reportColumns(report) {
  if (report === "inventory") {
    return [
      ["unitId", "Unit"],
      ["bloodGroup", "Blood group"],
      ["component", "Component"],
      ["status", "Status"],
      ["collectionDate", "Collected"],
      ["expiryDate", "Expires"],
      ["donationId", "Donation"]
    ];
  }
  if (report === "donations") {
    return [
      ["donationId", "Donation"],
      ["donationDate", "Date"],
      ["donor.donorId", "Donor ID"],
      ["donor.bloodGroup", "Blood group"],
      ["screening.screeningId", "Screening"]
    ];
  }
  if (report === "screenings") {
    return [
      ["screeningId", "Screening"],
      ["createdAt", "Date"],
      ["donor.donorId", "Donor ID"],
      ["donor.bloodGroup", "Blood group"],
      ["status", "Status"],
      ["reviewedAt", "Reviewed"]
    ];
  }
  if (report === "requests") {
    return [
      ["requestRef", "Request"],
      ["department.name", "Department"],
      ["requestedBloodGroup", "Blood"],
      ["component", "Component"],
      ["requestedQuantity", "Qty"],
      ["issuedQuantity", "Issued"],
      ["status", "Status"],
      ["createdAt", "Created"]
    ];
  }
  if (report === "allocations") {
    return [
      ["allocationRef", "Allocation"],
      ["request.requestRef", "Request"],
      ["request.department.name", "Department"],
      ["quantity", "Units"],
      ["status", "Status"],
      ["cancelledAt", "Cancelled"]
    ];
  }
  return [
    ["issueRef", "Issue"],
    ["request.requestRef", "Request"],
    ["request.department.name", "Department"],
    ["quantity", "Units"],
    ["clinicalAuthorizationReference", "Clinical authorization"],
    ["compatibilityDecisionReference", "Compatibility decision"],
    ["issueReference", "Issue reference"],
    ["issuedAt", "Issued"]
  ];
}

function getValue(item, path) {
  const value = path.split(".").reduce((current, key) => current?.[key], item);
  if (value === undefined || value === null || value === "") return "—";
  if (path.toLowerCase().includes("date") || path.endsWith("At")) return new Date(value).toLocaleString();
  return labels(value);
}

function renderCell(item, key) {
  const raw = key.split(".").reduce((current, part) => current?.[part], item);
  if (key === "status" && raw) return <StatusBadge status={raw} />;
  if ((key === "bloodGroup" || key === "donor.bloodGroup" || key === "requestedBloodGroup") && raw) {
    return <BloodGroupBadge bloodGroup={raw} />;
  }
  if (["unitId", "donationId", "screeningId", "requestRef", "allocationRef", "issueRef", "donor.donorId", "request.requestRef", "screening.screeningId"].includes(key) && raw) {
    return <span className="font-mono text-xs font-semibold text-slate-900">{raw}</span>;
  }
  return getValue(item, key);
}

export function ReportsPage() {
  const { user } = useAuth();
  const reports = user?.role === "DEPARTMENT_STAFF" ? [["requests", "My department requests"]] : staffReports;
  const [report, setReport] = useState(reports[0][0]);
  const [filters, setFilters] = useState({
    search: "",
    startDate: "",
    endDate: "",
    collectionStartDate: "",
    collectionEndDate: "",
    expiryStartDate: "",
    expiryEndDate: "",
    status: "",
    bloodGroup: "",
    component: "",
    expiry: "",
    department: ""
  });
  const [applied, setApplied] = useState({});
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const params = useMemo(
    () => ({
      ...Object.fromEntries(Object.entries(applied).filter(([, value]) => value)),
      page,
      limit: 20
    }),
    [applied, page]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get(`/analytics/reports/${report}`, { params });
      setResult(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load report data.");
    } finally {
      setLoading(false);
    }
  }, [params, report]);
  useEffect(() => { load(); }, [load]);

  function applyFilters(event) {
    event.preventDefault();
    const start = report === "inventory" ? filters.collectionStartDate : filters.startDate;
    const end = report === "inventory" ? filters.collectionEndDate : filters.endDate;
    if (start && end && start > end) {
      setError("Start date must be on or before end date.");
      return;
    }
    if (filters.expiryStartDate && filters.expiryEndDate && filters.expiryStartDate > filters.expiryEndDate) {
      setError("Expiry start date must be on or before its end date.");
      return;
    }
    setPage(1);
    setApplied(filters);
  }

  function update(key) {
    return (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  }

  const columns = reportColumns(report);
  const isInventory = report === "inventory";
  const statusOptions = isInventory
    ? inventoryStatuses
    : report === "screenings"
      ? ["PENDING", "IN_PROGRESS", "APPROVED", "REJECTED"]
      : report === "requests"
        ? requestStatuses
        : report === "allocations"
          ? ["ACTIVE", "CANCELLED", "PARTIALLY_ISSUED", "ISSUED"]
          : report === "issues"
            ? ["ISSUED", "FAILED"]
            : [];

  return (
    <section>
      <PageHeader
        title="Operational reports"
        subtitle="Search and filter live report data. Donor reports contain identifiers only."
      />

      <div className="ui-card mt-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="ui-label">
          Report
          <select
            aria-label="Select report"
            className="ui-input"
            value={report}
            onChange={(event) => {
              setReport(event.target.value);
              setPage(1);
              setApplied({});
            }}
          >
            {reports.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <form onSubmit={applyFilters} className="ui-card mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="ui-label">
          Search
          <input aria-label="Report search" className="ui-input" placeholder="Reference or ID…" maxLength="100" value={filters.search} onChange={update("search")} />
        </label>
        {isInventory ? (
          <>
            <label className="ui-label">
              Collection from
              <input aria-label="Collection from" type="date" className="ui-input" value={filters.collectionStartDate} onChange={update("collectionStartDate")} />
            </label>
            <label className="ui-label">
              Collection to
              <input aria-label="Collection to" type="date" className="ui-input" value={filters.collectionEndDate} onChange={update("collectionEndDate")} />
            </label>
            <label className="ui-label">
              Expiry from
              <input aria-label="Expiry from" type="date" className="ui-input" value={filters.expiryStartDate} onChange={update("expiryStartDate")} />
            </label>
            <label className="ui-label">
              Expiry to
              <input aria-label="Expiry to" type="date" className="ui-input" value={filters.expiryEndDate} onChange={update("expiryEndDate")} />
            </label>
            <label className="ui-label">
              Blood group
              <select aria-label="Report blood group" className="ui-input" value={filters.bloodGroup} onChange={update("bloodGroup")}>
                <option value="">All groups</option>
                {bloodGroups.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label className="ui-label">
              Component
              <select aria-label="Report component" className="ui-input" value={filters.component} onChange={update("component")}>
                <option value="">All components</option>
                {components.map((value) => (
                  <option key={value} value={value}>
                    {labels(value)}
                  </option>
                ))}
              </select>
            </label>
            <label className="ui-label">
              Expiry period
              <select aria-label="Report expiry period" className="ui-input" value={filters.expiry} onChange={update("expiry")}>
                <option value="">Any expiry</option>
                <option value="EXPIRED">Expired</option>
                <option value="EXPIRING_SOON">Expiring soon</option>
                <option value="NOT_EXPIRED">Not expired</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label className="ui-label">
              From
              <input aria-label="Report start date" type="date" className="ui-input" value={filters.startDate} onChange={update("startDate")} />
            </label>
            <label className="ui-label">
              To
              <input aria-label="Report end date" type="date" className="ui-input" value={filters.endDate} onChange={update("endDate")} />
            </label>
          </>
        )}
        {statusOptions.length > 0 && (
          <label className="ui-label">
            Status
            <select aria-label="Report status" className="ui-input" value={filters.status} onChange={update("status")}>
              <option value="">All statuses</option>
              {statusOptions.map((value) => (
                <option key={value} value={value}>
                  {labels(value)}
                </option>
              ))}
            </select>
          </label>
        )}
        {user?.role !== "DEPARTMENT_STAFF" && ["requests", "allocations", "issues"].includes(report) && (
          <label className="ui-label">
            Department ID
            <input aria-label="Department ID filter" className="ui-input" placeholder="Optional department ID" value={filters.department} onChange={update("department")} />
          </label>
        )}
        <div className="flex items-end">
          <button className="ui-btn-secondary w-full sm:w-auto">Apply filters</button>
        </div>
      </form>

      {isInventory && !loading && result.totals && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(result.totals).map(([key, count], index) => (
            <RevealSection key={key} delay={index * 40}>
              <StatCard label={labels(key)} value={count} tone={key === "available" ? "emerald" : key === "expired" ? "rose" : "slate"} />
            </RevealSection>
          ))}
        </div>
      )}

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState message="Loading report…" />
      ) : result.items?.length ? (
        <RevealSection className="ui-card mt-5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr>
                  {columns.map(([key, title]) => (
                    <th key={key}>{title}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.items.map((item) => (
                  <tr key={item._id}>
                    {columns.map(([key]) => (
                      <td key={key}>{renderCell(item, key)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealSection>
      ) : (
        <EmptyState message="No records match these filters." />
      )}

      {!loading && <PaginationBar pagination={result.pagination} page={page} setPage={setPage} showTotal />}
    </section>
  );
}
