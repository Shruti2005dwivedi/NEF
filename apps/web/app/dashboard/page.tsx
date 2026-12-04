"use client";

import Link from "next/link";
import { ArrowRight, Mic, Plus, Search, UsersRound, ClipboardCheck, Activity } from "lucide-react";
import { useCallback, useState } from "react";
import { api, dateLabel, type Child, type HandoverSummary, type Teacher } from "../../lib/api";
import { useLoad } from "../../lib/use-load";
import { cacheRoster, cachedRoster, principal } from "../../lib/queue";
import { QueueStatus } from "../../components/queue-status";
import { useCopy, useSettings } from "../../components/providers";
import { Empty, Loading, Problem } from "../../components/states";
import { Button } from "../../components/ui/button";

export default function Dashboard() {
  const copy = useCopy();
  const { lang } = useSettings();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"overview" | "children" | "reviews" | "activity">("overview");
  const load = useCallback(async (): Promise<[Teacher, Child[], HandoverSummary[]]> => {
    const owner = principal();
    if (!navigator.onLine && owner) {
      return [
        {
          id: owner,
          name: "",
          email: "",
          centre: "",
          centre_id: 0,
          language_pref: "en",
          is_admin: false,
        },
        await cachedRoster(owner),
        [],
      ];
    }
    const [teacher, children, handovers] = await Promise.all([
      api<Teacher>("/me"),
      api<Child[]>("/children"),
      api<HandoverSummary[]>("/handovers"),
    ]);
    await cacheRoster(teacher.id, children).catch(() => undefined);
    return [teacher, children, handovers];
  }, []);
  const { data, error, loading, retry } = useLoad(load);
  if (loading) return <Loading />;
  if (!data)
    return (
      <div className="page stack">
        <Problem message={error} retry={retry} />
        <Button asChild>
          <Link href="/login">{copy("Sign in", "साइन इन", "साइन इन")}</Link>
        </Button>
      </div>
    );
  const [teacher, children, handovers] = data;
  const term = search.trim().toLocaleLowerCase();
  const filtered = children.filter((child) =>
    (child.first_name + " " + child.pseudonym_code).toLocaleLowerCase().includes(term),
  );
  const pending = handovers.filter(
    (item) => item.status === "needs_review" || item.status === "draft",
  );
  const childName = (id: number) => children.find((child) => child.id === id)?.first_name ?? "—";
  const views = [
    ["overview", copy("Overview", "अवलोकन", "आढावा")],
    ["children", copy("Children", "बच्चे", "मुले"), children.length, UsersRound],
    [
      "reviews",
      copy("Pending reviews", "बाकी समीक्षाएँ", "बाकी आढावे"),
      pending.length,
      ClipboardCheck,
    ],
    [
      "activity",
      copy("Recent activity", "हाल की गतिविधि", "अलीकडील काम"),
      handovers.length,
      Activity,
    ],
  ] as const;

  return (
    <div className="page stack-lg">
      <div className="row between dashboard-intro">
        <div className="stack">
          <p className="muted">{teacher.centre}</p>
          <h1>
            {teacher.name
              ? copy("Hello", "नमस्ते", "नमस्कार") + ", " + teacher.name
              : copy("Dashboard", "डैशबोर्ड", "डॅशबोर्ड")}
          </h1>
        </div>
        <div className="row">
          <Button asChild variant="secondary">
            <Link href="/children/new">
              <Plus size={18} />
              {copy("Add child", "बच्चा जोड़ें", "मूल जोडा")}
            </Link>
          </Button>
          <Button asChild>
            <Link href="/handover/new">
              <Mic size={18} />
              {copy("New handover", "नया कार्ड", "नवीन हस्तांतरण")}
            </Link>
          </Button>
          {teacher.is_admin && (
            <Button asChild variant="ghost">
              <Link href="/admin">{copy("Centre insights", "केंद्र की जानकारी", "केंद्राचा आढावा")}</Link>
            </Button>
          )}
        </div>
      </div>
      <QueueStatus />
      <div
        className="workspace-tabs"
        role="group"
        aria-label={copy("Workspace view", "कार्यस्थल का दृश्य", "कार्यक्षेत्राचा भाग")}
      >
        {views.map(([key, title, total, Icon]) => (
          <button key={key} type="button" aria-pressed={key === view} onClick={() => setView(key)}>
            {Icon && <Icon size={17} aria-hidden="true" />}
            {title}
            {total !== undefined && <span>{total}</span>}
          </button>
        ))}
      </div>
      {view !== "activity" && (
        <div className={view === "overview" ? "two" : "stack"}>
          {(view === "overview" || view === "children") && (
            <section className="panel stack">
              <h2>{copy("Children", "बच्चे", "मुले")}</h2>
              <label>
                <span className="row">
                  <Search size={16} />
                  {copy("Search by name or code", "नाम या कोड खोजें", "नाव किंवा कोड शोधा")}
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              {!filtered.length && (
                <Empty title={copy("No children found", "कोई बच्चा नहीं मिला", "मूल सापडले नाही")} />
              )}
              <ul className="stack">
                {filtered.map((child) => (
                  <li key={child.id} className="row between">
                    <span>
                      <strong>{child.first_name}</strong>
                      <br />
                      <small className="muted">{child.pseudonym_code}</small>
                    </span>
                    <Button asChild variant="ghost">
                      <Link href={`/children/${child.id}`}>
                        {copy("Profile", "प्रोफ़ाइल", "प्रोफाइल")} <ArrowRight size={15} />
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(view === "overview" || view === "reviews") && (
            <section className="panel stack">
              <h2>{copy("Pending reviews", "बाकी समीक्षाएँ", "बाकी आढावे")}</h2>
              {!pending.length && (
                <Empty
                  title={copy("You're all caught up", "सभी समीक्षाएँ पूरी हैं", "सर्व आढावे पूर्ण आहेत")}
                />
              )}
              {pending.map((item) => (
                <div key={item.id} className="row between">
                  <span>{childName(item.child_id)}</span>
                  <Button asChild variant="secondary">
                    <Link href={`/handover/${item.id}/review`}>
                      {copy("Open review", "समीक्षा खोलें", "आढावा उघडा")}
                    </Link>
                  </Button>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
      {(view === "overview" || view === "activity") && (
        <section className="panel stack">
          <h2>{copy("Recent activity", "हाल की गतिविधि", "अलीकडील काम")}</h2>
          {!handovers.length && (
            <p className="muted">
              {copy(
                "New handovers will appear here.",
                "नए कार्ड यहाँ दिखेंगे।",
                "नवीन हस्तांतरण इथे दिसतील.",
              )}
            </p>
          )}
          {handovers.slice(0, 5).map((item) => (
            <div key={item.id} className="row between">
              <span>
                {childName(item.child_id)} · {dateLabel(item.created_at, lang)}
              </span>
              <Button variant="ghost" asChild>
                <Link
                  href={`/handover/${item.id}/${["approved", "shared"].includes(item.status) ? "card" : "review"}`}
                >
                  {copy("Open handover", "कार्ड खोलें", "हस्तांतरण उघडा")}
                </Link>
              </Button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
