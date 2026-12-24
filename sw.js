/* Coffee Gazette service worker — offline-first app shell.
   Bump CACHE_NAME whenever app.js, index.html, or vendor files change. */
const CACHE_NAME = "coffee-gazette-v4.5.2";
const APP_SHELL = [
  "./",
  "./index.html",
  "./assistant-inbox-core.js?v=1",
  "./assistant-inbox.js?v=1",
  "./assistant-inbox.css?v=1",
  "./app.js?v=4.5.2",
  "./auto-backup.js",
  "./manifest.webmanifest",
  "./vendor/react.production.min.js",
  "./vendor/react-dom.production.min.js",
  "./vendor/xlsx.full.min.js",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("coffee-gazette-") && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  // Tokens and delivery traffic must never enter the app cache.
  if (new URL(req.url).origin !== self.location.origin && !/fonts\.g(static|oogleapis)\.com$/.test(new URL(req.url).hostname)) return;
  if (new URL(req.url).pathname.includes("/inbox/") || new URL(req.url).pathname.endsWith("/delivery-key.json")) return;

  // Navigations: network-first so a normal reload picks up new versions,
  // falling back to the cached shell when offline.
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      let response;
      try {
        response = await fetch(req);
        if (response.ok) {
          // Keep the last healthy shell if storage is unavailable or full.
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("./index.html", response.clone());
          } catch (e) {}
          return response;
        }
      } catch (e) {}
      // HTTP errors are failures too: never replace a working offline shell
      // with a server error page. Limit this lookup to this app's active cache.
      try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match("./index.html");
        if (cached) return cached;
      } catch (e) {}
      return response || Response.error();
    })());
    return;
  }

  // Everything else (app assets, fonts): cache-first with background refresh.
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});


