import { openDB, type DBSchema } from "idb";
import { API, api, getToken, post, type Child, type Handover, type Teacher } from "./api";

export type QueuedNote = {
  id: string;
  owner: number;
  childId: number;
  hint: string;
  startedAt?: string;
  audio?: Blob;
  text?: string;
  sample?: string;
};

interface OfflineDB extends DBSchema {
  notes: { key: string; value: QueuedNote; indexes: { owner: number } };
  roster: { key: number; value: Child[] };
  session: { key: "active"; value: { api: string; token: string; owner: number } };
}

function db() {
  return openDB<OfflineDB>("shiksha-offline", 2, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore("notes", { keyPath: "id" }).createIndex("owner", "owner");
        database.createObjectStore("roster");
      }
      database.createObjectStore("session");
    },
  });
}

export function principal() {
  const token = getToken();
  if (!token) return 0;
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return Number(JSON.parse(atob(payload)).sub) || 0;
  } catch {
    return 0;
  }
}

export async function cacheRoster(owner: number, children: Child[]) {
  await (await db()).put("roster", children, owner);
}

export async function cachedRoster(owner: number) {
  return (await (await db()).get("roster", owner)) ?? [];
}

export async function removeChildFromDevice(childId: number) {
  const owner = principal();
  const database = await db();
  const transaction = database.transaction(["notes", "roster"], "readwrite");
  const notes = await transaction.objectStore("notes").index("owner").getAll(owner);
  for (const note of notes.filter((item) => item.childId === childId)) {
    await transaction.objectStore("notes").delete(note.id);
  }
  const roster = transaction.objectStore("roster");
  const children = (await roster.get(owner)) ?? [];
  await roster.put(
    children.filter((child) => child.id !== childId),
    owner,
  );
  await transaction.done;
  window.dispatchEvent(new Event("shiksha-queue"));
}

export async function queueNote(note: QueuedNote) {
  await (await db()).put("notes", note);
  window.dispatchEvent(new Event("shiksha-queue"));
}

export async function syncSession() {
  const database = await db();
  const token = getToken();
  const owner = principal();
  if (token && owner) await database.put("session", { api: API, token, owner }, "active");
  else await database.delete("session", "active");
}

export async function requestBackgroundSync() {
  if (!("serviceWorker" in navigator)) return;
  await syncSession();
  const registration = (await navigator.serviceWorker.getRegistration()) as
    | (ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } })
    | undefined;
  await registration?.sync?.register("shiksha-handovers");
}

export async function queuedNotes() {
  const database = await db();
  return await database.getAllFromIndex("notes", "owner", principal());
}

export async function sendNote(note: QueuedNote) {
  const data = new FormData();
  data.set("child_id", String(note.childId));
  data.set("hint", note.hint);
  data.set("submission_key", note.id);
  if (note.startedAt) data.set("recording_started_at", note.startedAt);
  if (note.audio) {
    const format = note.audio.type.split(";")[0].split("/")[1] || "webm";
    data.set("audio", note.audio, "recording." + (format === "mp4" ? "m4a" : format));
  }
  if (note.text) data.set("text", note.text);
  if (note.sample) data.set("sample", note.sample);
  return api<Handover>("/handovers", { method: "POST", body: data });
}

export async function finishNote(note: QueuedNote, onProgress?: (stage: string) => void) {
  const result = await sendNote(note);
  await (await db()).delete("notes", note.id);
  window.dispatchEvent(new Event("shiksha-queue"));
  if (result.status === "draft") {
    const path = `/handovers/${result.id}`;
    onProgress?.("asr");
    let active = true;
    const timer = onProgress
      ? window.setInterval(async () => {
          try {
            const update = await api<Handover>(path);
            const step = update.trace.at(-1)?.step;
            if (active && step) onProgress(step);
          } catch {
            // The processing request remains the source of truth.
          }
        }, 850)
      : undefined;
    try {
      return await api<Handover>(path + "/process", post());
    } catch {
      return result;
    } finally {
      active = false;
      window.clearInterval(timer);
    }
  }
  return result;
}

let syncing: Promise<void> | null = null;
export function syncQueue() {
  if (syncing) return syncing;
  syncing = (async () => {
    if (!navigator.onLine || !getToken()) return;
    const notes = await queuedNotes();
    if (!notes.length) return;
    const actor = await api<Teacher>("/me");
    for (const note of notes) {
      if (note.owner !== actor.id || principal() !== actor.id) continue;
      try {
        await finishNote(note);
      } catch {
        // Preserve this note and continue with other independent submissions.
      }
    }
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}
