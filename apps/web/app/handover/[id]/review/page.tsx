"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown, ClipboardCheck, Plus, X } from "lucide-react";
import { CardView, localized, statusIcons } from "../../../../components/card-view";
import { useCopy, useSettings } from "../../../../components/providers";
import { Loading, Problem } from "../../../../components/states";
import { SyntheticCompare } from "../../../../components/synthetic-compare";
import { Button } from "../../../../components/ui/button";
import {
  api,
  download,
  post,
  type Card,
  type Handover,
  type Language,
  type Observation,
  type Skill,
  type Status,
} from "../../../../lib/api";
import { useLoad } from "../../../../lib/use-load";

const STATUS = {
  independent: { en: "Can do alone", hi: "अपने आप कर लेते हैं", mr: "स्वतः करता येते" },
  with_help: { en: "Needs help", hi: "मदद से कर लेते हैं", mr: "मदतीने करता येते" },
  not_assessed: { en: "Not tried yet", hi: "अभी तक नहीं आज़माया", mr: "अजून करून पाहिले नाही" },
};
const states = Object.keys(STATUS) as Status[];
const traceName: Record<string, string> = {
  asr: "Speech to text",
  extraction: "Skill extraction",
  evidence: "Transcript evidence",
  positive_cue: "Positive evidence",
  negation: "Negation and untried cues",
  banned_terms: "Language filter",
  backtranslation: "Back-translation",
};

function makePreview(base: Card, rows: Observation[], skills: Skill[], languages: Language[]) {
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const ready = new Set(
    rows.filter((row) => row.status === "independent").map((row) => row.skill_id),
  );
  const order = (a: Skill, b: Skill) => a.level - b.level || a.id.localeCompare(b.id);
  const sort = (items: Observation[]) =>
    items
      .flatMap((row) => {
        const skill = byId.get(row.skill_id);
        return skill ? [skill] : [];
      })
      .sort(order);
  const supported = sort(rows.filter((row) => row.status === "with_help"));
  const pending = sort(rows.filter((row) => row.status === "not_assessed")).filter((skill) =>
    skill.prerequisites.every((id) => ready.has(id)),
  );
  return {
    ...base,
    languages,
    groups: states.map((status) => ({
      status,
      label: STATUS[status],
      skills: rows
        .filter((row) => row.status === status)
        .map((row) => ({ skill_id: row.skill_id, label: byId.get(row.skill_id)?.labels ?? {} })),
    })),
    probes: [...supported, ...pending]
      .slice(0, 2)
      .map((skill) => ({ skill_id: skill.id, activity: skill.probe_activity })),
  };
}

