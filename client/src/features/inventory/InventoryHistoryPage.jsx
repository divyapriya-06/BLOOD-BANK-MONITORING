import { useEffect, useState } from "react";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { apiClient } from "../../services/apiClient";

export function InventoryHistoryPage() {
  const [units, setUnits] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/inventory", { params: { page: 1, limit: 100 } })
      .then((response) => setUnits(response.data.data.items))
      .catch((requestError) => setError(requestError.response?.data?.error?.message || "Unable to load inventory units."))
      .finally(() => setLoading(false));
  }, []);

  async function loadHistory(id) {
    setSelectedId(id);
    setHistory(null);
    setError("");
    if (!id) return;
    try {
      const response = await apiClient.get(`/inventory/${id}/history`);
      setHistory(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load unit history.");
    }
  }

  if (loading) return <LoadingState message="Loading inventory history…" />;

  return (
    <section className="max-w-4xl space-y-5">
      <PageHeader
        title="Inventory history"
        subtitle="Inspect full chain-of-custody status transitions for a blood unit."
        backTo="/inventory"
        backLabel="Back to inventory dashboard"
      />
      <ErrorBanner message={error} className="mt-0" />

      <div className="ui-card p-5">
        <label className="ui-label max-w-xl">
          Select blood unit
          <select className="ui-input" value={selectedId} onChange={(event) => loadHistory(event.target.value)}>
            <option value="">Select unit</option>
            {units.map((unit) => (
              <option key={unit._id} value={unit._id}>
                {unit.unitId} · {unit.bloodGroup} · {unit.status}
              </option>
            ))}
          </select>
        </label>
      </div>

      {history && (
        <RevealSection>
          <section className="ui-card p-6">
            <h3 className="text-base font-semibold text-slate-900">History for {history.unitId}</h3>
            {history.items.length ? (
              <ol className="mt-4 space-y-3.5 border-l-2 border-rose-200 pl-4">
                {[...history.items].reverse().map((entry) => (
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
              <p className="mt-3 text-sm text-slate-500">No status changes recorded.</p>
            )}
          </section>
        </RevealSection>
      )}
    </section>
  );
}
