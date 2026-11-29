/* App-shell cache only: never cache map tiles, SPARQL, Overpass, or other APIs.

   Network first, cache as the offline fallback. The old cache-first strategy
   showed returning visitors the previous version for a whole extra visit after
   every deploy. index.html links app.js / style.css / config.js with ?v=N, so
   bump VERSION here and in index.html together on each release. */
const VERSION = "16";
const CACHE = "vestige-shell-v" + VERSION;
const SHELL = [
  "./",
  "./index.html",
  "./style.css?v=" + VERSION,
  "./app.js?v=" + VERSION,
  "./config.js?v=" + VERSION,
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      /* cache: "reload" skips the browser's HTTP cache so a new release never
         gets filled with files from the previous one. */
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || (req.mode === "navigate" ? caches.match("./index.html") : undefined))
      )
  );
});
