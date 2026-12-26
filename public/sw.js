// Saved copy first, because an unreachable server can keep a request waiting for minutes.
// Every use also refreshes that copy, so an update shows the next time the game is opened.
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
  if (isOwnFile) event.respondWith(useSavedCopyOrFetch(event));
});

async function saveAllFiles() {
  const picturesAndSounds = await listPicturesAndSounds();
  const cache = await caches.open(CACHE);
  await cache.addAll([...BUILT_FILES, ...picturesAndSounds]);
}

// Only a 404 means there are none. Any other error has to stop the update, or it would replace a complete copy.
async function listPicturesAndSounds() {
  const list = await fetch("assets/list.json");
  if (list.status === 404) return [];
  if (!list.ok) throw new Error(`assets/list.json: ${list.status}`);
  return list.json();
}

// Other apps on the same address have caches too, so only this game's own are deleted.
async function deleteOlderCaches() {
  const names = await caches.keys();
  const older = names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE);
  await Promise.all(older.map((name) => caches.delete(name)));
}

async function useSavedCopyOrFetch(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request, { ignoreSearch: true, ignoreVary: true });
  const fetched = fetchAndSave(event.request, cache);
  event.waitUntil(fetched.catch(() => {}));
  return saved ?? fetched;
}

async function fetchAndSave(request, cache) {
  const response = await fetch(request);
  if (response.status === 200) await cache.put(request, response.clone());
  return response;
}
