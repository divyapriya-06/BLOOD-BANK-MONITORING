import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  DropletIcon,
  FlaskIcon,
  HistoryIcon,
  PackageCheckIcon,
  PlusIcon
} from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { BloodGroupBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";
import { useAuth } from "../../app/AuthContext";

const cards = [
  ["Total units", "total", "slate", FlaskIcon],
  ["Available", "available", "emerald", DropletIcon],
  ["Reserved", "reserved", "indigo", PackageCheckIcon],
  ["Issued", "issued", "blue", CheckCircleIcon],
  ["Expired", "expired", "rose", AlertTriangleIcon],
  ["Discarded", "discarded", "slate", HistoryIcon]
];

const BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];

export function InventoryDashboardPage() {
  const user = useAuth()?.user;
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/inventory/summary")
      .then((response) => setSummary(response.data.data))
      .catch((requestError) => setError(requestError.response?.data?.error?.message || "Unable to load inventory summary."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading inventory summary…" />;
  if (error) return <ErrorBanner message={error} className="mt-0" />;

  const groupMap = Object.fromEntries((summary.byBloodGroup || []).map((item) => [item._id, item.count]));
  const maxGroupCount = Math.max(1, ...(summary.byBloodGroup || []).map((item) => item.count), summary.thresholds.lowStockUnits || 1);
  const maxComponentCount = Math.max(1, ...(summary.byComponent || []).map((item) => item.count));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Inventory dashboard"
        subtitle="Live counts from registered blood units"
        actions={
          user?.role === "BLOOD_BANK_STAFF" && (
            <>
              <Link className="ui-btn-outline" to="/inventory/units">
                View units
              </Link>
              <Link className="ui-btn-primary" to="/inventory/new">
                <PlusIcon className="h-4 w-4" />
                <span>Register unit</span>
              </Link>
            </>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, key, tone, icon], index) => (
          <RevealSection key={key} delay={index * 45}>
            <StatCard label={label} value={summary.totals[key]} tone={tone} icon={icon} />
          </RevealSection>
        ))}
      </div>

      <p className="rounded-xl border border-slate-200/80 bg-white/80 px-4 py-2.5 text-xs text-slate-600 shadow-card">
        Demonstration alert thresholds: low stock below {summary.thresholds.lowStockUnits} units per blood-group/component; expiring within{" "}
        {summary.thresholds.expiryWarningDays} days.
      </p>

      {/* 8-Blood-Group Telemetry Matrix */}
      <RevealSection delay={100}>
        <section className="ui-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Available stock by blood group</h3>
              <p className="text-xs text-slate-500">Unexpired available unit distribution across all 8 ABO/Rh groups</p>
            </div>
          </div>
          {summary.byBloodGroup.length ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {BLOOD_GROUPS.map((group) => {
                const count = groupMap[group] ?? 0;
                const pct = Math.round((count / maxGroupCount) * 100);
                const low = count < summary.thresholds.lowStockUnits;
                return (
                  <div
                    key={group}
                    className={`rounded-xl border p-3 text-center transition hover:-translate-y-0.5 ${
                      low ? "border-rose-200/70 bg-rose-50/35" : "border-slate-200/80 bg-slate-50/60"
                    }`}
                  >
                    <BloodGroupBadge bloodGroup={group} />
                    <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{count}</div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${low ? "bg-rose-600" : "bg-emerald-600"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No unexpired available stock.</p>
          )}
        </section>
      </RevealSection>

      <RevealSection delay={140} className="grid gap-6 lg:grid-cols-2">
        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Available stock by component</h3>
          {summary.byComponent.length ? (
            <ul className="mt-4 space-y-3.5">
              {summary.byComponent.map((item) => {
                const pct = Math.round((item.count / maxComponentCount) * 100);
                return (
                  <li key={item._id} className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-slate-700">{item._id.replaceAll("_", " ")}</span>
                      <strong className="tabular-nums text-slate-900">{item.count}</strong>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No unexpired available stock.</p>
          )}
        </section>

        <section className="ui-card p-6">
          <h3 className="text-base font-semibold text-slate-900">Low-stock alerts</h3>
          {summary.lowStock.length ? (
            <ul className="mt-4 space-y-2.5">
              {summary.lowStock.map((item) => (
                <li
                  key={`${item.bloodGroup}-${item.component}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200/70 bg-rose-50/45 px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <BloodGroupBadge bloodGroup={item.bloodGroup} />
                    <span className="font-medium text-slate-800">{item.component.replaceAll("_", " ")}</span>
                  </div>
                  <span className="text-xs font-semibold text-rose-800">
                    {item.bloodGroup} · {item.component.replaceAll("_", " ")}: {item.count} (threshold {item.threshold})
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="No low-stock alerts." className="mt-3" />
          )}
        </section>
      </RevealSection>

      <RevealSection delay={180}>
        <section className="ui-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">Expiring soon</h3>
            {user?.role === "BLOOD_BANK_STAFF" && (
              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <Link to="/inventory/alerts" className="text-rose-700 hover:text-rose-900 hover:underline">
                  View all inventory alerts
                </Link>
                <Link to="/inventory/history" className="text-rose-700 hover:text-rose-900 hover:underline">
                  View inventory history
                </Link>
              </div>
            )}
          </div>
          {summary.expiringUnits.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {summary.expiringUnits.map((unit) => (
                <li key={unit._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Link className="font-mono text-xs font-semibold text-rose-700 hover:underline" to={`/inventory/units/${unit._id}`}>
                      {unit.unitId}
                    </Link>
                    <BloodGroupBadge bloodGroup={unit.bloodGroup} />
                  </div>
                  <span className="text-xs text-slate-500">Expires {new Date(unit.expiryDate).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No units are within the expiry warning window.</p>
          )}
        </section>
      </RevealSection>
    </section>
  );
}
