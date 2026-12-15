// Guarda os arquivos do app para funcionar sem internet.
// Ao publicar mudanças, aumente a versão para os aparelhos baixarem a nova.
const VERSAO = 'orcamento-v1';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './logo.svg',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './css/app.css',
  './js/app.js',
  './js/util.js',
  './vendor/qrcode.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Com internet, abre sempre a versão publicada. Sem internet (ou se demorar), usa a guardada.
const ESPERA = 3000;
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const daRede = fetch(req, { cache: 'no-cache' }).then(async r => {
    if (r.ok) { const copia = r.clone(); (await caches.open(VERSAO)).put(req, copia); }
    return r;
  });
  e.waitUntil(daRede.catch(() => {}));
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const guardado = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    if (!guardado) return daRede;
    const demorou = new Promise(ok => setTimeout(() => ok(guardado), ESPERA));
    return Promise.race([daRede.catch(() => guardado), demorou]);
  })());
});
