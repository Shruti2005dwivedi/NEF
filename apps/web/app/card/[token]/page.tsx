"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Mic, Volume2, VolumeX } from "lucide-react";
import { CardView, localized } from "../../../components/card-view";
import { useCopy, useSettings } from "../../../components/providers";
import { Loading, Problem } from "../../../components/states";
import { Button } from "../../../components/ui/button";
import { VoiceRecorder } from "../../../components/voice-recorder";
import { api, getToken, post, type Card, type Language } from "../../../lib/api";
import { useLoad } from "../../../lib/use-load";

export default function Receiver({ params }: { params: { token: string } }) {
  const copy = useCopy();
  const { lang, toast } = useSettings();
  const router = useRouter();
  const path = "/public/card/" + encodeURIComponent(params.token);
  const load = useCallback(() => api<Card>(path, undefined, false), [path]);
  const { data, error, loading, retry } = useLoad(load);
  const [acknowledged, setAcknowledged] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voice, setVoice] = useState(false);
  const [audio, setAudio] = useState<Blob>();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [childCode, setChildCode] = useState("");
  const [cardLanguage, setCardLanguage] = useState<Language | "both">();

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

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
      <div className="page narrow stack">
        <h1>{copy("Card unavailable", "कार्ड उपलब्ध नहीं है", "कार्ड उपलब्ध नाही")}</h1>
        <Problem message={error} retry={retry} />
        <div>
          <Button asChild>
            <Link href="/scan">{copy("Open another card", "दूसरा कार्ड खोलें", "दुसरे कार्ड उघडा")}</Link>
          </Button>
        </div>
      </div>
    );
  const card = data;
  const defaultLanguage = card.languages.includes(lang) ? lang : card.languages[0];
  const selected =
    cardLanguage === "both" || (cardLanguage && card.languages.includes(cardLanguage))
      ? cardLanguage
      : defaultLanguage;

  function readCard() {
    if (!window.speechSynthesis) {
      toast(
        copy(
          "Read aloud is unavailable on this device.",
          "इस डिवाइस पर पढ़कर सुनाना उपलब्ध नहीं है।",
          "या उपकरणावर मोठ्याने वाचता येत नाही.",
        ),
      );
      return;
    }
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const language = selected === "both" ? defaultLanguage : selected;
    const text = [
      card.first_name,
      card.from_centre,
      ...card.groups.flatMap((group) =>
        group.skills.length
          ? [
              localized(group.label, language),
              ...group.skills.map((skill) => localized(skill.label, language)),
            ]
          : [],
      ),
      ...card.probes.map((probe) => localized(probe.activity, language)),
      localized(card.footer, language),
    ].join(". ");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language + "-IN";
    const voices = window.speechSynthesis.getVoices();
    const matching = voices.find((item) => item.lang.toLowerCase().startsWith(language));
    if (matching) utterance.voice = matching;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function followUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action(async () => {
      if (voice && audio) {
        const form = new FormData();
        form.set("audio", audio, audio.type.includes("mp4") ? "reply.m4a" : "reply.webm");
        await api(path + "/followups/audio", { method: "POST", body: form }, false);
        setAudio(undefined);
      } else {
        await api(path + "/followups", post({ text: note.trim() }), false);
        setNote("");
      }
      toast(
        copy(
          "Follow-up added to the learning journey",
          "अगली टिप्पणी सीखने के सफ़र में जोड़ दी गई",
          "पुढील नोंद अध्ययन प्रवासात जोडली",
        ),
      );
    });
  }

  return (
    <div className="page narrow stack-lg">
      <div className="row between">
        <h1>{copy("Start here", "यहाँ से शुरू करें", "इथून सुरू करा")}</h1>
        <Button variant="secondary" onClick={readCard}>
          {speaking ? <VolumeX size={18} /> : <Volume2 size={18} />}
          {speaking
            ? copy("Stop reading", "पढ़ना बंद करें", "वाचन थांबवा")
            : copy("Read aloud", "पढ़कर सुनाएँ", "मोठ्याने वाचा")}
        </Button>
      </div>
      <div className="card-language-control">
        <label htmlFor="card-language">
          {copy("Card language", "कार्ड की भाषा", "कार्डची भाषा")}
        </label>
        <select
          id="card-language"
          value={selected}
          onChange={(event) => {
            window.speechSynthesis?.cancel();
            setSpeaking(false);
            setCardLanguage(event.target.value as Language | "both");
          }}
        >
          {card.languages.map((language) => (
            <option lang={language} key={language} value={language}>
              {{ en: "English", hi: "हिन्दी", mr: "मराठी" }[language]}
            </option>
          ))}
          {card.languages.length > 1 && (
            <option value="both">{copy("Both languages", "दोनों भाषाएँ", "दोन्ही भाषा")}</option>
          )}
        </select>
      </div>
      <CardView
        card={card}
        bilingual={selected === "both"}
        language={selected === "both" ? defaultLanguage : selected}
      />
      <div className="stack">
        {actionError && <Problem message={actionError} />}
        <div>
          <Button
            disabled={busy || acknowledged}
            onClick={() =>
              action(async () => {
                await api(path + "/acknowledge", post(), false);
                setAcknowledged(true);
              })
            }
          >
            <Check size={18} />
            {acknowledged
              ? copy("Marked as used", "इस्तेमाल दर्ज है", "वापर नोंदवला")
              : copy("I used this", "मैंने इसका उपयोग किया", "मी हे वापरले")}
          </Button>
        </div>
      </div>
      <form className="panel stack" onSubmit={followUp}>
        <h2>{copy("Send a follow-up", "अपनी टिप्पणी भेजें", "पुढील नोंद पाठवा")}</h2>
        <div className="row">
          <Button
            type="button"
            variant={voice ? "secondary" : "primary"}
            onClick={() => setVoice(false)}
          >
            {copy("Write a note", "नोट लिखें", "नोंद लिहा")}
          </Button>
          <Button
            type="button"
            variant={voice ? "primary" : "secondary"}
            onClick={() => setVoice(true)}
          >
            <Mic size={17} />
            {copy("Record 15 seconds", "15 सेकंड रिकॉर्ड करें", "१५ सेकंद ध्वनिमुद्रण करा")}
          </Button>
        </div>
        {voice ? (
          <VoiceRecorder maxSeconds={15} audio={audio} onChange={setAudio} />
        ) : (
          <label>
            {copy("What did you observe?", "आपने क्या देखा?", "तुमचे निरीक्षण काय?")}
            <textarea
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        )}
        <Button type="submit" disabled={busy || (voice ? !audio : !note.trim())}>
          {copy("Send follow-up", "टिप्पणी भेजें", "नोंद पाठवा")}
        </Button>
      </form>
      {getToken() && (
        <section className="panel">
          <details>
            <summary>
              {copy("Receive at my centre", "अपने केंद्र में दर्ज करें", "माझ्या केंद्रात स्वीकारा")}
            </summary>
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                void action(async () => {
                  const result = await api<{ child_id: number }>(path + "/receive", {
                    method: "POST",
                    headers: { "X-Child-Code": childCode.trim() },
                  });
                  router.push("/children/" + result.child_id);
                });
              }}
            >
              <label>
                {copy(
                  "Child code from the sending teacher",
                  "भेजने वाले शिक्षक का दिया बच्चा कोड",
                  "पाठवणाऱ्या शिक्षकांकडचा मुलाचा कोड",
                )}
                <input
                  value={childCode}
                  required
                  minLength={6}
                  maxLength={16}
                  pattern="[A-Za-z0-9]+"
                  onChange={(event) => setChildCode(event.target.value)}
                />
              </label>
              <Button disabled={busy}>
                {copy(
                  "Confirm receiving centre",
                  "प्राप्तकर्ता केंद्र की पुष्टि करें",
                  "स्वीकारणारे केंद्र निश्चित करा",
                )}
              </Button>
            </form>
          </details>
        </section>
      )}
    </div>
  );
}
