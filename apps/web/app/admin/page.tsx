"use client";

import Link from "next/link";
import { useCallback } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCopy, useSettings } from "../../components/providers";
import { Empty, Loading, Problem } from "../../components/states";
import { Button } from "../../components/ui/button";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/use-load";

type Stats = {
  handovers: number;
  approval_rate: number;
  median_approval_minutes: number | null;
  languages: Record<string, number>;
  validator_catches: Record<string, number>;
};

function Chart({ counts, title }: { counts: Record<string, number>; title: string }) {
  const data = Object.entries(counts).map(([name, count]) => ({ name, count }));
  if (!data.length) return <Empty title={title} />;
  return (
    <section className="panel stack">
      <h2>{title}</h2>
      <div className="chart" aria-hidden="true">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ left: 0, right: 10, top: 10, bottom: 10 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: "var(--muted)", fontSize: 10 }} />
            <YAxis allowDecimals={false} tick={{ fill: "var(--muted)" }} width={35} />
            <Tooltip contentStyle={{ background: "var(--panel)", color: "var(--text)" }} />
            <Bar
              dataKey="count"
              fill="var(--primary)"
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <dl className="stack">
        {data.map(({ name, count }) => (
          <div className="row between" key={name}>
            <dt>{name}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Admin() {
  const copy = useCopy();
  const { lang } = useSettings();
  const load = useCallback(() => api<Stats>("/admin/stats"), []);
  const { data, error, loading, retry } = useLoad(load);
  if (loading) return <Loading />;
  if (error || !data)
    return (
      <div className="page">
        <Problem message={error} retry={retry} />
      </div>
    );
  const metrics = [
    [copy("Handovers", "कार्ड", "हस्तांतरणे"), data.handovers],
    [
      copy("Approval rate", "मंज़ूरी दर", "मंजुरी दर"),
      new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 }).format(
        data.approval_rate,
      ),
    ],
    [
      copy("Median minutes to approve", "मंज़ूरी के मध्यिका मिनट", "मंजुरीसाठी मध्यक मिनिटे"),
      data.median_approval_minutes?.toFixed(1) ?? "—",
    ],
    [
      copy("Negation cues caught", "पकड़े गए नकार संकेत", "सापडलेले नकार संकेत"),
      data.validator_catches.negation ?? 0,
    ],
  ];
  return (
    <div className="page stack-lg">
      <div className="row between">
        <h1>{copy("Centre insights", "केंद्र की जानकारी", "केंद्राचा आढावा")}</h1>
        <Button asChild>
          <Link href="/admin/eval">{copy("Evaluation", "मूल्यांकन", "मूल्यमापन")}</Link>
        </Button>
      </div>
      <div className="steps">
        {metrics.map(([label, value]) => (
          <div className="panel stack" key={label}>
            <p className="muted">{label}</p>
            <h2>{value}</h2>
          </div>
        ))}
      </div>
      <div className="two">
        <Chart
          counts={data.languages}
          title={copy("Note languages", "नोट की भाषाएँ", "नोंदींच्या भाषा")}
        />
        <Chart
          counts={data.validator_catches}
          title={copy("Validator catches", "पकड़ी गई समस्याएँ", "पडताळणीत सापडलेल्या समस्या")}
        />
      </div>
    </div>
  );
}
