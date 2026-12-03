export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const SESSION = "shiksha-session";

export type Language = "en" | "hi" | "mr";
export type Status = "independent" | "with_help" | "not_assessed";
export type Labels = Partial<Record<Language, string>>;
export type Child = {
  id: number; first_name: string; pseudonym_code: string; age_band: string;
  home_language: Language; consent_status: string; centre_id: number;
};
export type Centre = { id: number; name: string; area: string; city: string };
export type Teacher = { id: number; name: string; centre: string; centre_id: number; language_pref: Language; is_admin?: boolean };
export type HandoverSummary = { id: number; child_id: number; status: string; created_at: string };
export type Observation = {
  skill_id: string; status: Status; evidence_quote: string; confidence: number | null;
  start_ms: number | null; end_ms: number | null; source: string; validator_notes: string[];
};
export type Card = {
  first_name: string; from_centre: string; date: string | null; languages: Language[];
  groups: { status: Status; label: Labels; skills: { skill_id: string; label: Labels }[] }[];
  probes: { skill_id: string; activity: Labels }[];
  footer: Labels;
};
export type Handover = HandoverSummary & {
  transcript: string | null; trace: { step: string; passed: boolean; skill_id?: string; result?: unknown; flags?: unknown[] }[];
  needs_rerecord: boolean; has_audio: boolean; card_id: number | null; sample: string | null;
  observations: Observation[]; preview: Card; teacher_edited: boolean;
};
export type Skill = { id: string; labels: Record<Language, string>; probe_activity: Record<Language, string>; level: number; prerequisites: string[] };
export type Timeline = {
  handovers: (HandoverSummary & { from_centre: string; from_centre_id: number; skills_gained: string[] })[];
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
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const response = await fetch(API + path, { ...init, headers, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = body.detail;
    const message = typeof detail === "string" ? detail
      : Array.isArray(detail) ? detail.map(({ msg }) => msg).join(". ")
      : detail?.message ?? "The request failed. Please try again.";
    throw new Error(message);
  }
  return response;
}

export async function api<T>(path: string, init?: RequestInit, authenticated?: boolean): Promise<T> {
  const response = await request(path, init, authenticated);
  return response.status === 204 ? undefined as T : response.json();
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
  return new Intl.DateTimeFormat(language + "-IN", { dateStyle: "medium" }).format(new Date(normalized));
}
