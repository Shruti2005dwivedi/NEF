"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, post, setToken, type Session } from "../../lib/api";
import { useCopy } from "../../components/providers";
import { useDemoLogin } from "../../components/shell";
import { Problem } from "../../components/states";
import { Button } from "../../components/ui/button";

export default function Login() {
  const copy = useCopy();
  const router = useRouter();
  const demo = useDemoLogin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await api<Session>("/auth/login", post(Object.fromEntries(form)), false);
      setToken(result.access_token);
      router.push("/onboarding");
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page narrow stack">
      <h1>{copy("Teacher sign-in", "शिक्षक साइन इन", "शिक्षक साइन इन")}</h1>
      <form className="panel stack" onSubmit={submit}>
        <label>
          {copy("Email", "ईमेल", "ईमेल")}
          <input name="email" type="email" required autoComplete="username" />
        </label>
        <label>
          {copy("Password", "पासवर्ड", "पासवर्ड")}
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        {error && <Problem message={error} />}
        <Button disabled={busy} type="submit">
          {copy("Sign in", "साइन इन", "साइन इन")}
        </Button>
        <Button
          disabled={busy}
          type="button"
          variant="secondary"
          onClick={async () => {
            setBusy(true);
            await demo();
            setBusy(false);
          }}
        >
          {copy("Try demo", "डेमो देखें", "डेमो वापरा")}
        </Button>
      </form>
      <Button asChild variant="ghost">
        <Link href="/scan">{copy("Open a shared card", "साझा कार्ड खोलें", "शेअर केलेले कार्ड उघडा")}</Link>
      </Button>
    </div>
  );
}
