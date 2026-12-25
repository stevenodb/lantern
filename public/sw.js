// Network first, so updates arrive; the cached copy is used offline.
const CACHE = "lantern-3";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    fetch("assets/list.json")
      .then((r) => r.json())
      .then((files) =>
        caches
          .open(CACHE)
          .then((c) =>
            c.addAll(["./", "lantern.js", "lantern.css", "manifest.webmanifest", "icon.png", ...files]),
          ),
      ),
  );
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const c = r.clone();
          e.waitUntil(caches.open(CACHE).then((x) => x.put(e.request, c)));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true, ignoreVary: true })),
  );
});
