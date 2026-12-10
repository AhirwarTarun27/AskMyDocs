"use client";

import { useEffect, useState } from "react";
import { healthResponseSchema, type HealthResponse } from "@askmydocs/shared";
import { API_URL } from "@/lib/api";

type State = { kind: "loading" } | { kind: "done"; health: HealthResponse } | { kind: "offline" };

/** Shows whether the API, and the database behind it, can be reached from this browser. */
export function ApiHealth() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((res) => res.json())
      .then((body) => setState({ kind: "done", health: healthResponseSchema.parse(body) }))
      .catch(() => setState({ kind: "offline" }));
  }, []);

  if (state.kind === "loading") return <p>Checking the API...</p>;
  if (state.kind === "offline") return <p>API: unreachable</p>;
  return (
    <p>
      API: {state.health.status}, database: {state.health.database}
    </p>
  );
}
