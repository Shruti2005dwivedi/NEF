"use client";

import Link from "next/link";
import { useCallback } from "react";
import { useCopy } from "../../../components/providers";
import { Loading, Problem } from "../../../components/states";
import { Button } from "../../../components/ui/button";
import { api } from "../../../lib/api";
import { useLoad } from "../../../lib/use-load";

type Metrics = Record<string, number | null>;
type Claim = { skill_id: string; status: string; evidence_quote?: string };
type Report = {
  dataset: string;
  case_count: number;
  metrics: { baseline: Metrics; shiksha_setu: Metrics };
  cases: {
    id: string;
    language: string;
    transcript: string;
    expected: Claim[];
    baseline: { summary: string; observations: Claim[] };
    shiksha_setu: Claim[];
    metrics: { baseline: Metrics; shiksha_setu: Metrics };
  }[];
};

function ClaimList({ claims }: { claims: Claim[] }) {
  return (
    <ul>
      {claims.map((claim) => (
        <li key={claim.skill_id}>
          {claim.skill_id} · {claim.status}
          {claim.evidence_quote && <blockquote>{claim.evidence_quote}</blockquote>}
        </li>
      ))}
    </ul>
  );
}

function format(key: string, value: number | null) {
  return value === null ? "—" : key.endsWith("_rate") ? (value * 100).toFixed(1) + "%" : value;
}

export default function Evaluation() {
  const copy = useCopy();
  const load = useCallback(() => api<Report>("/admin/eval"), []);
  const { data, error, loading, retry } = useLoad(load);
  if (loading) return <Loading />;
  if (!data || error)
    return (
      <div className="page">
        <Problem message={error} retry={retry} />
      </div>
    );
  const metrics = Object.entries(data.metrics.baseline);
  return (
    <div className="page stack-lg">
      <div className="stack">
        <div>
          <Button asChild variant="ghost">
            <Link href="/admin">{copy("Centre insights", "केंद्र की जानकारी", "केंद्राचा आढावा")}</Link>
          </Button>
        </div>
        <h1>{copy("Synthetic evaluation", "कृत्रिम मूल्यांकन", "कृत्रिम मूल्यमापन")}</h1>
        <p>
          {data.case_count}{" "}
          {copy(
            "synthetic notes. The baseline simulates an unconstrained Hindi summary.",
            "कृत्रिम नोट। आधाररेखा खुले हिंदी सारांश का अनुकरण करती है।",
            "कृत्रिम नोंदी. आधाररेषा मुक्त हिंदी सारांशाचे अनुकरण करते.",
          )}
        </p>
      </div>
      <div className="panel table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">{copy("Metric", "माप", "माप")}</th>
              <th scope="col">{copy("Baseline", "आधाररेखा", "आधाररेषा")}</th>
              <th scope="col">Shiksha Setu</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map(([key, value]) => (
              <tr key={key}>
                <th scope="row">{key.replaceAll("_", " ")}</th>
                <td>{format(key, value)}</td>
                <td>{format(key, data.metrics.shiksha_setu[key])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="panel stack">
        <h2>{copy("Case details", "केस का विवरण", "प्रकरणांचा तपशील")}</h2>
        {data.cases.map((item) => (
          <details key={item.id} className="case">
            <summary>
              {item.id} · {item.language} · {copy("Status flips", "बदली स्थितियाँ", "बदललेल्या स्थिती")}{" "}
              {item.metrics.baseline.status_flips} / {item.metrics.shiksha_setu.status_flips}
            </summary>
            <div className="stack">
              <p className="notice">{item.transcript}</p>
              <div>
                <h3>{copy("Expected skills", "अपेक्षित कौशल", "अपेक्षित कौशल्ये")}</h3>
                <ClaimList claims={item.expected} />
              </div>
              <div className="two">
                <div>
                  <h3>{copy("Baseline", "आधाररेखा", "आधाररेषा")}</h3>
                  <p lang="hi">{item.baseline.summary}</p>
                  <ClaimList claims={item.baseline.observations} />
                </div>
                <div>
                  <h3>Shiksha Setu</h3>
                  <ClaimList claims={item.shiksha_setu} />
                </div>
              </div>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
