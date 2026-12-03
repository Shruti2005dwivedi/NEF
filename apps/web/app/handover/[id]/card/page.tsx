"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowLeft, Download, Link2, Printer, Share2 } from "lucide-react";
import { CardView } from "../../../../components/card-view";
import { useCopy, useSettings } from "../../../../components/providers";
import { Loading, Problem } from "../../../../components/states";
import { Button } from "../../../../components/ui/button";
import {
  api,
  dateLabel,
  download,
  post,
  saveFile,
  type Handover,
  type Share,
} from "../../../../lib/api";
import { useLoad } from "../../../../lib/use-load";

export default function ApprovedCard({ params }: { params: { id: string } }) {
  const copy = useCopy();
  const { lang, toast } = useSettings();
  const load = useCallback(async (): Promise<[Handover, Share | null]> => {
    const handover = await api<Handover>("/handovers/" + params.id);
    const share = handover.card_id
      ? await api<Share | null>(`/cards/${handover.card_id}/share`)
      : null;
    return [handover, share];
  }, [params.id]);
  const { data, error, loading, retry, setData } = useLoad(load);
  const [days, setDays] = useState(1);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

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
      <div className="page">
        <Problem message={error} retry={retry} />
      </div>
    );
  const [record, share] = data;
  const review = `/handover/${record.id}/review`;
  if (!record.card_id)
    return (
      <div className="page stack">
        <Problem
          message={copy(
            "This handover needs teacher approval.",
            "इस कार्ड को शिक्षक की मंज़ूरी चाहिए।",
            "या हस्तांतरणासाठी शिक्षकांची मंजुरी आवश्यक आहे.",
          )}
        />
        <div>
          <Button asChild>
            <Link href={review}>{copy("Open review", "समीक्षा खोलें", "आढावा उघडा")}</Link>
          </Button>
        </div>
      </div>
    );
  const path = "/cards/" + record.card_id;

  return (
    <div className="page stack-lg print-page">
      <div className="stack no-print">
        <div>
          <Button asChild variant="ghost">
            <Link href={review}>
              <ArrowLeft size={17} />
              {copy("Review", "समीक्षा", "आढावा")}
            </Link>
          </Button>
        </div>
        <h1>{copy("Approved learning card", "मंज़ूर सीखने का कार्ड", "मंजूर अध्ययन कार्ड")}</h1>
        <div className="row">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              action(async () => saveFile(await download(path + "/pdf"), "learning-card.pdf"))
            }
          >
            <Download size={17} />
            {copy("Download PDF", "PDF डाउनलोड करें", "PDF डाउनलोड करा")}
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer size={17} />
            {copy("Print", "प्रिंट करें", "प्रिंट करा")}
          </Button>
        </div>
        {actionError && <Problem message={actionError} />}
      </div>
      <div className="two">
        <CardView card={record.preview} bilingual />
        <section className="panel stack share-panel">
          <h2 className="no-print">{copy("Share the card", "कार्ड साझा करें", "कार्ड शेअर करा")}</h2>
          <div className="stack no-print">
            <label>
              {copy("Link expires after", "लिंक की अवधि", "लिंकची मुदत")}
              <select value={days} onChange={(event) => setDays(Number(event.target.value))}>
                <option value={1}>{copy("1 day", "1 दिन", "१ दिवस")}</option>
                <option value={3}>{copy("3 days", "3 दिन", "३ दिवस")}</option>
                <option value={7}>{copy("7 days", "7 दिन", "७ दिवस")}</option>
              </select>
            </label>
            <Button
              disabled={busy}
              onClick={() =>
                action(async () => {
                  const issued = await api<Share>(path + "/share", post({ days }));
                  setData([record, issued]);
                })
              }
            >
              <Share2 size={17} />
              {share
                ? copy("Replace link", "नया लिंक बनाएँ", "नवीन लिंक तयार करा")
                : copy("Create share link", "साझा लिंक बनाएँ", "शेअर लिंक तयार करा")}
            </Button>
          </div>
          {share && (
            <div className="stack">
              {/* A locally generated data URL carries the access credential. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                width={180}
                height={180}
                className="share-qr"
                src={`data:image/png;base64,${share.qr_png}`}
                alt={copy(
                  "Scan to open or hear the learning card",
                  "कार्ड खोलने या सुनने के लिए स्कैन करें",
                  "कार्ड उघडण्यासाठी किंवा ऐकण्यासाठी स्कॅन करा",
                )}
              />
              <div>
                <p>{copy("Card code", "कार्ड कोड", "कार्ड कोड")}</p>
                <strong className="share-code">{share.code}</strong>
                <p className="muted">
                  {copy("Expires", "समाप्ति", "मुदत")} · {dateLabel(share.expires_at, lang)}
                </p>
              </div>
              <div className="row no-print">
                <Button
                  variant="secondary"
                  onClick={() =>
                    action(async () => {
                      await navigator.clipboard.writeText(share.url);
                      toast(copy("Link copied", "लिंक कॉपी किया गया", "लिंक कॉपी झाली"));
                    })
                  }
                >
                  <Link2 size={17} />
                  {copy("Copy link", "लिंक कॉपी करें", "लिंक कॉपी करा")}
                </Button>
                <Button asChild variant="secondary">
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={`https://wa.me/?text=${encodeURIComponent(share.url)}`}
                  >
                    WhatsApp
                  </a>
                </Button>
                <Button asChild variant="ghost">
                  <a target="_blank" rel="noreferrer" href={share.url}>
                    {copy("Open shared link", "साझा लिंक खोलें", "शेअर लिंक उघडा")}
                  </a>
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      await api(path + "/revoke", post());
                      setData([record, null]);
                      toast(copy("Share link revoked", "लिंक बंद किया गया", "शेअर लिंक रद्द झाली"));
                    })
                  }
                >
                  {copy("Revoke link", "लिंक बंद करें", "लिंक रद्द करा")}
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
