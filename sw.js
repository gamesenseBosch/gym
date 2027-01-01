// Macht die App ohne Internet nutzbar. Bei jeder neuen Version VERSION erhöhen.
// Neue Dateien werden im Hintergrund geladen, aber erst benutzt, wenn die App "wechseln" schickt.
// Das macht sie nur, wenn gerade kein Training läuft. Trainingsdaten liegen woanders und werden hier nie berührt.
const VERSION = '3';
const DATEIEN = ['index.html', 'stil.css', 'rechnen.js', 'daten.js', 'teile.js', 'kalender.js', 'online.js', 'app.js', 'manifest.webmanifest', 'inter-tight.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const ABLAGE = 'gym-v' + VERSION, ZEIGER = 'gym-zeiger', ZIEL = new URL('zeiger', self.registration.scope).href;

const aktuell = async () => { const a = await (await caches.open(ZEIGER)).match(ZIEL); const n = a && (await a.text()); return n && (await caches.has(n)) ? n : null; };
const setze = async (n) => (await caches.open(ZEIGER)).put(ZIEL, new Response(n));

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const a = await caches.open(ABLAGE);
  await Promise.all(DATEIEN.map(async (d) => {
    const r = await fetch(`${d}?v=${VERSION}`, { cache: 'reload' });
    if (!r.ok) throw new Error(d);
    await a.put(new URL(d, self.registration.scope).href, r);
  }));
  if (!(await aktuell())) await setze(ABLAGE);
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const n = (await aktuell()) || ABLAGE, a = await caches.open(n);
    const ziel = e.request.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : u.origin + u.pathname;
    return (await a.match(ziel)) || fetch(e.request);
  })());
});

self.addEventListener('message', (e) => {
  if (e.data !== 'wechseln') return;
  e.waitUntil((async () => {
    const neu = (await aktuell()) !== ABLAGE && (await caches.has(ABLAGE));
    if (neu) await setze(ABLAGE);
    // Nur ältere Stände aufräumen, nie einen neueren, der gerade geladen wird
    for (const n of await caches.keys()) if (/^gym-v\d+$/.test(n) && +n.slice(5) < +VERSION) await caches.delete(n);
    e.ports[0]?.postMessage(neu);
  })());
});
