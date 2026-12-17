/* Nocautecel — service worker (PWA). Ao mudar a lista abaixo, troque a versão. */
const VERSAO = "nocautecel-v6";
const CACHE_FIXO = VERSAO + "-fixo";   // fontes, imagens, CSS, JS, ícones
const CACHE_REDE = VERSAO + "-rede";   // HTML e JSON (network-first)
const NUCLEO_FIXO = [
  "/fontes.css", "/visual-v3.css", "/institucional.css",
  "/catalogo.js", "/arena.js", "/arena3d.js", "/arena3d.css", "/site3d.css", "/ga4.js", "/webmcp.js",
  "/fontes/big-shoulders-display-latin.woff2", "/fontes/archivo-latin.woff2", "/fontes/chivo-mono-latin.woff2",
  "/fundos/tech-hex.svg", "/icones.svg", "/fotos/edge.webp",
  "/icones/icone.svg", "/icones/icone-maskable.svg",
  "/manifest.webmanifest"
];
const NUCLEO_REDE = [
  "/", "/index.html", "/sobre.html", "/contato.html", "/privacidade.html", "/divulgacao.html",
  "/pesagem.json", "/links.json", "/midia.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const fixo = await caches.open(CACHE_FIXO);
    await fixo.addAll(NUCLEO_FIXO);
    const rede = await caches.open(CACHE_REDE);
    await Promise.all(NUCLEO_REDE.map((u) => rede.add(new Request(u, { cache: "reload" })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => n.startsWith("nocautecel-") && n !== CACHE_FIXO && n !== CACHE_REDE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function redePrimeiro(req, navegacao) {
  const cache = await caches.open(CACHE_REDE);
  try {
    const resp = await fetch(req);
    if (resp && resp.ok && resp.type === "basic") cache.put(navegacao ? new URL(req.url).pathname : req, resp.clone());
    return resp;
  } catch (err) {
    const salvo = await cache.match(navegacao ? new URL(req.url).pathname : req, { ignoreSearch: true });
    if (salvo) return salvo;
    if (navegacao) {
      const inicio = await cache.match("/index.html") || await cache.match("/");
      if (inicio) return inicio;
    }
    return new Response("Sem conexão.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

async function cachePrimeiro(req) {
  const cache = await caches.open(CACHE_FIXO);
  const salvo = await cache.match(req, { ignoreSearch: true });
  if (salvo) return salvo;
  const resp = await fetch(req);
  if (resp && resp.ok && resp.type === "basic" && resp.status === 200) cache.put(req, resp.clone());
  return resp;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // Amazon e outras lojas: não mexe
  if (req.headers.has("range")) return;                      // vídeos com range: deixa a rede cuidar
  if (url.pathname === "/sw.js") return;
  if (req.mode === "navigate") { e.respondWith(redePrimeiro(req, true)); return; }
  if (url.pathname.endsWith(".json")) { e.respondWith(redePrimeiro(req, false)); return; }
  if (/.(css|js|woff2?|png|jpe?g|webp|svg|ico|webmanifest)$/i.test(url.pathname) || /.(mp4|webm)$/i.test(url.pathname)) {
    e.respondWith(cachePrimeiro(req));
  }
});
