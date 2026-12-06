const CACHE = "bakchodchess-offline-v2";
self.addEventListener("install", event => { event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const response = await fetch("/offline", {cache:"reload"});
  if (!response.ok) throw new Error("Offline game unavailable");
  const html = await response.clone().text();
  const assets = [...html.matchAll(/["'](\/_next\/static\/[^"'\\?]+\.(?:js|css))["']/g)].map(match => match[1]);
  const pieces = ["w","b"].flatMap(color => ["p","r","n","b","q","k"].map(piece => `/pieces/cburnett/${color}${piece}.svg`));
  await cache.put("/offline", response);
  await cache.addAll([...new Set(["/mark-192.png", "/mark-512.png", ...pieces, ...assets])]);
})()); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("bakchodchess-offline-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(async () => url.pathname === "/offline" ? (await caches.match("/offline")) || Response.error() : Response.redirect(new URL("/offline", self.location.origin).href)));
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/pieces/cburnett/")) {
    event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
  }
});
