// Guarda o aplicativo no aparelho para abrir mesmo sem internet.
// Os arquivos do app vêm sempre da internet primeiro, então uma versão nova aparece na hora.
const CAIXA = "uniao-2";
const SDK = "https://www.gstatic.com/firebasejs/"; // o endereço já traz a versão: pode guardar para sempre

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const nome of await caches.keys()) if (nome.startsWith("uniao-") && nome !== CAIXA) await caches.delete(nome);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const doApp = request.url.startsWith(self.registration.scope), doSdk = request.url.startsWith(SDK);
  if (!doApp && !doSdk) return;
  e.respondWith((async () => {
    const caixa = await caches.open(CAIXA);
    const guardado = () => caixa.match(request, { ignoreSearch: request.mode === "navigate" });
    if (doSdk) { const g = await guardado(); if (g) return g; }
    try {
      const r = await fetch(request, doApp ? { cache: "no-cache" } : undefined);
      if (r.ok) caixa.put(request, r.clone());
      return r;
    } catch (erro) {
      const g = await guardado();
      if (g) return g;
      throw erro;
    }
  })());
});
