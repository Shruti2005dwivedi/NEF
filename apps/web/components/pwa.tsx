"use client";

import { useEffect } from "react";
import { syncQueue, syncSession } from "../lib/queue";

export function Pwa() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const receive = (event: MessageEvent) => {
      if (event.data?.type === "queue-changed") window.dispatchEvent(new Event("shiksha-queue"));
    };
    const sessionChanged = () => {
      void syncSession().catch(() => undefined);
    };
    const online = () => {
      void syncQueue().catch(() => undefined);
    };
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    sessionChanged();
    window.addEventListener("shiksha-session", sessionChanged);
    window.addEventListener("online", online);
    navigator.serviceWorker.addEventListener("message", receive);
    return () => {
      window.removeEventListener("shiksha-session", sessionChanged);
      window.removeEventListener("online", online);
      navigator.serviceWorker.removeEventListener("message", receive);
    };
  }, []);
  return null;
}
