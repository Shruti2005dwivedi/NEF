"use client";

import Link from "next/link";
import { Bot, BookOpen, Send, X, ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { findTopic, topics, type AssistantMode, type Topic } from "../lib/assistant";
import { useCopy } from "./providers";
import { Button } from "./ui/button";

type Exchange = { question: string; topic?: Topic };
const modes = ["workflow", "classroom"] as const;

export function Assistant() {
  const copy = useCopy();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AssistantMode>("workflow");
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<Record<AssistantMode, Exchange[]>>({
    workflow: [],
    classroom: [],
  });
  const launcher = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);

  const dismiss = useCallback(() => {
    setOpen(false);
    launcher.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) dismiss();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dismiss, open]);
  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [history, mode, open]);

  function ask(question: string, topic = findTopic(mode, question)) {
    if (!question.trim()) return;
    // Store only the selected topic. Free-form messages are never retained or sent.
    const label = topic ? copy(...topic.name) : copy("Other question", "अन्य सवाल", "इतर प्रश्न");
    setHistory((previous) => ({
      ...previous,
      [mode]: [...previous[mode].slice(-9), { question: label, topic }],
    }));
    setInput("");
  }

  const names = {
    workflow: copy("Workflow guide", "कार्यप्रवाह गाइड", "कार्यप्रवाह मार्गदर्शक"),
    classroom: copy("Classroom coach", "कक्षा मार्गदर्शक", "वर्ग मार्गदर्शक"),
  };

  return (
    <aside className="assistant-widget">
      {open && (
        <section
          className="assistant-box"
          aria-labelledby="assistant-title"
          id="assistant-panel"
        >
          <header className="assistant-head">
            <Bot size={22} aria-hidden="true" />
            <div>
              <h2 id="assistant-title">{copy("Shiksha Assist", "शिक्षा सहायता", "शिक्षा सहाय्य")}</h2>
              <p>
                {copy(
                  "Handover support for teachers",
                  "शिक्षकों के लिए कार्ड सहायता",
                  "शिक्षकांसाठी हस्तांतरण मदत",
                )}
              </p>
            </div>
            <Button
              ref={close}
              variant="ghost"
              className="icon-button"
              type="button"
              aria-label={copy("Close assistant", "सहायक बंद करें", "सहाय्यक बंद करा")}
              onClick={dismiss}
            >
              <X size={20} />
            </Button>
          </header>
          <div
            className="assistant-modes"
            role="group"
            aria-label={copy("Choose an assistant", "सहायक चुनें", "सहाय्यक निवडा")}
          >
            {modes.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === mode}
                onClick={() => {
                  setMode(value);
                  setInput("");
                }}
              >
                {value === "workflow" ? <Bot size={16} /> : <BookOpen size={16} />}
                {names[value]}
              </button>
            ))}
          </div>
          <div className="assistant-feed" role="log" aria-live="polite" ref={body}>
            {!history[mode].length && (
              <p className="assistant-answer">
                {mode === "workflow"
                  ? copy(
                      "Ask me about recording, sharing, opening a card, or consent.",
                      "रिकॉर्डिंग, कार्ड साझा करना, कार्ड खोलना या सहमति के बारे में पूछें।",
                      "नोंद करणे, कार्ड शेअर करणे, कार्ड उघडणे किंवा संमती याबद्दल विचारा.",
                    )
                  : copy(
                      "Ask for a first-day activity, a sample observation, or an explanation of card statuses.",
                      "पहले दिन की गतिविधि, अवलोकन का उदाहरण या कार्ड की स्थितियों के बारे में पूछें।",
                      "पहिल्या दिवसाची कृती, निरीक्षणाचे उदाहरण किंवा कार्डवरील स्थिती याबद्दल विचारा.",
                    )}
              </p>
            )}
            {history[mode].map(({ question, topic }, index) => (
              <div className="assistant-exchange" key={index}>
                <p className="assistant-question">{topic ? copy(...topic.name) : question}</p>
                <div className="assistant-answer">
                  <p>
                    {topic
                      ? copy(...topic.answer)
                      : copy(
                          "I couldn’t match that question to a guide. Try one of the suggested topics.",
                          "इस सवाल के लिए कोई गाइड नहीं मिली। सुझाया गया विषय आज़माएँ।",
                          "या प्रश्नाशी जुळणारे मार्गदर्शन सापडले नाही. सुचवलेला विषय निवडा.",
                        )}
                  </p>
                  {topic?.link && (
                    <Link href={topic.link} onClick={() => setOpen(false)}>
                      {copy("Open page", "पेज खोलें", "पान उघडा")} <ArrowUpRight size={14} />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="assistant-input">
            <div className="assistant-topics">
              {topics[mode].map((topic) => (
                <button
                  type="button"
                  key={topic.name[0]}
                  onClick={() => ask(copy(...topic.name), topic)}
                >
                  {copy(...topic.name)}
                </button>
              ))}
            </div>
            <form
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                ask(input);
              }}
            >
              <input
                value={input}
                maxLength={160}
                onChange={(event) => setInput(event.target.value)}
                aria-label={copy("Ask a question", "सवाल पूछें", "प्रश्न विचारा")}
                placeholder={copy("Ask a question", "सवाल पूछें", "प्रश्न विचारा")}
              />
              <Button
                type="submit"
                className="icon-button"
                disabled={!input.trim()}
                aria-label={copy("Send question", "सवाल भेजें", "प्रश्न पाठवा")}
              >
                <Send size={18} />
              </Button>
            </form>
            <p>
              {copy(
                "Use general questions. Leave out learner details.",
                "सामान्य सवाल पूछें। बच्चे की जानकारी न लिखें।",
                "सर्वसाधारण प्रश्न विचारा. मुलाची माहिती लिहू नका.",
              )}
            </p>
          </div>
        </section>
      )}
      <Button
        ref={launcher}
        className="assistant-launcher"
        type="button"
        aria-expanded={open}
        aria-controls={open ? "assistant-panel" : undefined}
        onClick={() => (open ? dismiss() : setOpen(true))}
      >
        <Bot size={21} />
        {copy("Ask Shiksha", "शिक्षा से पूछें", "शिक्षाला विचारा")}
      </Button>
    </aside>
  );
}
