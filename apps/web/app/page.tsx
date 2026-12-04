"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Circle,
  CircleHelp,
  ClipboardCheck,
  Mic,
  ScanLine,
  Share2,
  AudioLines,
  Languages,
  Compass,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { useCopy, useSettings } from "../components/providers";
import { useDemoLogin } from "../components/shell";
import { Button } from "../components/ui/button";

export default function Home() {
  const copy = useCopy();
  const { lang, setLang } = useSettings();
  const login = useDemoLogin();
  const reduceMotion = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"send" | "receive">("send");
  const steps = [
    [
      Mic,
      copy("Record", "रिकॉर्ड करें", "ध्वनिमुद्रण करा"),
      copy(
        "Say what you’ve observed in a short voice note.",
        "छोटे वॉइस नोट में अपने अवलोकन बताएँ।",
        "थोडक्यात ध्वनिमुद्रण करून निरीक्षणे सांगा.",
      ),
    ],
    [
      ClipboardCheck,
      copy("Review", "जाँचें", "तपासा"),
      copy(
        "Check each skill against the words you spoke.",
        "हर कौशल को अपने बोले गए शब्दों से मिलाएँ।",
        "तुमच्या शब्दांशी प्रत्येक कौशल्य पडताळा.",
      ),
    ],
    [
      Share2,
      copy("Share", "साझा करें", "शेअर करा"),
      copy(
        "Approve a bilingual card and share a QR or code.",
        "द्विभाषी कार्ड मंज़ूर कर QR या कोड साझा करें।",
        "द्विभाषिक कार्ड मंजूर करून QR किंवा कोड शेअर करा.",
      ),
    ],
    [
      ScanLine,
      copy("Start here", "यहाँ से शुरू करें", "इथून सुरू करा"),
      copy(
        "The next teacher opens the card and tries an activity.",
        "अगले शिक्षक कार्ड खोलकर गतिविधि आज़माते हैं।",
        "पुढील शिक्षक कार्ड उघडून कृती करून पाहतात.",
      ),
    ],
  ] as const;
  return (
    <div className="page landing">
      <section className="hero">
        <div className="hero-content stack">
          <a href="#how-it-works" className="hero-jump">
            <Compass size={16} />
            {copy("See how it works", "देखें यह कैसे काम करता है", "हे कसे चालते ते पाहा")}
          </a>
          <h1>
            {copy("Every move can keep", "हर बदलाव में", "स्थलांतर झाले तरी")}{" "}
            <span>{copy("learning going.", "सीखना जारी रहे।", "शिकणे सुरू राहो.")}</span>
          </h1>
          <p className="hero-copy muted">
            {copy(
              "Turn a short teacher voice note into a bilingual learning card that follows a child between centres.",
              "शिक्षक के छोटे वॉइस नोट से एक द्विभाषी कार्ड बनाएँ, जो नए केंद्र में बच्चे के साथ जाए।",
              "शिक्षकांच्या छोट्या ध्वनिमुद्रणातून द्विभाषिक कार्ड तयार करा, जे मुलासोबत नव्या केंद्रात जाईल.",
            )}
          </p>
          <div className="row">
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await login();
                setBusy(false);
              }}
            >
              {busy
                ? copy("Opening demo…", "डेमो खुल रहा है…", "डेमो उघडत आहे…")
                : copy("Try demo", "डेमो देखें", "डेमो वापरा")}{" "}
              <ArrowRight size={17} />
            </Button>
            <Button asChild variant="secondary">
              <Link href="/scan">
                <ScanLine size={17} />
                {copy("Open a card", "कार्ड खोलें", "कार्ड उघडा")}
              </Link>
            </Button>
          </div>
          <div
            className="hero-languages"
            role="group"
            aria-label={copy("Read this page in", "यह पेज इस भाषा में पढ़ें", "हे पान या भाषेत वाचा")}
          >
            <Languages size={17} aria-hidden="true" />
            {(
              [
                ["en", "English"],
                ["hi", "हिन्दी"],
                ["mr", "मराठी"],
              ] as const
            ).map(([code, name]) => (
              <button
                key={code}
                lang={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="hero-art">
          <div className="preview-toolbar">
            <span>{copy("Explore the handover", "कार्ड की झलक", "हस्तांतरण पाहा")}</span>
            <div
              className="preview-tabs"
              role="group"
              aria-label={copy("Preview view", "पूर्वावलोकन चुनें", "पूर्वदृश्य निवडा")}
            >
              <button type="button" aria-pressed={view === "send"} onClick={() => setView("send")}>
                {copy("Sending", "भेजना", "पाठवणे")}
              </button>
              <button
                type="button"
                aria-pressed={view === "receive"}
                onClick={() => setView("receive")}
              >
                {copy("Receiving", "पाना", "स्वीकारणे")}
              </button>
            </div>
          </div>
          <div className="panel hero-card stack">
            <div className="preview-meta">
              <div className="step-icon">
                {view === "send" ? <ClipboardCheck size={22} /> : <Compass size={22} />}
              </div>
              <span>{copy("Sample card", "नमूना कार्ड", "नमुना कार्ड")}</span>
            </div>
            <div>
              <h2>
                {view === "send"
                  ? copy("Learning handover", "सीखने का कार्ड", "अध्ययन हस्तांतरण")
                  : copy("Start here", "यहाँ से शुरू करें", "इथून सुरू करा")}
              </h2>
              <p className="muted">Meera · Udaan Learning Centre</p>
            </div>
            <div className="status-chip" data-state="independent">
              <Check size={18} />
              {copy("Counts objects on her own", "अपने आप वस्तुएँ गिनती है", "स्वतः वस्तू मोजते")}
            </div>
            <div className="status-chip" data-state="with_help">
              <CircleHelp size={18} />
              {copy("Addition with help", "मदद से जोड़", "मदतीने बेरीज")}
            </div>
            <div className="status-chip" data-state="not_assessed">
              <Circle size={18} />
              {copy(
                "Subtraction not tried yet",
                "घटाव अभी नहीं आज़माया",
                "वजाबाकी अजून करून पाहिली नाही",
              )}
            </div>
            {view === "receive" && (
              <div className="preview-activity">
                <strong>{copy("Try together", "साथ में आज़माएँ", "एकत्र करून पाहा")}</strong>
                <p>
                  {copy(
                    "Set out five objects and invite the learner to count them.",
                    "पाँच वस्तुएँ रखें और बच्चे को उन्हें गिनने दें।",
                    "पाच वस्तू मांडा आणि मुलाला त्या मोजायला सांगा.",
                  )}
                </p>
              </div>
            )}
          </div>
          <div className="preview-foot">
            {view === "send" ? <AudioLines size={18} /> : <ShieldCheck size={18} />}
            {view === "send"
              ? copy(
                  "Voice or text → reviewed card",
                  "आवाज़ या लिखित नोट → जाँचा हुआ कार्ड",
                  "ध्वनी किंवा मजकूर → तपासलेले कार्ड",
                )
              : copy(
                  "Reviewed by a teacher before sharing",
                  "साझा करने से पहले शिक्षक ने जाँचा",
                  "शेअर करण्यापूर्वी शिक्षकांनी तपासले",
                )}
          </div>
        </div>
      </section>
      <section className="panel stat impact-strip">
        <strong>55%</strong>
        <div>
          <p>
            {copy(
              "of the 5,515 children in Door Step School Pune’s construction-site programme moved in 2023–24.",
              "पुणे के डोर स्टेप स्कूल के निर्माण-स्थल कार्यक्रम में शामिल 5,515 बच्चों में से इतने बच्चों ने 2023–24 में जगह बदली।",
              "पुण्यातील डोअर स्टेप स्कूलच्या बांधकामस्थळ कार्यक्रमातील ५,५१५ मुलांपैकी इतक्या मुलांचे २०२३–२४ मध्ये स्थलांतर झाले.",
            )}
          </p>
          <a href="https://doorstepschool.org/wp-content/uploads/2024/11/The-Society-for-Door-Step-School-Annual-Report-2023-24.pdf#page=50">
            Door Step School · 2023–24 annual report
          </a>
        </div>
      </section>
      <section className="stack journey-section" id="how-it-works">
        <h2>{copy("How it works", "यह कैसे काम करता है", "हे कसे चालते")}</h2>
        <div className="steps">
          {steps.map(([Icon, title, text], index) => (
            <motion.article
              key={title}
              className="panel stack"
              initial={reduceMotion ? false : { y: 12 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: reduceMotion ? 0 : index * 0.1 }}
            >
              <div className="step-icon">
                <Icon size={22} />
              </div>
              <h3>{title}</h3>
              <p className="muted">{text}</p>
            </motion.article>
          ))}
        </div>
      </section>
    </div>
  );
}
