"use client";

import { Problem } from "../components/states";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="page">
      <Problem message="This page could not load." retry={reset} />
    </div>
  );
}
