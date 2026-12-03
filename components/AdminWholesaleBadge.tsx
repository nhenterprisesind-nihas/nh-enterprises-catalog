"use client";

import { useEffect, useState } from "react";

export default function AdminWholesaleBadge() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/admin/wholesale/count", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || typeof result.count !== "number") {
          throw new Error("Unable to load pending requests.");
        }
        if (active) setCount(result.count);
      })
      .catch(() => {
        if (active) setCount(null);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <span
      className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-950"
      aria-label={`${count ?? 0} pending wholesale requests`}
    >
      {count ?? "—"}
    </span>
  );
}
