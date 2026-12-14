import { useEffect, useState } from "react";
import { ErrorBanner, SuccessBanner } from "../../components/ui/FeedbackBanner";
import { PlusIcon } from "../../components/ui/Icons";
import { RevealSection } from "../../components/ui/Motion";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { apiClient } from "../../services/apiClient";

export function UsersPage() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [resetUserId, setResetUserId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [form, setForm] = useState({ name: "", identifier: "", password: "", role: "DEPARTMENT_STAFF" });

  async function load() {
    try {
      setUsers((await apiClient.get("/users")).data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to load users.");
    }
  }

  useEffect(() => { load(); }, []);

  async function deactivate(id) {
    setError("");
    setMessage("");
    try {
      await apiClient.patch(`/users/${id}/deactivate`);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to deactivate user.");
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiClient.post(`/users/${resetUserId}/password-reset`, { password: newPassword });
      setMessage("Password reset successfully.");
      setResetUserId("");
      setNewPassword("");
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to reset password.");
    }
  }

  async function createUser(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiClient.post("/users", form);
      setForm({ name: "", identifier: "", password: "", role: "DEPARTMENT_STAFF" });
      load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to create user.");
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Users" subtitle="Manage authorized accounts, roles, and access credentials." />
      <ErrorBanner message={error} className="mt-0" />
      <SuccessBanner message={message} className="mt-0" />

      <RevealSection>
        <form onSubmit={createUser} className="ui-card grid gap-3 p-5 md:grid-cols-5">
          <input required minLength="2" aria-label="Name" className="ui-input" placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <input required minLength="2" aria-label="Identifier" className="ui-input font-mono" placeholder="Identifier" value={form.identifier} onChange={(event) => setForm({ ...form, identifier: event.target.value })} />
          <input required minLength="8" type="password" aria-label="Password" className="ui-input" placeholder="Password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          <select aria-label="Role" className="ui-input" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
            <option value="ADMIN">Administrator</option>
            <option value="BLOOD_BANK_STAFF">Blood bank staff</option>
            <option value="DEPARTMENT_STAFF">Department staff</option>
            <option value="AUDITOR">Auditor</option>
          </select>
          <button className="ui-btn-primary">
            <PlusIcon className="h-4 w-4" />
            <span>Create user</span>
          </button>
        </form>
      </RevealSection>

      <RevealSection delay={60}>
        <div className="ui-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Identifier</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="font-medium text-slate-900">{user.name}</td>
                    <td className="font-mono text-xs font-semibold text-slate-700">{user.identifier}</td>
                    <td>
                      <StatusBadge status="UNDER_REVIEW" label={user.role} />
                    </td>
                    <td>
                      <StatusBadge status={user.active ? "ACTIVE" : "INACTIVE"} label={user.active ? "Active" : "Inactive"} />
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {user.active && (
                          <button className="ui-btn-danger-outline px-2.5 py-1 text-xs" onClick={() => deactivate(user.id)}>
                            Deactivate
                          </button>
                        )}
                        <button
                          className="ui-btn-outline px-2.5 py-1 text-xs"
                          onClick={() => {
                            setResetUserId(user.id);
                            setNewPassword("");
                          }}
                        >
                          Reset password
                        </button>
                      </div>
                      {resetUserId === user.id && (
                        <form onSubmit={resetPassword} className="mt-3 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 animate-fade-up">
                          <input
                            required
                            minLength="8"
                            type="password"
                            aria-label={`New password for ${user.identifier}`}
                            placeholder="New password (min 8 chars)"
                            className="ui-input max-w-xs"
                            value={newPassword}
                            onChange={(event) => setNewPassword(event.target.value)}
                          />
                          <button className="ui-btn-primary px-3 py-1.5 text-xs">Save password</button>
                          <button type="button" className="ui-btn-outline px-3 py-1.5 text-xs" onClick={() => setResetUserId("")}>
                            Cancel
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </RevealSection>
    </section>
  );
}
