/* MJS Weather service worker.
   Hanya menyimpan app shell (halaman, manifest, ikon). Semua permintaan lintas-origin
   (Open-Meteo, tile JMA Himawari, NASA GIBS, geocoding) tidak disentuh.
   Hanya cache berawalan PREFIX yang dikelola/dihapus di sini. */
const PREFIX = "mjs-weather-";
const VERSION = PREFIX + "c86-pwa2";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const put = (req, res) => caches.open(VERSION).then((c) => c.put(req, res)).catch(() => {});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // data & tile: langsung ke jaringan

  const isPage = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  if (isPage) {                                      // halaman: jaringan dulu, cache saat offline
    e.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => { if (res.ok) e.waitUntil(put("./index.html", res.clone())); return res; })
        .catch(() => caches.open(VERSION).then((c) => c.match("./index.html").then((r) => r || c.match("./"))))
    );
    return;
  }
  e.respondWith(                                     // ikon & manifest: cache dulu
    caches.open(VERSION).then((c) =>
      c.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) e.waitUntil(put(req, res.clone()));
        return res;
      }))
    )
  );
});
