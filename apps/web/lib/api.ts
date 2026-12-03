export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const SESSION = "shiksha-session";

import type { components } from "./openapi";

type Schemas = components["schemas"];
export type Language = Schemas["ChildOut"]["home_language"];
export type Status = Schemas["ObservationOut"]["status"];
export type Labels = Partial<Record<Language, string>>;
export type Child = Schemas["ChildOut"];
export type Centre = Schemas["CentreOut"];
export type Teacher = Schemas["TeacherOut"];
export type HandoverSummary = Schemas["HandoverSummary"];
export type Observation = Schemas["ObservationOut"];
export type Card = Schemas["CardOut"];
export type Handover = Schemas["HandoverOut"];
export type Skill = Schemas["SkillOut"];
export type Share = Schemas["SharedOut"];
export type Session = Schemas["SessionOut"];

export type Timeline = {
  handovers: (HandoverSummary & {
    from_centre: string;
    from_centre_id: number;
    skills_gained: string[];
  })[];
  followups: { id: number; text: string | null; created_at: string; has_audio: boolean }[];
};

export function getToken() {
  return typeof window === "undefined" ? null : localStorage.getItem(SESSION);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(SESSION, token);
  else localStorage.removeItem(SESSION);
  window.dispatchEvent(new Event("shiksha-session"));
}

async function request(path: string, init: RequestInit = {}, authenticated = true) {
  const headers = new Headers(init.headers);
  const token = authenticated ? getToken() : null;
  if (token) headers.set("Authorization", "Bearer " + token);
  if (init.body && !(init.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  const response = await fetch(API + path, { ...init, headers, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = body.detail;
    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map(({ msg }) => msg).join(". ")
          : (detail?.message ?? "The request failed. Please try again.");
    throw new Error(message);
  }
  return response;
}

export async function api<T>(
  path: string,
  init?: RequestInit,
  authenticated?: boolean,
): Promise<T> {
  const response = await request(path, init, authenticated);
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function download(path: string) {
  return (await request(path)).blob();
}

export function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function post(body?: unknown): RequestInit {
  return { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) };
}

export function dateLabel(value: string, language: Language) {
  const normalized = /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + "Z";
  return new Intl.DateTimeFormat(language + "-IN", { dateStyle: "medium" }).format(
    new Date(normalized),
  );
}
