"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useCopy, useSettings } from "../../../components/providers";
import { Problem } from "../../../components/states";
import { Button } from "../../../components/ui/button";
import { api, post, type Child } from "../../../lib/api";

export default function NewChild() {
  const copy = useCopy();
  const { lang } = useSettings();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const consent = form.get("consent") === "on";
    form.delete("consent");
    setBusy(true);
    setError("");
    let child: Child | undefined;
    try {
      child = await api<Child>("/children", post(Object.fromEntries(form)));
      if (consent) await api(`/children/${child.id}/consent`, post({ granted: true }));
      router.push(`/children/${child.id}`);
    } catch (reason) {
      if (child) router.push(`/children/${child.id}`);
      else setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page narrow stack">
      <h1>{copy("Add a child", "बच्चा जोड़ें", "मूल जोडा")}</h1>
      <form className="panel stack" onSubmit={submit}>
        <label>
          {copy("First name", "पहला नाम", "पहिले नाव")}
          <input name="first_name" required maxLength={80} autoComplete="off" />
        </label>
        <label>
          {copy("Age band", "आयु वर्ग", "वयोगट")}
          <select name="age_band">
            <option>5–7</option>
            <option>8–10</option>
            <option>11–12</option>
            <option value="unknown">{copy("Unknown", "पता नहीं", "माहीत नाही")}</option>
          </select>
        </label>
        <label>
          {copy("Home language", "घर की भाषा", "घरची भाषा")}
          <select name="home_language" defaultValue={lang}>
            <option value="en">English</option>
            <option value="hi">हिंदी</option>
            <option value="mr">मराठी</option>
          </select>
        </label>
        <label className="demo-switch">
          <input type="checkbox" name="consent" />
          {copy(
            "The guardian agreed to learning handovers.",
            "अभिभावक ने सीखने का कार्ड बनाने की अनुमति दी है।",
            "पालकांनी अध्ययन हस्तांतरणाला संमती दिली आहे.",
          )}
        </label>
        {error && <Problem message={error} />}
        <Button disabled={busy}>
          {copy("Save child", "बच्चे की जानकारी सहेजें", "मुलाची माहिती जतन करा")}
        </Button>
      </form>
    </div>
  );
}
