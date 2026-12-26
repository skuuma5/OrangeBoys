const CACHE_VERSION = "orangeboys-static-v1";
const OFFLINE_URL = "/offline";
const PRECACHE_ASSETS = [
  OFFLINE_URL,
  "/OrangeBoys-Logo-removebg.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

const NEVER_CACHE_PREFIXES = [
  "/api/",
  "/admin",
  "/login",
  "/signup",
  "/profile",
  "/history",
  "/watchlist",
  "/forgot-password",
  "/reset-password",
];

const STREAM_EXT_RE = /\.(m3u8|m3u|ts|m4s|mp4|webm|aac|mp3|vtt|srt|key)(\?|$)/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;
  if (request.headers.has("range")) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const { pathname } = url;

  // Never cache auth, private APIs, admin, user pages, or video/subtitle streams
  if (
    NEVER_CACHE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(prefix)
    ) ||
    STREAM_EXT_RE.test(pathname)
  ) {
    return;
  }

  // Navigation requests: always network-first so pages & auth stay fresh; offline fallback if disconnected
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(OFFLINE_URL);
        return (
          cached ||
          new Response("Offline", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      })
    );
    return;
  }

  // Immutable Next.js build static assets: cache-first
  if (pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Public brand icons & manifest: stale-while-revalidate
  if (
    pathname.startsWith("/icons/") ||
    pathname === "/OrangeBoys-Logo-removebg.png" ||
    pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches
                .open(CACHE_VERSION)
                .then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});
