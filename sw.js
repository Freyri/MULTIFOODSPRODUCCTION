/* Service worker del Monitor Multifoods.
   Guarda la página y sus recursos para que la app abra rápido y también sin internet
   (los datos en vivo siguen llegando por MQTT, que este archivo no toca).
   Si publica una versión nueva de la página, cambie el número de CACHE. */
const CACHE = "multifoods-monitor-v4";
const BASE = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));   // si falta algún archivo, no se cae la instalación
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.protocol.indexOf("http") !== 0) return;

  // Página: primero la red (para ver cambios nuevos); si no hay red, la copia guardada.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(ch => ch.put("index.html", c)); return r; })
                .catch(() => caches.match("index.html"))
    );
    return;
  }

  // Resto (íconos, librería MQTT, tipografías): copia guardada y se actualiza en segundo plano.
  const permitido = url.origin === location.origin || /(^|\.)jsdelivr\.net$|(^|\.)googleapis\.com$|(^|\.)gstatic\.com$/.test(url.hostname);
  if (!permitido) return;
  e.respondWith(
    caches.match(req).then(hit => {
      const red = fetch(req).then(r => {
        if (r && (r.ok || r.type === "opaque")) { const c = r.clone(); caches.open(CACHE).then(ch => ch.put(req, c)); }
        return r;
      }).catch(() => hit);
      return hit || red;
    })
  );
});
