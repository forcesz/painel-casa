// Service worker: abre o portal com internet ruim, recebe arquivos compartilhados
// (Android: Compartilhar → Nossa Casa) e mostra as notificações.
const VERSAO = "casa-v5";
const ARQUIVOS = [
  "./",
  "index.html",
  "css/estilo.css",
  "js/app.js",
  "js/calculo.js",
  "js/dados.js",
  "js/config.js",
  "js/ui.js",
  "js/calc-obra.js",
  "js/sementes.js",
  "js/cotacoes.js",
  "js/notificacoes.js",
  "js/mod/inicio.js",
  "js/mod/emprestimo.js",
  "js/mod/pedreiro.js",
  "js/mod/gastos.js",
  "js/mod/fotos.js",
  "js/mod/projetos.js",
  "js/mod/chamados.js",
  "js/mod/acessos.js",
  "js/mod/conta.js",
  "manifest.webmanifest",
  "icones/icone-192.png",
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSAO && k !== "compartilhado").map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);

  if (ev.request.method === "POST" && url.pathname.endsWith("/compartilhar")) {
    ev.respondWith(
      (async () => {
        const dados = await ev.request.formData();
        const cache = await caches.open("compartilhado");
        let i = 0;
        for (const f of dados.getAll("arquivo")) {
          if (!(f instanceof File)) continue;
          await cache.put(
            new Request(`./compartilhado/${Date.now()}-${i++}`),
            new Response(f, { headers: { "content-type": f.type, "x-nome": encodeURIComponent(f.name || "comprovante") } })
          );
        }
        return Response.redirect("./?compartilhado=1", 303);
      })()
    );
    return;
  }

  // Só os arquivos do próprio site: rede primeiro, cache se estiver sem internet.
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;
  ev.respondWith(
    fetch(ev.request)
      .then((r) => {
        if (r.ok) {
          const copia = r.clone();
          caches.open(VERSAO).then((c) => c.put(ev.request, copia));
        }
        return r;
      })
      .catch(() => caches.match(ev.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html")))
  );
});

// ---------- notificações
self.addEventListener("push", (ev) => {
  let d = {};
  try {
    d = ev.data.json();
  } catch {
    d = { titulo: "Nossa Casa", corpo: ev.data?.text() || "" };
  }
  ev.waitUntil(
    self.registration.showNotification(d.titulo || "Nossa Casa", {
      body: d.corpo || "",
      icon: "icones/icone-192.png",
      badge: "icones/icone-192.png",
      tag: d.tag || undefined,
      data: { url: d.url || "./" },
    })
  );
});

self.addEventListener("notificationclick", (ev) => {
  ev.notification.close();
  const alvo = new URL(ev.notification.data?.url || "./", self.registration.scope).href;
  ev.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
      const c = cs.find((x) => x.url.startsWith(self.registration.scope));
      if (c) return c.navigate(alvo).then((w) => (w || c).focus());
      return self.clients.openWindow(alvo);
    })
  );
});
