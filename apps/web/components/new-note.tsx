"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileAudio, Mic, Pencil } from "lucide-react";
import { api, type Child } from "../lib/api";
import {
  cachedRoster,
  cacheRoster,
  finishNote,
  principal,
  queueNote,
  requestBackgroundSync,
} from "../lib/queue";
import { useLoad } from "../lib/use-load";
import { useCopy, useSettings } from "./providers";
import { Loading, Problem, SignInRequired } from "./states";
import { Button } from "./ui/button";
import { VoiceRecorder } from "./voice-recorder";
import { QueueStatus } from "./queue-status";

export const SAMPLES = [
  { file: "marathi.webm", en: "Marathi", hi: "मराठी", mr: "मराठी" },
  { file: "hindi.webm", en: "Hindi", hi: "हिंदी", mr: "हिंदी" },
  { file: "mixed.webm", en: "Mixed language", hi: "मिश्रित भाषा", mr: "मिश्र भाषा" },
];

export function NewNote() {
  const copy = useCopy();
  const { demo, lang, toast } = useSettings();
  const router = useRouter();
  const params = useSearchParams();
  const [childId, setChildId] = useState(params.get("child") ?? "");
  const [mode, setMode] = useState<"audio" | "text">("audio");
  const [text, setText] = useState("");
  const [audio, setAudio] = useState<Blob>();
  const [sample, setSample] = useState("");
  const [hint, setHint] = useState("auto");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const submissionKey = useRef("");
  const recordingStarted = useRef("");
  const load = useCallback(async () => {
    const owner = principal();
    if (!owner) return [];
    if (!navigator.onLine) return cachedRoster(owner);
    try {
      const children = await api<Child[]>("/children");
      await cacheRoster(owner, children).catch(() => undefined);
      return children;
    } catch (reason) {
      const children = await cachedRoster(owner).catch(() => []);
      if (children.length) return children;
      throw reason;
    }
  }, []);
  const { data, error: loadError, loading, retry } = useLoad(load);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      submissionKey.current ||= crypto.randomUUID();
      const note = {
        id: submissionKey.current,
        owner: principal(),
        childId: Number(childId),
        hint,
        startedAt: !sample && mode === "audio" ? recordingStarted.current : undefined,
        sample: sample || undefined,
        audio: !sample && mode === "audio" ? audio : undefined,
        text: !sample && mode === "text" ? text.trim() : undefined,
      };
      await queueNote(note);
      if (navigator.onLine) {
        try {
          const handover = await finishNote(note, setStage);
          router.push(`/handover/${handover.id}/review`);
          return;
        } catch (reason) {
          if (navigator.onLine) throw reason;
        }
      }
      void requestBackgroundSync().catch(() => undefined);
      toast(
        copy(
          "Note saved on this device. It will sync when online.",
          "नोट इस डिवाइस पर सहेजा गया। ऑनलाइन होने पर सिंक होगा।",
          "नोंद या उपकरणावर जतन झाली. ऑनलाइन झाल्यावर सिंक होईल.",
        ),
      );
      window.location.assign("/dashboard");
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
      setStage("");
    }
  }

  if (loading) return <Loading />;
  if (!principal())
    return (
      <div className="page">
        <SignInRequired />
      </div>
    );
  if (loadError)
    return (
      <div className="page">
        <Problem message={loadError} retry={retry} />
      </div>
    );
  const children = data?.filter((child) => child.consent_status === "granted") ?? [];
  const validChild = children.some((child) => String(child.id) === childId);
  return (
    <div className="page narrow stack">
      <h1>{copy("New handover", "नया कार्ड", "नवीन हस्तांतरण")}</h1>
      <QueueStatus />
      <p className="muted">
        {copy(
          "Say what the child does alone, what they do with help, and what you haven’t tried yet.",
          "बताएँ कि बच्चा अपने आप क्या करता है, किसमें मदद चाहिए और आपने अभी क्या नहीं आज़माया है।",
          "मूल स्वतः काय करते, कशासाठी मदत लागते आणि काय अजून करून पाहिले नाही ते सांगा.",
        )}
      </p>
      <form className="panel stack" onSubmit={submit}>
        <div className="two">
          <label>
            {copy(
              "Child with guardian consent",
              "अभिभावक की अनुमति वाला बच्चा",
              "पालकांची संमती असलेले मूल",
            )}
            <select required value={childId} onChange={(event) => setChildId(event.target.value)}>
              <option value="">{copy("Choose child", "बच्चा चुनें", "मूल निवडा")}</option>
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.first_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {copy("Note language", "नोट की भाषा", "नोंदीची भाषा")}
            <select value={hint} onChange={(event) => setHint(event.target.value)}>
              <option value="auto">
                {copy("Detect automatically", "अपने आप पहचानें", "आपोआप ओळखा")}
              </option>
              <option value="mr">मराठी</option>
              <option value="hi">हिंदी</option>
              <option value="en">English</option>
              <option value="mixed">{copy("Mixed language", "मिश्रित भाषा", "मिश्र भाषा")}</option>
            </select>
          </label>
        </div>
        <div className="row">
          <Button
            type="button"
            variant={mode === "audio" && !sample ? "primary" : "secondary"}
            onClick={() => {
              setMode("audio");
              setSample("");
            }}
          >
            <Mic size={17} />
            {copy("Voice note", "वॉइस नोट", "ध्वनी नोंद")}
          </Button>
          <Button
            type="button"
            variant={mode === "text" && !sample ? "primary" : "secondary"}
            onClick={() => {
              setMode("text");
              setSample("");
            }}
          >
            <Pencil size={16} />
            {copy("Type instead", "लिखें", "टाइप करा")}
          </Button>
        </div>
        {sample ? (
          <p className="notice">
            {copy("Selected sample", "चुना गया नमूना", "निवडलेला नमुना")} ·{" "}
            {SAMPLES.find((item) => item.file === sample)?.[lang]}
          </p>
        ) : mode === "audio" ? (
          <VoiceRecorder
            audio={audio}
            onChange={setAudio}
            maxSeconds={90}
            onStart={() => {
              recordingStarted.current = new Date().toISOString();
            }}
          />
        ) : (
          <label>
            {copy("Teacher note", "शिक्षक का नोट", "शिक्षकांची नोंद")}
            <textarea
              value={text}
              maxLength={6000}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
        )}
        {demo && (
          <div className="stack">
            <h3>
              {copy("Use sample voice note", "नमूना वॉइस नोट इस्तेमाल करें", "नमुना ध्वनी नोंद वापरा")}
            </h3>
            <div className="row">
              {SAMPLES.map((item) => (
                <Button
                  key={item.file}
                  type="button"
                  aria-pressed={sample === item.file}
                  variant={sample === item.file ? "primary" : "secondary"}
                  onClick={() => setSample(item.file)}
                >
                  <FileAudio size={17} />
                  {item[lang]}
                </Button>
              ))}
            </div>
          </div>
        )}
        {error && <Problem message={error} />}
        {stage && (
          <p role="status" className="notice">
            {stage === "asr"
              ? copy(
                  "Transcribing the note…",
                  "नोट की प्रतिलिपि बन रही है…",
                  "नोंदीचा मजकूर तयार होत आहे…",
                )
              : stage === "extraction"
                ? copy(
                    "Checking extracted skills…",
                    "निकाले गए कौशल जाँच रहे हैं…",
                    "निवडलेली कौशल्ये तपासत आहोत…",
                  )
                : copy(
                    "Checking the card languages…",
                    "कार्ड की भाषाएँ जाँच रहे हैं…",
                    "कार्डच्या भाषा तपासत आहोत…",
                  )}
          </p>
        )}
        <Button
          disabled={busy || !validChild || !(sample || (mode === "audio" ? audio : text.trim()))}
        >
          {busy
            ? copy("Saving note…", "नोट सहेजा जा रहा है…", "नोंद जतन होत आहे…")
            : copy("Save and review", "सहेजें और जाँचें", "जतन करा आणि तपासा")}
        </Button>
      </form>
    </div>
  );
}
