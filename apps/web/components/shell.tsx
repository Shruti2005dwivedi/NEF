"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Moon, ScanLine, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api, getToken, post, setToken, type Language, type Session } from "../lib/api";
import { useCopy, useSettings } from "./providers";
import { Button } from "./ui/button";
import { Assistant } from "./assistant";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Shiksha Setu">
      <span className="brand-mark">
        <BookOpen size={20} aria-hidden="true" />
      </span>
      <span>
        Shiksha <span className="brand-accent">Setu</span>
      </span>
    </Link>
  );
}

export function useDemoLogin() {
  const router = useRouter();
  const { setDemo, toast } = useSettings();
  return async () => {
    try {
      const result = await api<Session>(
        "/auth/login",
        post({
          email: "demo@shikshasetu.test",
          password: "learning-demo",
        }),
        false,
      );
      setToken(result.access_token);
      setDemo(true);
      router.push("/dashboard");
    } catch (error) {
      toast((error as Error).message);
    }
  };
}

export function Shell({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(false);
  const [openingDemo, setOpeningDemo] = useState(false);
  const { lang, setLang, dark, setDark, demo, setDemo } = useSettings();
  const copy = useCopy();
  const router = useRouter();
  const loginDemo = useDemoLogin();

  useEffect(() => {
    const sync = () => setSignedIn(Boolean(getToken()));
    sync();
    window.addEventListener("shiksha-session", sync);
    return () => window.removeEventListener("shiksha-session", sync);
  }, []);

  return (
    <>
      <a href="#content" className="skip-link">
        {copy("Skip to content", "सामग्री पर जाएँ", "मजकुराकडे जा")}
      </a>
      <header className="header">
        <div className="header-inner">
          <Brand />
          <nav aria-label={copy("Main navigation", "मुख्य नेविगेशन", "मुख्य नेव्हिगेशन")}>
            {signedIn && (
              <Link className="header-link" href="/dashboard">
                {copy("Dashboard", "डैशबोर्ड", "डॅशबोर्ड")}
              </Link>
            )}
            <Link className="header-link" href="/scan">
              <ScanLine size={17} aria-hidden="true" />
              {copy("Open a card", "कार्ड खोलें", "कार्ड उघडा")}
            </Link>
          </nav>
          <div className="header-controls">
            <label className="demo-switch">
              <input
                type="checkbox"
                checked={demo}
                disabled={openingDemo}
                onChange={async (event) => {
                  if (event.target.checked) {
                    setOpeningDemo(true);
                    await loginDemo();
                    setOpeningDemo(false);
                  } else {
                    setDemo(false);
                    setToken(null);
                    router.push("/");
                  }
                }}
              />
              {copy("Demo mode", "डेमो मोड", "डेमो मोड")}
            </label>
            <select
              aria-label={copy("Language", "भाषा", "भाषा")}
              value={lang}
              onChange={(event) => setLang(event.target.value as Language)}
            >
              <option value="en" lang="en">
                English
              </option>
              <option value="hi" lang="hi">
                हिन्दी
              </option>
              <option value="mr" lang="mr">
                मराठी
              </option>
            </select>
            <Button
              variant="ghost"
              className="icon-button"
              aria-label={dark ? "Light theme" : "Dark theme"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </Button>
            {signedIn ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setDemo(false);
                  setToken(null);
                  router.push("/");
                }}
              >
                {copy("Sign out", "साइन आउट", "बाहेर पडा")}
              </Button>
            ) : (
              <Button asChild variant="secondary">
                <Link href="/login">{copy("Sign in", "साइन इन", "साइन इन")}</Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <main id="content">{children}</main>
      <footer className="footer">
        <Brand />
        <Link href="/privacy">{copy("Privacy", "गोपनीयता", "गोपनीयता")}</Link>
      </footer>
      <Assistant />
    </>
  );
}
