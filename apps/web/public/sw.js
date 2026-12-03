const SHELL = "shiksha-shell-v3";
const ROUTES = new Set(["/", "/login", "/dashboard", "/handover/new", "/scan", "/privacy"]);
const SYNC = "shiksha-handovers";

async function installShell() {
  const cache = await caches.open(SHELL);
  await Promise.all(
    [...ROUTES].map(async (route) => {
      const response = await fetch(route, { cache: "reload" });
      if (!response.ok) return;
      const html = await response.clone().text();
      const paths = [
        ...new Set(
          html.match(/\/_next\/static\/[\w.%[\]\-/]+\.(?:js|css|woff2)(?:\?[\w=&.-]+)?/g) ?? [],
        ),
      ];
      await cache.put(route, response);
      await Promise.all(
        paths.map(async (path) => {
          const asset = await fetch(path);
          if (asset.ok) await cache.put(path, asset);
        }),
      );
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(installShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((key) => key.startsWith("shiksha-shell-") && key !== SHELL)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && ROUTES.has(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL);
        try {
          const response = await fetch(request);
          if (response.ok) await cache.put(url.pathname, response.clone());
          return response;
        } catch {
          return (await cache.match(url.pathname)) ?? Response.error();
        }
      })(),
    );
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL);
        const stored =
          (await cache.match(request)) ?? (await cache.match(request, { ignoreSearch: true }));
        if (stored) return stored;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      })(),
    );
  }
});

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("shiksha-offline", 2);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (event.oldVersion < 1) {
        db.createObjectStore("notes", { keyPath: "id" }).createIndex("owner", "owner");
        db.createObjectStore("roster");
      }
      db.createObjectStore("session");
    };
  });
}

function databaseRequest(db, store, method, ...args) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, method === "delete" ? "readwrite" : "readonly");
    const request = transaction.objectStore(store)[method](...args);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function flushQueue() {
  const db = await openDatabase();
  try {
    const session = await databaseRequest(db, "session", "get", "active");
    if (!session) return;
    const notes = (await databaseRequest(db, "notes", "getAll")).filter(
      (note) => note.owner === session.owner,
    );
    let failed = false;
    for (const note of notes) {
      const current = await databaseRequest(db, "session", "get", "active");
      if (current?.token !== session.token) return;
      const headers = { Authorization: "Bearer " + session.token };
      const form = new FormData();
      form.set("child_id", String(note.childId));
      form.set("hint", note.hint);
      form.set("submission_key", note.id);
      if (note.startedAt) form.set("recording_started_at", note.startedAt);
      if (note.text) form.set("text", note.text);
      if (note.sample) form.set("sample", note.sample);
      if (note.audio)
        form.set(
          "audio",
          note.audio,
          note.audio.type.includes("mp4") ? "recording.m4a" : "recording.webm",
        );
      try {
        const response = await fetch(session.api + "/handovers", {
          method: "POST",
          headers,
          body: form,
        });
        if (response.status === 401) return;
        if (!response.ok) {
          failed = true;
          continue;
        }
        const handover = await response.json();
        await databaseRequest(db, "notes", "delete", note.id);
        if (handover.status === "draft") {
          await fetch(session.api + "/handovers/" + handover.id + "/process", {
            method: "POST",
            headers,
          });
        }
      } catch {
        failed = true;
      }
    }
    for (const client of await self.clients.matchAll())
      client.postMessage({ type: "queue-changed" });
    if (failed) throw new Error("Some notes remain queued.");
  } finally {
    db.close();
  }
}

self.addEventListener("sync", (event) => {
  if (event.tag === SYNC) event.waitUntil(flushQueue());
});
