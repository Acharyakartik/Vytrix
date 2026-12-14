import { useEffect, useState, type FormEvent } from "react";
import { ApiError, apiRequest } from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import type { Business } from "../types/api";

export default function SettingsPage() {
  const { activeBusiness, refreshMe } = useAuth();
  const [name, setName] = useState("");
  const [gstin, setGstin] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEdit = activeBusiness?.role === "OWNER" || activeBusiness?.role === "ADMIN";

  useEffect(() => {
    if (!activeBusiness) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      setMessage(null);
      try {
        const biz = await apiRequest<Business>(`/businesses/${activeBusiness.id}/`);
        if (!cancelled) {
          setName(biz.name);
          setGstin(biz.gstin);
          setPhone(biz.phone);
          setAddress(biz.address);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Failed to load settings.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeBusiness]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeBusiness || !canEdit) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest<Business>(`/businesses/${activeBusiness.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ name, gstin, phone, address }),
      });
      await refreshMe();
      setMessage("Business settings saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading business settings...</p>;
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Business Settings</h2>
        <p className="text-sm text-slate-500">
          Profile details for <strong>{activeBusiness?.name}</strong>.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-xl bg-white p-6 border border-slate-200 shadow-sm space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-slate-700">Business Name</label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">GSTIN</label>
          <input
            type="text"
            maxLength={15}
            disabled={!canEdit}
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase disabled:bg-slate-100"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Phone</label>
          <input
            type="tel"
            disabled={!canEdit}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Address</label>
          <textarea
            rows={3}
            disabled={!canEdit}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>

        {canEdit ? (
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        ) : (
          <p className="text-xs text-slate-500">
            Read-only mode: only Owner or Admin can edit business settings.
          </p>
        )}
      </form>
    </div>
  );
}
