import { useEffect, useState } from "react";

interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  checks: {
    database: { status: string; detail?: string };
    redis: { status: string; detail?: string };
  };
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/health/`);
      const data = (await response.json()) as HealthResponse;
      setHealth(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach API");
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchHealth();
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Step 0 Foundation
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              VyaparOS
            </h1>
            <p className="text-sm text-slate-500">
              General SMB Operations Platform
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchHealth()}
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition"
          >
            Refresh
          </button>
        </div>

        <div className="mt-6 rounded-xl bg-slate-50 p-4 border border-slate-200">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">API Endpoint</span>
            <code className="text-xs text-slate-600">{API_BASE_URL}/health/</code>
          </div>

          {loading && (
            <p className="mt-4 text-sm text-slate-500">Checking backend services...</p>
          )}

          {!loading && error && (
            <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
              Backend unreachable: {error}
            </p>
          )}

          {!loading && health && (
            <div className="mt-4 space-y-2 text-sm">
              <StatusRow label="API Service" status={health.status} />
              <StatusRow label="PostgreSQL" status={health.checks.database.status} />
              <StatusRow label="Redis" status={health.checks.redis.status} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function StatusRow({ label, status }: { label: string; status: string }) {
  const isOk = status === "ok";
  return (
    <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 border border-slate-200">
      <span className="font-medium text-slate-700">{label}</span>
      <span
        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
          isOk
            ? "bg-emerald-100 text-emerald-800"
            : "bg-amber-100 text-amber-800"
        }`}
      >
        {status.toUpperCase()}
      </span>
    </div>
  );
}
