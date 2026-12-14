import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import {
  AlertTriangleIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ClipboardIcon,
  DropletIcon,
  FlaskIcon,
  HistoryIcon,
  PackageCheckIcon,
  PulseIcon,
  ShieldCheckIcon,
  UsersIcon
} from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

function DateRange({ value, onChange, onSubmit }) {
  return (
    <form onSubmit={onSubmit} className="ui-card flex flex-wrap items-end gap-3 p-4">
      <label className="ui-label min-w-[165px]">
        From
        <input
          aria-label="Dashboard start date"
          type="date"
          className="ui-input"
          value={value.startDate}
          onChange={(event) => onChange({ ...value, startDate: event.target.value })}
        />
      </label>
      <label className="ui-label min-w-[165px]">
        To
        <input
          aria-label="Dashboard end date"
          type="date"
          className="ui-input"
          value={value.endDate}
          onChange={(event) => onChange({ ...value, endDate: event.target.value })}
        />
      </label>
      <button className="ui-btn-secondary">Apply date range</button>
    </form>
  );
}

function MetricCards({ items }) {
  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value, tone, icon], index) => (
        <RevealSection key={label} delay={index * 45}>
          <StatCard label={label} value={value} tone={tone} icon={icon} />
        </RevealSection>
      ))}
    </div>
  );
}

