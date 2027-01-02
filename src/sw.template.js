/* פתיחה בלי אינטרנט. קודם הרשת, כדי שגרסה חדשה תופיע בפתיחה; העותק השמור משמש כשאין רשת או כשהיא איטית.
   הקובץ נבנה ב-vite.config.ts, שממלא את הגרסה ואת רשימת הקבצים. */
const PREFIX = "noa-shell-";
const SHELL = PREFIX + "__VERSION__";
const LIBS = "noa-libs";
const FILES = __FILES__;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  // רק עותקים ישנים של האפליקציה הזו. באותה כתובת יושבות גם אפליקציות אחרות
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const keep = (cache, key, res) => {
  if (res.ok || res.type === "opaque") {
    const copy = res.clone();
    caches
      .open(cache)
      .then((c) => c.put(key, copy))
      .catch(() => {});
  }
  return res;
};
const openPage = async (req) => {
  const saved = await caches.open(SHELL).then((c) => c.match("./"));
  const fresh = fetch(req.url, { cache: "no-cache" }).then((res) => keep(SHELL, "./", res));
  if (!saved) return fresh;
  const slow = new Promise((r) => setTimeout(() => r(saved), 4000));
  return Promise.race([fresh.then((res) => (res.ok ? res : saved)).catch(() => saved), slow]);
};
const savedFirst = async (req, cache) => (await caches.match(req)) || keep(cache, req, await fetch(req));

// "שיתוף" של קובץ מוואטסאפ לאפליקציה. הקובץ נשמר בטלפון, והאפליקציה נפתחת ומכניסה אותו (App.tsx, SHARED)
const saveShared = (files) =>
  new Promise((resolve, reject) => {
    const open = indexedDB.open("bizmanage-files", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("files", "readwrite");
      files.forEach((file, i) => tx.objectStore("files").put(file, `shared-${Date.now()}-${i}`));
      tx.oncomplete = () => resolve(open.result.close());
      tx.onabort = tx.onerror = () => reject(tx.error);
    };
  });
const receiveShared = async (req) => {
  let state = "1";
  try {
    const files = (await req.formData()).getAll("files").filter((f) => f instanceof File && f.size > 0);
    if (files.length === 0) throw new Error("empty");
    await saveShared(files);
  } catch {
    state = "failed";
  }
  return Response.redirect(`${self.registration.scope}?shared=${state}`, 303);
};

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.href === `${self.registration.scope}share-target`) return e.respondWith(receiveShared(req));
  if (req.method !== "GET" || url.pathname.endsWith("/version.json")) return;
  if (url.origin === location.origin) {
    if (!url.href.startsWith(self.registration.scope)) return;
    e.respondWith(req.mode === "navigate" ? openPage(req) : savedFirst(req, url.pathname.includes("/ocr/") ? LIBS : SHELL));
  } else if (/^(fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com)$/.test(url.hostname)) {
    e.respondWith(savedFirst(req, LIBS));
  }
});
