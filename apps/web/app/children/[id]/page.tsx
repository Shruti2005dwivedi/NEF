"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Download, Mic } from "lucide-react";
import { useCopy, useSettings } from "../../../components/providers";
import { Empty, Loading, Problem } from "../../../components/states";
import { Button } from "../../../components/ui/button";
import {
  api,
  dateLabel,
  download,
  post,
  saveFile,
  type Child,
  type Skill,
  type Timeline,
} from "../../../lib/api";
import { useLoad } from "../../../lib/use-load";
import { removeChildFromDevice } from "../../../lib/queue";

export default function Profile({ params }: { params: { id: string } }) {
  const copy = useCopy();
  const { lang, toast } = useSettings();
  const router = useRouter();
  const path = "/children/" + params.id;
  const load = useCallback(
    () =>
      Promise.all([api<Child>(path), api<Timeline>(path + "/timeline"), api<Skill[]>("/skills")]),
    [path],
  );
  const { data, error, loading, retry, setData } = useLoad(load);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [replyAudio, setReplyAudio] = useState<{ id: number; url: string }>();
  useEffect(
    () => () => {
      if (replyAudio) URL.revokeObjectURL(replyAudio.url);
    },
    [replyAudio],
  );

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

  if (loading) return <Loading />;
  if (error || !data)
    return (
      <div className="page">
        <Problem message={error} retry={retry} />
      </div>
    );
  const [child, timeline, skills] = data;
  const granted = child.consent_status === "granted";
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
        <div className="row between">
          <div>
            <h1>{child.first_name}</h1>
            <p className="muted">
              {child.pseudonym_code} · {child.age_band}
            </p>
          </div>
          {granted && (
            <Button asChild>
              <Link href={`/handover/new?child=${child.id}`}>
                <Mic size={18} />
                {copy("New handover", "नया कार्ड", "नवीन हस्तांतरण")}
              </Link>
            </Button>
          )}
        </div>
      </div>
      <section className="panel stack">
        <h2>{copy("Learning journey", "सीखने का सफ़र", "अध्ययन प्रवास")}</h2>
        {!timeline.handovers.length && (
          <Empty title={copy("No handovers yet", "अभी कोई कार्ड नहीं है", "अजून हस्तांतरण नाही")} />
        )}
        <ol className="journey">
          {[...timeline.handovers].reverse().map((item) => (
            <li key={item.id}>
              <strong>{item.from_centre}</strong>
              <p className="muted">{dateLabel(item.created_at, lang)}</p>
              {item.skills_gained.length > 0 && (
                <p>
                  {copy("New independent skills", "नए स्वतंत्र कौशल", "नवीन स्वतंत्र कौशल्ये")} ·{" "}
                  {item.skills_gained
                    .map((id) => skills.find((skill) => skill.id === id)?.labels[lang] ?? id)
                    .join(", ")}
                </p>
              )}
              {item.from_centre_id === child.centre_id && (
                <Button asChild variant="ghost">
                  <Link
                    href={`/handover/${item.id}/${["approved", "shared"].includes(item.status) ? "card" : "review"}`}
                  >
                    {copy("Open handover", "कार्ड खोलें", "हस्तांतरण उघडा")}
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ol>
        {timeline.followups.length > 0 && (
          <div className="stack">
            <h3>{copy("Follow-ups", "बाद की टिप्पणियाँ", "पुढील नोंदी")}</h3>
            {timeline.followups.map((item) => (
              <div key={item.id}>
                {item.text && <p>{item.text}</p>}
                {item.has_audio &&
                  (replyAudio?.id === item.id ? (
                    <audio controls src={replyAudio.url} />
                  ) : (
                    <div>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() =>
                          action(async () => {
                            const blob = await download(path + "/followups/" + item.id + "/audio");
                            setReplyAudio({ id: item.id, url: URL.createObjectURL(blob) });
                          })
                        }
                      >
                        {copy("Load recording", "रिकॉर्डिंग खोलें", "ध्वनिमुद्रण उघडा")}
                      </Button>
                    </div>
                  ))}
                <small className="muted">{dateLabel(item.created_at, lang)}</small>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="panel stack">
        <h2>{copy("Consent and data", "अनुमति और डेटा", "संमती आणि माहिती")}</h2>
        <p>
          {granted
            ? copy(
                "Guardian consent recorded.",
                "अभिभावक की अनुमति दर्ज है।",
                "पालकांची संमती नोंदवली आहे.",
              )
            : copy(
                "Consent is required before recording or sharing a handover.",
                "कार्ड रिकॉर्ड या साझा करने से पहले अनुमति चाहिए।",
                "नोंद करण्यापूर्वी किंवा हस्तांतरण शेअर करण्यापूर्वी संमती आवश्यक आहे.",
              )}
        </p>
        <div className="row">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              action(async () => {
                const updated = await api<Child>(path + "/consent", post({ granted: !granted }));
                if (granted) await removeChildFromDevice(child.id).catch(() => undefined);
                setData([updated, timeline, skills]);
                toast(copy("Consent updated", "अनुमति बदली गई", "संमती अद्ययावत केली"));
              })
            }
          >
            {granted
              ? copy("Withdraw consent", "अनुमति वापस लें", "संमती मागे घ्या")
              : copy("Record guardian consent", "अभिभावक की अनुमति दर्ज करें", "पालकांची संमती नोंदवा")}
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              action(async () => {
                const value = await api<unknown>(path + "/export");
                saveFile(
                  new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
                  child.pseudonym_code + ".json",
                );
              })
            }
          >
            <Download size={17} />
            {copy("Export data", "डेटा डाउनलोड करें", "माहिती डाउनलोड करा")}
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => setDeleting(true)}>
            {copy("Delete child and data", "बच्चे का डेटा मिटाएँ", "मुलाची माहिती हटवा")}
          </Button>
        </div>
        {deleting && (
          <div className="notice stack" role="alert">
            <p>
              {copy(
                "Permanently erase this child’s records and deactivate all shared cards?",
                "बच्चे की जानकारी हमेशा के लिए मिटाएँ और साझा कार्ड बंद करें?",
                "मुलाची माहिती कायमची हटवायची आणि शेअर केलेली कार्डे बंद करायची?",
              )}
            </p>
            <div className="row">
              <Button
                variant="danger"
                disabled={busy}
                onClick={() =>
                  action(async () => {
                    await api(path, { method: "DELETE" });
                    await removeChildFromDevice(child.id).catch(() => undefined);
                    router.push("/dashboard");
                  })
                }
              >
                {copy("Confirm deletion", "मिटाने की पुष्टि करें", "हटवण्याची खात्री करा")}
              </Button>
              <Button variant="secondary" onClick={() => setDeleting(false)}>
                {copy("Cancel", "रद्द करें", "रद्द करा")}
              </Button>
            </div>
          </div>
        )}
        {actionError && <Problem message={actionError} />}
      </section>
    </div>
  );
}
