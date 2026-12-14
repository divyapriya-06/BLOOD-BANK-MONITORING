import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorBanner, LoadingState } from "../../components/ui/FeedbackBanner";
import { PlusIcon, SearchIcon } from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar } from "../../components/ui/PaginationBar";
import { BloodGroupBadge, StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function DonorsPage() {
  const [result, setResult] = useState({ items: [], pagination: { page: 1, pages: 0, total: 0 } });
  const [search, setSearch] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(filters = { search, bloodGroup, page }) {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/donors", { params: { ...filters, limit: 20 } });
      setResult(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load donors.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [page, bloodGroup]);

  function submitSearch(event) {
    event.preventDefault();
    setPage(1);
    load({ search, bloodGroup, page: 1 });
  }

  return (
    <section>
      <PageHeader
        title="Donors"
        subtitle={`${result.pagination.total} registered`}
        actions={
          <Link className="ui-btn-primary" to="/donors/new">
            <PlusIcon className="h-4 w-4" />
            <span>Register donor</span>
          </Link>
        }
      />

      <form className="ui-card mt-5 flex flex-wrap items-center gap-3 p-4" onSubmit={submitSearch}>
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search donors</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Search donors"
            className="ui-input pl-9"
            placeholder="Search name, donor ID or contact"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="min-w-[160px]">
          <span className="sr-only">Filter blood group</span>
          <select
            aria-label="Filter blood group"
            className="ui-input"
            value={bloodGroup}
            onChange={(event) => {
              setPage(1);
              setBloodGroup(event.target.value);
            }}
          >
            <option value="">All blood groups</option>
            {bloodGroups.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </label>
        <button className="ui-btn-outline">Search</button>
      </form>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState message="Loading donors…" />
      ) : result.items.length === 0 ? (
        <EmptyState message="No donors match these filters." />
      ) : (
        <RevealSection className="ui-card mt-5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Donor ID</th>
                  <th>Name</th>
                  <th>Blood group</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th className="text-right">Profile</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((donor) => (
                  <tr key={donor._id}>
                    <td className="font-mono text-xs font-semibold text-slate-900">{donor.donorId}</td>
                    <td className="font-medium text-slate-900">{donor.fullName}</td>
                    <td>
                      <BloodGroupBadge bloodGroup={donor.bloodGroup} />
                    </td>
                    <td className="text-slate-600">{donor.contactNumber}</td>
                    <td>
                      <StatusBadge status={donor.status} />
                    </td>
                    <td className="text-right">
                      <Link className="font-medium text-rose-700 hover:text-rose-900 hover:underline" to={`/donors/${donor._id}`}>
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealSection>
      )}

      {!loading && <PaginationBar pagination={result.pagination} page={page} setPage={setPage} />}
    </section>
  );
}
