"use client";

import { useState } from "react";
import { api } from "../lib/api";
import { useCopy } from "./providers";
import { Problem } from "./states";

export function SyntheticCompare({ sample }: { sample: string }) {
  const copy = useCopy();
  const [show, setShow] = useState(false);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="stack">
      <label className="demo-switch">
        <input
          type="checkbox"
          checked={show}
          onChange={async (event) => {
            const checked = event.target.checked;
            setShow(checked);
            setError("");
            if (!checked || summary) return;
            try {
              const result = await api<{ summary: string }>(
                "/admin/synthetic-baseline/" + encodeURIComponent(sample),
              );
              setSummary(result.summary);
            } catch (reason) {
              setError((reason as Error).message);
            }
          }}
        />
        {copy(
          "Compare with naive AI summary",
          "साधारण AI सारांश से तुलना करें",
          "साध्या AI सारांशाशी तुलना करा",
        )}
      </label>
      {show && (
        <div className="notice stack">
          <h3>
            {copy("Synthetic summary simulation", "कृत्रिम सारांश अनुकरण", "कृत्रिम सारांशाचे अनुकरण")}
          </h3>
          {error ? (
            <Problem message={error} />
          ) : summary ? (
            <p lang="hi">{summary}</p>
          ) : (
            <p role="status">
              {copy("Loading comparison…", "तुलना लोड हो रही है…", "तुलना लोड होत आहे…")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
