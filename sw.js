/* Hors réseau. Les quatre lignes suivantes sont écrites par outils/construire.py : la version change
 * toute seule dès qu'un fichier change. */
const VERSION = "khouchou-296a7ad29f";
const VERSION_SONS = "khouchou-sons-ff1ff9ac5c";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "moteur.js", "textes.js", "lib/ts-fsrs.umd.js", "police/AmiriQuran.ttf", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png"];
const SONS = ["audio/fr-chapitre16-islamhouse-ouverturepriereinvoc.mp3", "audio/fr-chapitre17-islamhouse-inclinaisoninvoc.mp3", "audio/fr-chapitre18-islamhouse-apresinclinaisoninvoc.mp3", "audio/fr-chapitre19-islamhouse-prosternationinvoc.mp3", "audio/fr-chapitre20-islamhouse-entre2prosternationinvoc.mp3", "audio/fr-chapitre22-islamhouse-tachahoudfinal.mp3"];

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