function AdminDashboard({ data }) {
  const { totals, requestsByDepartment, recentActivity } = data;
  return (
    <>
      <MetricCards
        items={[
          ["Total donors", totals.donors, "rose", UsersIcon],
          ["Total inventory units", totals.inventoryUnits, "slate", FlaskIcon],
          ["Available units", totals.available, "emerald", DropletIcon],
          ["Reserved units", totals.reserved, "indigo", PackageCheckIcon],
          ["Issued units", totals.issued, "blue", CheckCircleIcon],
          ["Pending requests", totals.requests.pending, "amber", ClipboardIcon],
          ["Approved requests", totals.requests.approved, "emerald", ShieldCheckIcon],
          ["Rejected requests", totals.requests.rejected, "rose", AlertTriangleIcon],
          ["Fulfilled requests", totals.requests.fulfilled, "blue", PulseIcon]
        ]}
      />
      <RevealSection delay={120} className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="ui-card p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Requests by department</h3>
              <p className="text-xs text-slate-500">Department demand and fulfillment ratio</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              {requestsByDepartment.length} active
            </span>
          </div>
          {requestsByDepartment.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Requests</th>
                    <th>Pending</th>
                    <th>Fulfilled</th>
                    <th className="w-28">Fulfillment</th>
                  </tr>
                </thead>
                <tbody>
                  {requestsByDepartment.map((item) => {
                    const pct = item.requests ? Math.round((item.fulfilled / item.requests) * 100) : 0;
                    return (
                      <tr key={item._id}>
                        <td className="font-medium text-slate-900">{item.name}</td>
                        <td className="tabular-nums">{item.requests}</td>
                        <td className="tabular-nums">{item.pending}</td>
                        <td className="tabular-nums">{item.fulfilled}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-emerald-600 transition-all duration-500" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="w-8 text-right text-xs tabular-nums text-slate-500">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">No department requests in this period.</p>
          )}
        </section>
        <Activity items={recentActivity} title="Recent system activity" />
      </RevealSection>
      <RevealSection delay={180} className="mt-6">
        <Link className="ui-btn-outline" to="/reports">
          <ChartBarIcon className="h-4 w-4 text-blue-700" />
          <span>Open reports</span>
        </Link>
      </RevealSection>
    </>
  );
}

function StaffDashboard({ data }) {
  const screeningEntries = Object.entries(data.screenings || {});
  const totalScreenings = screeningEntries.reduce((sum, [, count]) => sum + Number(count || 0), 0);

  return (
    <>
      <MetricCards
        items={[
          ["Donor registrations", data.donorRegistrations, "rose", UsersIcon],
          ["Pending screenings", data.pendingScreeningReviews, "amber", ShieldCheckIcon],
          ["Screenings approved", data.screenings.approved, "emerald", CheckCircleIcon],
          ["Available inventory", data.availableInventory, "blue", FlaskIcon],
          ["Expiring units", data.expiringUnits, "rose", AlertTriangleIcon],
          ["Pending department requests", data.pendingDepartmentRequests, "indigo", ClipboardIcon]
        ]}
      />
      <RevealSection delay={120} className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="ui-card p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Low-stock alerts</h3>
              <p className="text-xs text-slate-500">Stock pairs below safety threshold</p>
            </div>
            <Link to="/inventory/alerts" className="text-xs font-semibold text-rose-700 hover:text-rose-900 hover:underline">
              View alerts
            </Link>
          </div>
          {data.lowStock.length ? (
            <ul className="mt-4 space-y-2.5">
              {data.lowStock.map((item) => {
                const ratio = item.threshold ? Math.min(100, Math.round((item.count / item.threshold) * 100)) : 0;
                return (
                  <li key={`${item.bloodGroup}-${item.component}`} className="rounded-xl border border-rose-200/70 bg-rose-50/45 p-3.5 transition hover:bg-rose-50/80">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2">
                        <BloodGroupBadge bloodGroup={item.bloodGroup} />
                        <span className="font-medium text-slate-800">{item.component.replaceAll("_", " ")}</span>
                      </div>
                      <span className="text-xs font-semibold text-rose-800">
                        {item.bloodGroup} · {item.component.replaceAll("_", " ")}: {item.count} (threshold {item.threshold})
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-rose-100">
                      <div className="h-full rounded-full bg-rose-600 transition-all duration-500" style={{ width: `${ratio}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState message="No low-stock alerts." className="mt-4" />
          )}
        </section>

        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Screening status</h3>
          <p className="text-xs text-slate-500">Distribution of screening workflow stages</p>
          <ul className="mt-4 space-y-3.5">
            {screeningEntries.map(([status, count]) => {
              const pct = totalScreenings ? Math.round((Number(count || 0) / totalScreenings) * 100) : 0;
              return (
                <li key={status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <StatusBadge status={status} label={status.replaceAll("_", " ")} />
                    <strong className="tabular-nums text-slate-900">{count}</strong>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-rose-600 to-rose-700 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Low-stock threshold {data.thresholds.lowStockUnits}; expiry warning {data.thresholds.expiryWarningDays} days.
          </p>
        </section>
      </RevealSection>

      <RevealSection delay={180} className="mt-6 flex flex-wrap gap-3">
        <Link className="ui-btn-outline" to="/reports">
          <ChartBarIcon className="h-4 w-4 text-blue-700" />
          <span>Open operational reports</span>
        </Link>
        <Link className="ui-btn-outline" to="/staff/requests">
          <ClipboardIcon className="h-4 w-4 text-rose-700" />
          <span>Review blood requests</span>
        </Link>
      </RevealSection>
    </>
  );
}

function DepartmentDashboard({ data }) {
  const { totals, recentActivity } = data;
  return (
    <>
      <MetricCards
        items={[
          ["My department requests", totals.requests, "blue", ClipboardIcon],
          ["Pending", totals.pending, "amber", HistoryIcon],
          ["Approved", totals.approved, "emerald", ShieldCheckIcon],
          ["Rejected", totals.rejected, "rose", AlertTriangleIcon],
          ["Partially fulfilled", totals.partiallyFulfilled, "indigo", PackageCheckIcon],
          ["Fulfilled", totals.fulfilled, "emerald", CheckCircleIcon]
        ]}
      />
      <RevealSection delay={120} className="mt-6">
        <Activity items={recentActivity} title="Recent request activity" />
      </RevealSection>
      <RevealSection delay={180} className="mt-6 flex flex-wrap gap-3">
        <Link className="ui-btn-secondary" to="/department/requests">
          Create or track a request
        </Link>
        <Link className="ui-btn-outline" to="/reports">
          View my request report
        </Link>
      </RevealSection>
    </>
  );
}

function Activity({ items = [], title }) {
  return (
    <section className="ui-card p-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">Latest audited operational events</p>
        </div>
        <HistoryIcon className="h-4 w-4 text-slate-400" />
      </div>
      {items.length ? (
        <ol className="mt-4 space-y-3.5 border-l-2 border-slate-200 pl-4">
          {items.map((item) => (
            <li key={item._id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-600 shadow-sm" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">
                {item.action?.replaceAll("_", " ") || `${item.requestRef} · ${item.status?.replaceAll("_", " ")}`}
              </p>
              <p className="text-xs text-slate-500">
                {new Date(item.createdAt || item.updatedAt || item.at).toLocaleString()} {item.targetType ? `· ${item.targetType}` : ""}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No activity for the selected period.</p>
      )}
    </section>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [appliedRange, setAppliedRange] = useState({});
  const [loadedData, setLoadedData] = useState(null);
  const data = loadedData?.role === user?.role ? loadedData.value : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const endpoint = {
      ADMIN: "/analytics/admin/dashboard",
      BLOOD_BANK_STAFF: "/analytics/staff/dashboard",
      DEPARTMENT_STAFF: "/analytics/department/dashboard"
    }[user?.role];
    if (!endpoint) {
      setLoading(false);
      setError("Dashboard access is unavailable for this account.");
      return () => { active = false; };
    }
    setLoading(true);
    setError("");
    const params = Object.fromEntries(Object.entries(appliedRange).filter(([, value]) => value));
    apiClient
      .get(endpoint, { params })
      .then((response) => {
        if (active) setLoadedData({ role: user?.role, value: response.data.data });
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.error?.message || "Unable to load dashboard data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user?.role, appliedRange]);

  function applyRange(event) {
    event.preventDefault();
    if (range.startDate && range.endDate && range.startDate > range.endDate) {
      setError("Start date must be on or before end date.");
      return;
    }
    setAppliedRange(range);
  }

  const title =
    user?.role === "ADMIN"
      ? "Administrator dashboard"
      : user?.role === "DEPARTMENT_STAFF"
        ? "Department dashboard"
        : "Blood bank staff dashboard";

  return (
    <section>
      <PageHeader title={title} subtitle="Live operational measures from the blood bank records." />
      <div className="mt-5">
        <DateRange value={range} onChange={setRange} onSubmit={applyRange} />
      </div>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState message="Loading dashboard data…" />
      ) : (
        data &&
        (user?.role === "ADMIN" ? (
          <AdminDashboard data={data} />
        ) : user?.role === "DEPARTMENT_STAFF" ? (
          <DepartmentDashboard data={data} />
        ) : (
          <StaffDashboard data={data} />
        ))
      )}
    </section>
  );
}
