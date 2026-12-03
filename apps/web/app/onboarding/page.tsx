"use client";

import Link from "next/link";
import { useCallback } from "react";
import { useCopy, useSettings } from "../../components/providers";
import { Loading, Problem } from "../../components/states";
import { Button } from "../../components/ui/button";
import { api, type Teacher, type Language } from "../../lib/api";
import { useLoad } from "../../lib/use-load";

export default function Onboarding() {
  const copy = useCopy();
  const { lang, setLang } = useSettings();
  const load = useCallback(() => api<Teacher>("/me"), []);
  const { data, error, loading, retry } = useLoad(load);
  if (loading) return <Loading />;
  return (
    <div className="page narrow stack">
      <h1>{copy("Set up your workspace", "अपनी कार्यस्थली सेट करें", "तुमचे कार्यक्षेत्र तयार करा")}</h1>
      {error && <Problem message={error} retry={retry} />}
      {data && (
        <div className="panel stack">
          <label>
            {copy("Your centre", "आपका केंद्र", "तुमचे केंद्र")}
            <select defaultValue={data.centre_id}>
              <option value={data.centre_id}>{data.centre}</option>
            </select>
          </label>
          <label>
            {copy("Display language", "प्रदर्शन की भाषा", "दर्शविण्याची भाषा")}
            <select value={lang} onChange={(event) => setLang(event.target.value as Language)}>
              <option value="en">English</option>
              <option value="hi">हिंदी</option>
              <option value="mr">मराठी</option>
            </select>
          </label>
          <p>
            {copy(
              "Ask the guardian before recording or sharing a note. Explain who can open the card and when its link expires.",
              "नोट रिकॉर्ड या साझा करने से पहले अभिभावक से अनुमति लें। समझाएँ कि कार्ड कौन खोल सकता है और लिंक कब समाप्त होगा।",
              "नोंद करण्यापूर्वी किंवा ती शेअर करण्यापूर्वी पालकांची संमती घ्या. कार्ड कोण उघडू शकते आणि लिंक कधी संपेल ते सांगा.",
            )}
          </p>
          <Button asChild>
            <Link href="/dashboard">
              {copy("Continue to dashboard", "डैशबोर्ड पर जाएँ", "डॅशबोर्डवर जा")}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
