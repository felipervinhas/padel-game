// Guarda o jogo no aparelho para rodar sem internet. publicar.mjs preenche LISTA com cada arquivo e a impressão digital dele:
// numa versão nova, só o que mudou é baixado de novo.
const LISTA = {};
const CAIXA = 'padel-jogo', BASE = new URL(self.registration.scope);
const chave = c => new URL(c, BASE).href + '?v=' + LISTA[c];
const digital = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);

self.addEventListener('install', e => e.waitUntil((async () => {
  const cx = await caches.open(CAIXA);
  await Promise.all(Object.keys(LISTA).map(async c => {
    if (await cx.match(chave(c))) return;
    const r = await fetch(chave(c), { cache: 'reload' }), corpo = await r.arrayBuffer();
    if (!r.ok || await digital(corpo) !== LISTA[c]) throw new Error('arquivo incompleto: ' + c);   // tenta de novo na próxima visita
    await cx.put(chave(c), new Response(corpo, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
  }));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const cx = await caches.open(CAIXA), valem = new Set(Object.keys(LISTA).map(chave));
  for (const q of await cx.keys()) if (!valem.has(q.url)) await cx.delete(q);
  await self.clients.claim();
})()));

self.addEventListener('message', e => { if (e.data === 'entra') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== BASE.origin || !u.pathname.startsWith(BASE.pathname)) return;
  const c = u.pathname.slice(BASE.pathname.length) || 'index.html';
  if (!Object.hasOwn(LISTA, c)) return;
  e.respondWith(caches.match(chave(c)).then(r => r || fetch(e.request)));
});
