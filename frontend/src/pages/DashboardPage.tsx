import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import type { HealthResponse, TenantContextResponse } from "../types/api";

export default function DashboardPage() {
  const { activeBusiness } = useAuth();
  const [context, setContext] = useState<TenantContextResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeBusiness) return;
    let cancelled = false;

    const load = async () => {
      setError(null);
      try {
        const [ctxRes, healthRes] = await Promise.all([
          apiRequest<TenantContextResponse>("/businesses/current/"),
          apiRequest<HealthResponse>("/health/", { skipAuth: true }),
        ]);
        if (!cancelled) {
          setContext(ctxRes);
          setHealth(healthRes);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load workspace context.");
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeBusiness]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Workspace Dashboard</h2>
        <p className="text-sm text-slate-500">
          Tenant isolation active via <code className="text-xs bg-slate-200 px-1.5 py-0.5 rounded">X-Business-ID</code> header verification.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <InfoCard
          label="Active Business"
          value={context?.business.name ?? activeBusiness?.name ?? "—"}
          subtext={context?.business.gstin ? `GSTIN: ${context.business.gstin}` : "No GSTIN set"}
        />
        <InfoCard
          label="Your RBAC Role"
          value={context?.role ?? activeBusiness?.role ?? "—"}
          subtext={
            context?.can_manage_team
              ? "Admin permissions enabled"
              : "Scoped operational access"
          }
        />
        <InfoCard
          label="System Health"
          value={health ? health.status.toUpperCase() : "CHECKING"}
          subtext={
            health
              ? `DB: ${health.checks.database.status} · Redis: ${health.checks.redis.status}`
              : "Checking API services..."
          }
        />
      </div>

      <section className="rounded-xl bg-white p-6 border border-slate-200 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">Step 1 Verification Checklist</h3>
        <ul className="mt-3 space-y-2 text-sm text-slate-600 list-disc pl-5">
          <li>Every request carries your JWT Bearer token and active <code>X-Business-ID</code> UUID.</li>
          <li>The backend resolves your <code>BusinessMember</code> row on every protected call—never trusting unverified IDs.</li>
          <li>Next up in <strong>Step 2</strong>: Inventory catalog, warehouses, and the immutable stock ledger.</li>
        </ul>
      </section>
    </div>
  );
}

function InfoCard({
  label,
  value,
  subtext,
}: {
  label: string;
  value: string;
  subtext: string;
}) {
  return (
    <div className="rounded-xl bg-white p-5 border border-slate-200 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-2 text-xl font-bold text-slate-900 truncate">{value}</p>
      <p className="mt-1 text-xs text-slate-500 truncate">{subtext}</p>
    </div>
  );
}
