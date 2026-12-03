"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, ScanLine, X } from "lucide-react";
import type { Html5Qrcode } from "html5-qrcode";
import { useCopy } from "../../components/providers";
import { Problem } from "../../components/states";
import { Button } from "../../components/ui/button";
import { api, type Centre } from "../../lib/api";

function credentialOf(value: string) {
  const text = value.trim();
  if (/^[A-Z0-9]{6}$/i.test(text)) return text.toUpperCase();
  try {
    const url = new URL(text);
    const candidate = url.pathname.match(/^\/card\/([A-Za-z0-9_.-]{6,600})\/?$/);
    return candidate?.[1];
  } catch {
    return undefined;
  }
}

export default function Scan() {
  const copy = useCopy();
  const router = useRouter();
  const instance = useRef<Html5Qrcode>();
  const mounted = useRef(true);
  const [camera, setCamera] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [centres, setCentres] = useState<Centre[]>([]);
  const [lookup, setLookup] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (instance.current?.isScanning) void instance.current.stop().catch(() => undefined);
    };
  }, []);

  function open(value: string) {
    const credential = credentialOf(value);
    if (!credential) {
      setError(
        copy(
          "Enter a six-character code or scan a Shiksha Setu card.",
          "छह अक्षरों का कोड भरें या शिक्षा सेतु कार्ड स्कैन करें।",
          "सहा अक्षरांचा कोड टाका किंवा शिक्षा सेतू कार्ड स्कॅन करा.",
        ),
      );
      return;
    }
    router.push("/card/" + encodeURIComponent(credential));
  }

  async function start() {
    setCamera(true);
    setError("");
    setBusy(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (!mounted.current) return;
      const scanner = new Html5Qrcode("qr-camera");
      instance.current = scanner;
      let opening = false;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 8, qrbox: 220 },
        (value) => {
          if (opening) return;
          if (credentialOf(value) && scanner.isScanning) {
            opening = true;
            void scanner
              .stop()
              .then(() => open(value))
              .catch(() => {
                opening = false;
              });
          } else {
            open(value);
          }
        },
        () => undefined,
      );
      if (!mounted.current && scanner.isScanning) await scanner.stop();
    } catch {
      if (mounted.current) {
        setCamera(false);
        setError(
          copy(
            "The camera could not start. You can enter the card code.",
            "कैमरा शुरू नहीं हुआ। आप कार्ड का कोड लिख सकते हैं।",
            "कॅमेरा सुरू झाला नाही. कार्ड कोड टाकता येईल.",
          ),
        );
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const query = new URLSearchParams({
      pseudonym: String(form.get("pseudonym")),
      centre: String(form.get("centre")),
    });
    setError("");
    setBusy(true);
    try {
      open((await api<{ code: string }>("/lookup?" + query, undefined, false)).code);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page narrow stack-lg">
      <h1>{copy("Open a learning card", "सीखने का कार्ड खोलें", "अध्ययन कार्ड उघडा")}</h1>
      {error && <Problem message={error} />}
      <section className="panel stack">
        <h2>{copy("Scan a QR code", "QR कोड स्कैन करें", "QR कोड स्कॅन करा")}</h2>
        <div id="qr-camera" hidden={!camera} />
        {camera ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={async () => {
              await instance.current?.stop().catch(() => undefined);
              setCamera(false);
            }}
          >
            <X size={17} />
            {copy("Close camera", "कैमरा बंद करें", "कॅमेरा बंद करा")}
          </Button>
        ) : (
          <Button disabled={busy} onClick={start}>
            <Camera size={17} />
            {copy("Start camera", "कैमरा शुरू करें", "कॅमेरा सुरू करा")}
          </Button>
        )}
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            open(code);
          }}
        >
          <label>
            {copy("Six-character card code", "छह अक्षरों का कार्ड कोड", "सहा अक्षरांचा कार्ड कोड")}
            <input
              value={code}
              required
              minLength={6}
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
          </label>
          <Button type="submit">
            <ScanLine size={17} />
            {copy("Open card", "कार्ड खोलें", "कार्ड उघडा")}
          </Button>
        </form>
      </section>
      <section className="panel stack">
        <h2>{copy("Lost the card?", "कार्ड खो गया?", "कार्ड हरवले?")}</h2>
        {!lookup && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                setCentres(await api<Centre[]>("/centres", undefined, false));
                setLookup(true);
              } catch (reason) {
                setError((reason as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {copy("Find a card", "कार्ड खोजें", "कार्ड शोधा")}
          </Button>
        )}
        {lookup && (
          <form className="stack" onSubmit={find}>
            <label>
              {copy("Child code", "बच्चे का कोड", "मुलाचा कोड")}
              <input name="pseudonym" required minLength={6} maxLength={16} />
            </label>
            <label>
              {copy("Sending centre", "भेजने वाला केंद्र", "पाठवणारे केंद्र")}
              <select name="centre" required>
                <option value="">{copy("Choose centre", "केंद्र चुनें", "केंद्र निवडा")}</option>
                {centres.map((centre) => (
                  <option key={centre.id} value={centre.id}>
                    {centre.name} · {centre.city}
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={busy} type="submit">
              {copy("Find card", "कार्ड खोजें", "कार्ड शोधा")}
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}
