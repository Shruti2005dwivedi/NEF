import { openDB, type DBSchema } from "idb";
import { api, getToken, post, type Child, type Handover, type Teacher } from "./api";

export type QueuedNote = {
  id: string; owner: number; childId: number; hint: string;
  audio?: Blob; text?: string; sample?: string;
};

interface OfflineDB extends DBSchema {
  notes: { key: string; value: QueuedNote; indexes: { owner: number } };
  roster: { key: number; value: Child[] };
}

function db() {
  return openDB<OfflineDB>("shiksha-offline", 1, {
    upgrade(database) {
      database.createObjectStore("notes", { keyPath: "id" }).createIndex("owner", "owner");
      database.createObjectStore("roster");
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
  return await (await db()).get("roster", owner) ?? [];
}

export async function queueNote(note: QueuedNote) {
  await (await db()).put("notes", note);
  window.dispatchEvent(new Event("shiksha-queue"));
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
  if (note.audio) {
    const format = note.audio.type.split(";")[0].split("/")[1] || "webm";
    data.set("audio", note.audio, "recording." + (format === "mp4" ? "m4a" : format));
  }
  if (note.text) data.set("text", note.text);
  if (note.sample) data.set("sample", note.sample);
  return api<Handover>("/handovers", { method: "POST", body: data });
}

export async function finishNote(note: QueuedNote) {
  const result = await sendNote(note);
  await (await db()).delete("notes", note.id);
  window.dispatchEvent(new Event("shiksha-queue"));
  if (result.status === "draft") {
    try { return await api<Handover>(`/handovers/${result.id}/process`, post()); }
    catch { return result; }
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
  })().finally(() => { syncing = null; });
  return syncing;
}