function Evidence({
  transcript,
  rows,
  onSeek,
}: {
  transcript: string;
  rows: Observation[];
  onSeek: (ms: number) => void;
}) {
  const parts = rows
    .flatMap((row) => {
      if (!row.evidence_quote) return [];
      const start = transcript.indexOf(row.evidence_quote);
      return start === -1 ? [] : [{ start, end: start + row.evidence_quote.length, row }];
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
  let pointer = 0;
  const contents = [];
  for (const { start, end, row } of parts) {
    if (start < pointer) continue;
    contents.push(transcript.slice(pointer, start));
    contents.push(
      row.start_ms === null ? (
        <mark key={start} className="evidence-mark" data-state={row.status}>
          {row.evidence_quote}
        </mark>
      ) : (
        <button
          key={start}
          type="button"
          className="evidence-mark"
          data-state={row.status}
          onClick={() => onSeek(row.start_ms!)}
        >
          {row.evidence_quote}
        </button>
      ),
    );
    pointer = end;
  }
  contents.push(transcript.slice(pointer));
  return <p className="transcript">{contents}</p>;
}

export default function Review({ params }: { params: { id: string } }) {
  const copy = useCopy();
  const { lang, toast } = useSettings();
  const router = useRouter();
  const path = "/handovers/" + params.id;
  const load = useCallback(
    () => Promise.all([api<Handover>(path), api<Skill[]>("/skills")]),
    [path],
  );
  const { data, error, loading, retry, setData } = useLoad(load);
  const [pending, setPending] = useState<Observation[]>();
  const [languages, setLanguages] = useState<[Language, Language]>(["en", "mr"]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [audio, setAudio] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [replacement, setReplacement] = useState("");
  const player = useRef<HTMLAudioElement>(null);
  const hasAudio = data?.[0].has_audio;
  const handoverStatus = data?.[0].status;

  useEffect(() => {
    if (!hasAudio) return;
    let active = true;
    let resource = "";
    download(path + "/audio")
      .then((blob) => {
        if (active) {
          resource = URL.createObjectURL(blob);
          setAudio(resource);
        }
      })
      .catch((reason: Error) => {
        if (active) setActionError(reason.message);
      });
    return () => {
      active = false;
      if (resource) URL.revokeObjectURL(resource);
    };
  }, [hasAudio, path]);

  useEffect(() => {
    if (handoverStatus !== "processing") return;
    const timer = window.setInterval(retry, 1700);
    return () => window.clearInterval(timer);
  }, [handoverStatus, retry]);

  if (loading && !data) return <Loading />;
  if (!data)
    return (
      <div className="page">
        <Problem message={error} retry={retry} />
      </div>
    );
  const [record, skills] = data;
  const rows = pending ?? record.observations;
  const approved = record.status === "approved" || record.status === "shared";
  const flags = record.trace.find((entry) => entry.step === "backtranslation")?.flags ?? [];
  const filtered = skills.filter(
    (skill) =>
      !rows.some((row) => row.skill_id === skill.id) &&
      Object.values(skill.labels).some((label) =>
        label.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
      ),
  );
  const editable = record.status === "needs_review" && !busy;

  async function action(work: () => Promise<void>) {
    setBusy(true);
    setActionError("");
    try {
      await work();
    } catch (reason) {
      setActionError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function save(status?: Status, id?: string) {
    if (!id) return;
    if (status && !rows.some((row) => row.skill_id === id)) {
      setPending([
        ...rows,
        {
          skill_id: id,
          status,
          evidence_quote: "",
          confidence: null,
          source: "teacher",
          start_ms: null,
          end_ms: null,
          validator_notes: [],
        },
      ]);
      return;
    }
    setPending(
      status
        ? rows.map((row) => (row.skill_id === id ? { ...row, status, source: "teacher" } : row))
        : rows.filter((row) => row.skill_id !== id),
    );
  }

  async function persist() {
    if (!pending) return record;
    const updated = await api<Handover>(path + "/observations", {
      method: "PATCH",
      body: JSON.stringify({
        observations: pending.map(({ skill_id, status }) => ({ skill_id, status })),
      }),
    });
    setData([updated, skills]);
    setPending(undefined);
    return updated;
  }

  async function reprocess(replace: boolean) {
    if (replace) {
      const form = new FormData();
      form.set("text", replacement);
      form.set("hint", lang);
      const draft = await api<Handover>(path + "/rerecord", { method: "POST", body: form });
      setData([draft, skills]);
      setPending(undefined);
      setReplacement("");
      setAudio("");
    }
    const timer = window.setInterval(
      () =>
        api<Handover>(path)
          .then((snapshot) => {
            if (snapshot.status === "processing") setData([snapshot, skills]);
          })
          .catch(() => undefined),
      950,
    );
    try {
      const next = await api<Handover>(path + "/process", post());
      setData([next, skills]);
    } catch (reason) {
      await api<Handover>(path)
        .then((snapshot) => setData([snapshot, skills]))
        .catch(() => undefined);
      throw reason;
    } finally {
      window.clearInterval(timer);
    }
  }

  return (
    <div className="page stack-lg">
      <div className="stack">
        <div>
          <Button asChild variant="ghost">
            <Link href="/dashboard">
              <ArrowLeft size={17} />
              {copy("Dashboard", "डैशबोर्ड", "डॅशबोर्ड")}
            </Link>
          </Button>
        </div>
        <h1>{copy("Review the handover", "कार्ड की समीक्षा करें", "हस्तांतरण तपासा")}</h1>
        {approved && (
          <div>
            <Button asChild>
              <Link href={path.replace("/handovers/", "/handover/") + "/card"}>
                {copy("Open approved card", "मंज़ूर कार्ड खोलें", "मंजूर कार्ड उघडा")}
              </Link>
            </Button>
          </div>
        )}
        {actionError && <Problem message={actionError} />}
        {(record.status === "processing" || (busy && record.status === "draft")) && (
          <p role="status" className="notice">
            {copy("Processing the note…", "नोट पर काम हो रहा है…", "नोंदीवर प्रक्रिया सुरू आहे…")}
            {record.trace.length > 0 && " · " + (traceName[record.trace.at(-1)!.step] ?? "")}
          </p>
        )}
        {(record.status === "draft" || record.needs_rerecord) && (
          <div className="panel stack">
            <p>
              {record.needs_rerecord
                ? copy(
                    "The note needs a clearer recording or a typed replacement.",
                    "स्पष्ट रिकॉर्डिंग या लिखा हुआ नोट चाहिए।",
                    "अधिक स्पष्ट ध्वनिमुद्रण किंवा टाइप केलेली नोंद आवश्यक आहे.",
                  )
                : copy(
                    "This note is ready to process. In demo mode, use a sample or a typed note.",
                    "नोट तैयार है। डेमो में नमूना या लिखा हुआ नोट इस्तेमाल करें।",
                    "नोंद तयार आहे. डेमोमध्ये नमुना किंवा टाइप केलेली नोंद वापरा.",
                  )}
            </p>
            {record.status === "draft" && (
              <div>
                <Button disabled={busy} onClick={() => action(() => reprocess(false))}>
                  {copy("Process note", "नोट पर प्रक्रिया करें", "नोंदीवर प्रक्रिया करा")}
                </Button>
              </div>
            )}
            <label>
              {copy("Type a replacement", "नया नोट लिखें", "नवीन नोंद टाइप करा")}
              <textarea
                value={replacement}
                maxLength={6000}
                onChange={(event) => setReplacement(event.target.value)}
              />
            </label>
            <div>
              <Button
                disabled={busy || !replacement.trim()}
                onClick={() => action(() => reprocess(true))}
              >
                {copy("Replace and process", "बदलें और प्रक्रिया करें", "बदलून प्रक्रिया करा")}
              </Button>
            </div>
          </div>
        )}
      </div>
      <div className="review-grid">
        <section className="panel stack">
          <h2>{copy("Teacher transcript", "शिक्षक की प्रतिलिपि", "शिक्षकांच्या नोंदीचा मजकूर")}</h2>
          {audio && <audio controls src={audio} ref={player} />}
          {record.transcript ? (
            <Evidence
              transcript={record.transcript}
              rows={rows}
              onSeek={(ms) => {
                if (!player.current) return;
                player.current.currentTime = ms / 1000;
                player.current.play().catch(() => undefined);
              }}
            />
          ) : (
            <p className="muted">
              {copy(
                "The transcript appears after processing.",
                "प्रतिलिपि प्रक्रिया के बाद दिखेगी।",
                "प्रक्रियेनंतर मजकूर दिसेल.",
              )}
            </p>
          )}
          {record.sample && <SyntheticCompare sample={record.sample} />}
          <details>
            <summary>{copy("How was this generated?", "यह कैसे तैयार हुआ?", "हे कसे तयार झाले?")}</summary>
            <ol className="stack">
              {record.trace.map((entry, index) => (
                <li className="notice" key={index}>
                  <strong>{traceName[entry.step] ?? entry.step}</strong> ·{" "}
                  {entry.passed ? "✓" : "!"}
                  {entry.skill_id && <span> · {entry.skill_id}</span>}
                  {entry.result !== undefined && (
                    <details>
                      <summary>{copy("Details", "विवरण", "तपशील")}</summary>
                      <pre className="trace-result">{JSON.stringify(entry.result, null, 2)}</pre>
                    </details>
                  )}
                </li>
              ))}
            </ol>
          </details>
          {(flags.length > 0 || rows.some((row) => row.validator_notes.length)) && (
            <div className="stack">
              <h3>{copy("Validator notes", "जाँच के नोट", "पडताळणी नोंदी")}</h3>
              {flags.length > 0 && (
                <Problem
                  message={copy(
                    "A translated status needs review before approval.",
                    "मंज़ूरी से पहले अनूदित स्थिति की जाँच करें।",
                    "मंजुरीपूर्वी भाषांतरित स्थिती तपासा.",
                  )}
                />
              )}
              {rows
                .flatMap((row) => row.validator_notes)
                .map((note, index) => (
                  <p className="notice" key={index}>
                    {note}
                  </p>
                ))}
            </div>
          )}
        </section>
        <section className="panel stack">
          <h2>{copy("Skills and statuses", "कौशल और उनकी स्थिति", "कौशल्ये आणि त्यांची स्थिती")}</h2>
          <div className="status-columns">
            {states.map((status) => {
              const Icon = statusIcons[status];
              return (
                <div
                  key={status}
                  className="status-column stack"
                  onDragOver={(event) => {
                    if (editable) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const id = event.dataTransfer.getData("text/plain");
                    if (editable && rows.some((row) => row.skill_id === id)) save(status, id);
                  }}
                >
                  <h3 className="status-chip" data-state={status}>
                    <Icon size={17} />
                    {STATUS[status][lang]}
                  </h3>
                  {rows
                    .filter((row) => row.status === status)
                    .map((row) => (
                      <div
                        key={row.skill_id}
                        className="skill-row"
                        draggable={editable}
                        onDragStart={(event) =>
                          event.dataTransfer.setData("text/plain", row.skill_id)
                        }
                      >
                        <strong>
                          {localized(
                            skills.find((skill) => skill.id === row.skill_id)?.labels ?? {},
                            lang,
                          )}
                        </strong>
                        {editable && (
                          <div className="row">
                            <select
                              aria-label={copy("Change status", "स्थिति बदलें", "स्थिती बदला")}
                              value={row.status}
                              onChange={(event) => save(event.target.value as Status, row.skill_id)}
                            >
                              {states.map((value) => (
                                <option key={value} value={value}>
                                  {STATUS[value][lang]}
                                </option>
                              ))}
                            </select>
                            <Button
                              variant="ghost"
                              className="icon-button"
                              aria-label={copy("Remove skill", "कौशल हटाएँ", "कौशल्य काढा")}
                              onClick={() => save(undefined, row.skill_id)}
                            >
                              <X size={16} />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              );
            })}
          </div>
          {editable && (
            <div className="stack">
              <label>
                {copy("Search skills", "कौशल खोजें", "कौशल्य शोधा")}
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setSelected("");
                  }}
                />
              </label>
              <div className="row skill-picker">
                <select
                  aria-label={copy("Choose a skill", "कौशल चुनें", "कौशल्य निवडा")}
                  value={selected}
                  onChange={(event) => setSelected(event.target.value)}
                >
                  <option value="">{copy("Choose a skill", "कौशल चुनें", "कौशल्य निवडा")}</option>
                  {filtered.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.labels[lang]}
                    </option>
                  ))}
                </select>
                <Button
                  disabled={!selected}
                  variant="secondary"
                  onClick={() => {
                    save("not_assessed", selected);
                    setSelected("");
                  }}
                >
                  <Plus size={16} />
                  {copy("Add", "जोड़ें", "जोडा")}
                </Button>
              </div>
            </div>
          )}
          <details open>
            <summary className="row">
              {copy("Card preview", "कार्ड का पूर्वावलोकन", "कार्डचे पूर्वदृश्य")}
              <ChevronDown size={16} />
            </summary>
            <div className="stack">
              {!approved && (
                <label>
                  {copy("Card languages", "कार्ड की भाषाएँ", "कार्डच्या भाषा")}
                  <select
                    value={languages.join(",")}
                    onChange={(event) =>
                      setLanguages(event.target.value.split(",") as [Language, Language])
                    }
                  >
                    <option value="en,mr">English + मराठी</option>
                    <option value="hi,en">हिंदी + English</option>
                    <option value="mr,hi">मराठी + हिंदी</option>
                  </select>
                </label>
              )}
              <CardView
                card={
                  approved ? record.preview : makePreview(record.preview, rows, skills, languages)
                }
                bilingual
              />
            </div>
          </details>
          {!approved && (
            <div className="row">
              {flags.length > 0 && (
                <Button
                  variant="secondary"
                  disabled={!editable}
                  onClick={() =>
                    action(async () => {
                      await persist();
                      const checked = await api<Handover>(path + "/validate", post({ languages }));
                      setData([checked, skills]);
                    })
                  }
                >
                  {copy("Recheck translation", "अनुवाद फिर जाँचें", "भाषांतर पुन्हा तपासा")}
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={!pending || busy}
                onClick={() =>
                  action(async () => {
                    await persist();
                    toast(copy("Changes saved", "बदलाव सहेजे गए", "बदल जतन झाले"));
                  })
                }
              >
                <Check size={17} />
                {copy("Save changes", "बदलाव सहेजें", "बदल जतन करा")}
              </Button>
              <Button
                disabled={!editable || !rows.length || record.needs_rerecord || flags.length > 0}
                onClick={() =>
                  action(async () => {
                    await persist();
                    try {
                      await api(path + "/approve", post({ languages }));
                    } catch (reason) {
                      await api<Handover>(path)
                        .then((snapshot) => setData([snapshot, skills]))
                        .catch(() => undefined);
                      throw reason;
                    }
                    router.push(path.replace("/handovers/", "/handover/") + "/card");
                  })
                }
              >
                <ClipboardCheck size={17} />
                {copy("Approve card", "कार्ड मंज़ूर करें", "कार्ड मंजूर करा")}
              </Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
