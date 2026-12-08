/* Offline cache for GTA 6 Beute-Atlas. build.py updates VERSION when the data changes. */
const VERSION = "2026-12-08-app1";
const SHELL = "atlas-" + VERSION, TILES = "atlas-tiles", EXT = "atlas-ext";
const FILES = ["./", "index.html", "map.js", "app.js", "guide.json", "data/loot.json", "data/land.json", "data/meta.json",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("atlas-") && ![SHELL, TILES, EXT].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") (await caches.open(name)).put(req, res.clone());
  return res;
}
async function fresh(req) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(req, {ignoreSearch: true});
    if (hit) return hit;
    if (req.mode === "navigate") return caches.match("index.html");
    throw e;
  }
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.hostname === "fbritoferreira.github.io" && u.pathname.includes("/tiles/")) return e.respondWith(cacheFirst(e.request, TILES));
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(cacheFirst(e.request, EXT));
  if (u.origin === location.origin) return e.respondWith(fresh(e.request));
});
