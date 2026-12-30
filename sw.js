/* Hors réseau. Les quatre lignes suivantes sont écrites par outils/construire.py : la version change
 * toute seule dès qu'un fichier change. */
const VERSION = "khouchou-b736200263";
const VERSION_SONS = "khouchou-sons-597f20c1e2";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "moteur.js", "textes.js", "lib/ts-fsrs.umd.js", "police/AmiriQuran.ttf", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png"];
const SONS = ["audio/jumah-27.mp3", "audio/jumah-28.mp3", "audio/jumah-29.mp3", "audio/jumah-30.mp3", "audio/jumah-33.mp3", "audio/jumah-34.mp3", "audio/jumah-36.mp3", "audio/jumah-37.mp3", "audio/jumah-38.mp3", "audio/jumah-39.mp3", "audio/jumah-40.mp3", "audio/jumah-41.mp3", "audio/jumah-42.mp3", "audio/jumah-43.mp3", "audio/jumah-44.mp3", "audio/jumah-45.mp3", "audio/jumah-46.mp3", "audio/jumah-47.mp3", "audio/jumah-48.mp3", "audio/jumah-49.mp3", "audio/jumah-52.mp3", "audio/jumah-53.mp3", "audio/jumah-54.mp3", "audio/jumah-55.mp3", "audio/jumah-56.mp3", "audio/jumah-57.mp3", "audio/jumah-58.mp3", "audio/jumah-59.mp3", "audio/jumah-60.mp3", "audio/jumah-61.mp3", "audio/jumah-62.mp3", "audio/jumah-64.mp3", "audio/jumah-65.mp3", "audio/jumah-66.mp3", "audio/jumah-67.mp3", "audio/jumah-68.mp3", "audio/jumah-69.mp3", "audio/jumah-72.mp3", "audio/jumah-73.mp3"];

/* Le cache est partagé avec les autres applis du même site : on ne touche qu'aux siens, et on remet ce qu'une autre aurait effacé. */
async function completer(nom, fichiers) {
  const c = await caches.open(nom);
  for (const f of fichiers) if (!(await c.match(f))) await c.add(new Request(f, { cache: 'reload' }));
}

self.addEventListener('install', (e) => {
  e.waitUntil(completer(VERSION, FICHIERS).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles
    .filter((k) => k.startsWith('khouchou-') && k !== VERSION && k !== VERSION_SONS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'completer') e.waitUntil(completer(VERSION, FICHIERS).then(() => completer(VERSION_SONS, SONS)).catch(() => {}));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(repondre(e.request));
});

async function repondre(requete) {
  const son = requete.url.endsWith('.mp3');
  const c = await caches.open(son ? VERSION_SONS : VERSION);
  const r = await c.match(requete.url, { ignoreSearch: true });
  if (!r) return fetch(requete);
  return son && requete.headers.has('range') ? morceau(r, requete.headers.get('range')) : r;
}

/* Safari demande les sons par morceaux et refuse une réponse entière. */
async function morceau(r, range) {
  const donnees = await r.arrayBuffer(), n = donnees.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!m || (!m[1] && !m[2])) return new Response(donnees, { headers: { 'Content-Type': 'audio/mpeg' } });
  const debut = m[1] ? Number(m[1]) : Math.max(0, n - Number(m[2]));
  const fin = m[1] && m[2] ? Math.min(Number(m[2]), n - 1) : n - 1;
  if (debut > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(donnees.slice(debut, fin + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(fin - debut + 1), 'Content-Range': `bytes ${debut}-${fin}/${n}` } });
}
