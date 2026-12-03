"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Language } from "../lib/api";

type Context = {
  lang: Language;
  setLang: (lang: Language) => void;
  demo: boolean;
  setDemo: (value: boolean) => void;
  dark: boolean;
  setDark: (value: boolean) => void;
  toast: (message: string) => void;
};
const Settings = createContext<Context | null>(null);

export function Providers({ children }: { children: ReactNode }) {
  const [lang, changeLang] = useState<Language>("en");
  const [demo, changeDemo] = useState(false);
  const [dark, changeDark] = useState(false);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const locale = localStorage.getItem("shiksha-lang");
    if (locale === "en" || locale === "hi" || locale === "mr") changeLang(locale);
    changeDemo(localStorage.getItem("shiksha-demo") === "true");
    changeDark(localStorage.getItem("shiksha-dark") === "true");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("shiksha-lang", lang);
    localStorage.setItem("shiksha-demo", String(demo));
    localStorage.setItem("shiksha-dark", String(dark));
  }, [ready, lang, demo, dark]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [message]);

  const toast = useCallback((value: string) => setMessage(value), []);
  return (
    <Settings.Provider
      value={{
        lang,
        setLang: changeLang,
        demo,
        setDemo: changeDemo,
        dark,
        setDark: changeDark,
        toast,
      }}
    >
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {message && <div className="toast">{message}</div>}
      </div>
    </Settings.Provider>
  );
}

export function useSettings() {
  const context = useContext(Settings);
  if (!context) throw new Error("Settings provider is missing");
  return context;
}

export function useCopy() {
  const { lang } = useSettings();
  return (en: string, hi: string, mr: string) => ({ en, hi, mr })[lang];
}
