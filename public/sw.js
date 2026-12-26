// Network first, so updates arrive; the saved copy is used offline.
const CACHE_PREFIX = "lantern-";
const CACHE = `${CACHE_PREFIX}3`;
const BUILT_FILES = ["./", "lantern.js", "lantern.css", "manifest.webmanifest", "icon.png", "lantern.webp"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(saveAllFiles());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([deleteOlderCaches(), self.clients.claim()]));
});

self.addEventListener("fetch", (event) => {
  const { method, url } = event.request;
  const isOwnFile = method === "GET" && new URL(url).origin === location.origin;
  if (isOwnFile) event.respondWith(fetchOrUseSavedCopy(event));
});

async function saveAllFiles() {
  const list = await fetch("assets/list.json");
  const picturesAndSounds = list.ok ? await list.json() : [];
  const cache = await caches.open(CACHE);
  await cache.addAll([...BUILT_FILES, ...picturesAndSounds]);
}

// Other apps on the same address have caches too, so only this game's own are deleted.
async function deleteOlderCaches() {
  const names = await caches.keys();
  const older = names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE);
  await Promise.all(older.map((name) => caches.delete(name)));
}

async function fetchOrUseSavedCopy(event) {
  try {
    const response = await fetch(event.request);
    if (response.ok) event.waitUntil(save(event.request, response.clone()));
    return response;
  } catch {
    return caches.match(event.request, { ignoreSearch: true, ignoreVary: true });
  }
}

async function save(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
}
