"use client";

import { useEffect, useState } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { queuedNotes, syncQueue } from "../lib/queue";
import { useCopy, useSettings } from "./providers";
import { Button } from "./ui/button";

export function QueueStatus() {
  const copy = useCopy();
  const { toast } = useSettings();
  const [count, setCount] = useState(0);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const read = () => {
      setOnline(navigator.onLine);
      queuedNotes()
        .then((items) => setCount(items.length))
        .catch(() => setCount(0));
    };
    const sync = () => {
      read();
      syncQueue().catch(() => undefined);
    };
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", read);
    window.addEventListener("shiksha-queue", read);
    window.addEventListener("shiksha-session", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", read);
      window.removeEventListener("shiksha-queue", read);
      window.removeEventListener("shiksha-session", sync);
    };
  }, []);

  if (online && !count) return null;
  return (
    <div className="row notice" role="status">
      <CloudOff size={17} />
      {!online && <span>{copy("Offline", "ऑफ़लाइन", "ऑफलाइन")}</span>}
      {count > 0 && (
        <span>
          {count} {copy("waiting to sync", "सिंक होना बाकी", "सिंक होणे बाकी")}
        </span>
      )}
      {online && count > 0 && (
        <Button
          disabled={busy}
          variant="secondary"
          onClick={async () => {
            setBusy(true);
            try {
              await syncQueue();
              const remaining = await queuedNotes();
              toast(
                remaining.length
                  ? copy(
                      "Some notes are still queued",
                      "कुछ नोट अभी बाकी हैं",
                      "काही नोंदी अजून बाकी आहेत",
                    )
                  : copy("Notes synced", "नोट सिंक हो गए", "नोंदी सिंक झाल्या"),
              );
            } catch (error) {
              toast((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <RefreshCw size={15} />
          {copy("Sync now", "अभी सिंक करें", "आता सिंक करा")}
        </Button>
      )}
    </div>
  );
}
