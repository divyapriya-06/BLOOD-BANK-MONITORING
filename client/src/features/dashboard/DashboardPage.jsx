import { useAuth } from "../../app/AuthContext";

export function DashboardPage() {
  const { user } = useAuth();
  return (
    <section>
      <h2 className="text-2xl font-semibold">Dashboard</h2>
      <p className="mt-2 text-gray-600">Signed in as {user?.name} ({user?.role}).</p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <article className="rounded-lg bg-white p-4 shadow"><h3 className="font-medium">Foundation</h3><p className="text-sm text-gray-600">Authentication and administration</p></article>
        <article className="rounded-lg bg-white p-4 shadow"><h3 className="font-medium">Access</h3><p className="text-sm text-gray-600">Role-aware navigation enabled</p></article>
        <article className="rounded-lg bg-white p-4 shadow"><h3 className="font-medium">Status</h3><p className="text-sm text-gray-600">Sprint 1 in progress</p></article>
      </div>
    </section>
  );
}
