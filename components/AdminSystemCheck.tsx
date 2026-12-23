"use client";

import { useState } from "react";

type SystemCheckResult = {
  databaseReachable: boolean;
  tables: Record<
    string,
    { columns: { name: string; selectable: boolean }[] }
  >;
  environment: Record<string, boolean>;
};

export default function AdminSystemCheck() {
  const [result, setResult] = useState<SystemCheckResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function runCheck() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/health", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Unable to run the system check.");
      }
      setResult((await response.json()) as SystemCheckResult);
    } catch {
      setError("Unable to run the system check.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Checks database access, expected table columns, and whether required
          environment variables are configured.
        </p>
        <button
          type="button"
          onClick={() => void runCheck()}
          disabled={loading}
          className="min-h-10 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand disabled:opacity-60"
        >
          {loading ? "Checking..." : "Run system check"}
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      {result && (
        <>
          <div className="rounded-lg bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-slate-900">Database</h2>
            <p className="mt-1 text-sm">
              Reachable: {result.databaseReachable ? "Yes" : "No"}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {Object.entries(result.tables).map(([table, tableResult]) => (
              <section
                key={table}
                className="rounded-lg bg-white p-4 shadow-sm"
              >
                <h2 className="font-semibold text-slate-900">{table}</h2>
                <ul className="mt-2 space-y-1 text-sm">
                  {tableResult.columns.map(({ name, selectable }) => (
                    <li
                      key={name}
                      className="flex items-center justify-between gap-3"
                    >
                      <code>{name}</code>
                      <span
                        className={
                          selectable ? "text-green-700" : "text-red-700"
                        }
                      >
                        {selectable ? "Available" : "Unavailable"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <section className="rounded-lg bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              Environment variables
            </h2>
            <ul className="mt-2 space-y-1 text-sm">
              {Object.entries(result.environment).map(([name, isSet]) => (
                <li
                  key={name}
                  className="flex items-center justify-between gap-3"
                >
                  <code>{name}</code>
                  <span>{isSet ? "Set" : "Not set"}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </section>
  );
}
