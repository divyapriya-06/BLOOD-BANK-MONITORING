import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import { AlertTriangleIcon } from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { BloodGroupBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

export function InventoryAlertsPage() {
  const [summary, setSummary] = useState(null);
  const [expiredUnits, setExpiredUnits] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiClient.get("/inventory/summary"),
      apiClient.get("/inventory", { params: { status: "EXPIRED", page: 1, limit: 50 } })
    ])
      .then(([response, expiredResponse]) => {
        setSummary(response.data.data);
        setExpiredUnits(expiredResponse.data.data.items);
      })
      .catch((requestError) => setError(requestError.response?.data?.error?.message || "Unable to load inventory alerts."));
  }, []);

  if (error) return <ErrorBanner message={error} className="mt-0" />;
  if (!summary) return <LoadingState message="Loading inventory alerts…" />;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Inventory alerts"
        subtitle={`Configured demonstration thresholds: below ${summary.thresholds.lowStockUnits} units; expiry warning within ${summary.thresholds.expiryWarningDays} days.`}
        backTo="/inventory"
        backLabel="Back to inventory dashboard"
      />

      <RevealSection>
        <section className="ui-card border-l-4 border-l-amber-500 p-6">
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="h-4 w-4 text-amber-600" />
            <h3 className="text-base font-semibold text-slate-900">Low stock</h3>
          </div>
          {summary.lowStock.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {summary.lowStock.map((item) => (
                <li key={`${item.bloodGroup}-${item.component}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="flex items-center gap-2">
                    <BloodGroupBadge bloodGroup={item.bloodGroup} />
                    <span className="font-medium text-slate-800">{item.component.replaceAll("_", " ")}</span>
                  </div>
                  <span className="text-xs font-semibold text-amber-800">
                    {item.bloodGroup} · {item.component.replaceAll("_", " ")}: {item.count} units (threshold {item.threshold})
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No low-stock alerts.</p>
          )}
        </section>
      </RevealSection>

      <RevealSection delay={60}>
        <section className="ui-card border-l-4 border-l-orange-500 p-6">
          <h3 className="text-base font-semibold text-slate-900">Expiring soon</h3>
          {summary.expiringUnits.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {summary.expiringUnits.map((unit) => (
                <li key={unit._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Link className="font-mono text-xs font-semibold text-rose-700 hover:underline" to={`/inventory/units/${unit._id}`}>
                      {unit.unitId}
                    </Link>
                    <BloodGroupBadge bloodGroup={unit.bloodGroup} />
                    <span className="text-slate-700">{unit.component.replaceAll("_", " ")}</span>
                  </div>
                  <span className="text-xs font-medium text-orange-800">expires {new Date(unit.expiryDate).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No units in the warning window.</p>
          )}
        </section>
      </RevealSection>

      <RevealSection delay={120}>
        <section className="ui-card border-l-4 border-l-rose-600 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">Expired inventory</h3>
            <Link to="/inventory/units?expiry=EXPIRED" className="text-xs font-semibold text-rose-700 hover:text-rose-900 hover:underline">
              View expired inventory list
            </Link>
          </div>
          {expiredUnits.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {expiredUnits.map((unit) => (
                <li key={unit._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Link className="font-mono text-xs font-semibold text-rose-700 hover:underline" to={`/inventory/units/${unit._id}`}>
                      {unit.unitId}
                    </Link>
                    <BloodGroupBadge bloodGroup={unit.bloodGroup} />
                    <span className="text-slate-700">{unit.component.replaceAll("_", " ")}</span>
                  </div>
                  <span className="text-xs font-medium text-rose-800">expired {new Date(unit.expiryDate).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No expired units.</p>
          )}
        </section>
      </RevealSection>
    </section>
  );
}
