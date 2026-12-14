import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, apiRequest } from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import type { BusinessMember, BusinessRole } from "../types/api";

const ASSIGNABLE_ROLES: BusinessRole[] = [
  "ADMIN",
  "MANAGER",
  "ACCOUNTANT",
  "SALES",
  "INVENTORY",
];

export default function TeamPage() {
  const { activeBusiness } = useAuth();
  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<BusinessRole>("SALES");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const canManageTeam =
    activeBusiness?.role === "OWNER" || activeBusiness?.role === "ADMIN";

  const loadMembers = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const list = await apiRequest<BusinessMember[]>(
        `/businesses/${activeBusiness.id}/members/`
      );
      setMembers(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load members.");
    } finally {
      setLoading(false);
    }
  }, [activeBusiness]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleInvite = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeBusiness) return;
    setInviteError(null);
    setInviteSuccess(null);
    setInviting(true);
    try {
      const created = await apiRequest<BusinessMember>(
        `/businesses/${activeBusiness.id}/members/invite/`,
        {
          method: "POST",
          body: JSON.stringify({ email, role }),
        }
      );
      setMembers((prev) => [...prev, created]);
      setEmail("");
      setInviteSuccess(`Added ${created.email} as ${created.role}.`);
    } catch (err) {
      setInviteError(err instanceof ApiError ? err.message : "Failed to invite user.");
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Team &amp; Access Control</h2>
        <p className="text-sm text-slate-500">
          Manage who can access <strong>{activeBusiness?.name}</strong> and their RBAC role.
        </p>
      </div>

      {canManageTeam ? (
        <section className="rounded-xl bg-white p-6 border border-slate-200 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900">Add Team Member</h3>
          <p className="mt-1 text-xs text-slate-500">
            The user must already have a VyaparOS account registered with this email.
          </p>

          {inviteError && (
            <div className="mt-3 rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
              {inviteError}
            </div>
          )}
          {inviteSuccess && (
            <div className="mt-3 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-700">
              {inviteSuccess}
            </div>
          )}

          <form onSubmit={handleInvite} className="mt-4 flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@shop.in"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as BusinessRole)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
            >
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {inviting ? "Adding..." : "Add Member"}
            </button>
          </form>
        </section>
      ) : (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
          Your role is <strong>{activeBusiness?.role}</strong>. Only Owner or Admin can add members.
        </div>
      )}

      <section className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Members</h3>
        </div>

        {loading && <p className="p-6 text-sm text-slate-500">Loading team...</p>}
        {error && <p className="p-6 text-sm text-rose-600">{error}</p>}

        {!loading && !error && (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {members.map((member) => (
                <tr key={member.id}>
                  <td className="px-6 py-3 font-medium text-slate-900">{member.full_name}</td>
                  <td className="px-6 py-3 text-slate-600">{member.email}</td>
                  <td className="px-6 py-3">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {member.role}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-xs font-medium text-emerald-700">
                    {member.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
