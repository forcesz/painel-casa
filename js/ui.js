// Peças de tela usadas por todos os módulos.
import { round2 } from "./calculo.js";

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const R$ = (v) => fmtBRL.format(Number(v) || 0);
export const N = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const dataBR = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
export const dataCurta = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
export const mesAno = (iso) => (iso ? `${MESES[+iso.slice(5, 7) - 1]}/${iso.slice(0, 4)}` : "—");
export const mesAnoLongo = (iso) => (iso ? `${MESES_LONGOS[+iso.slice(5, 7) - 1]} de ${iso.slice(0, 4)}` : "—");
export const quandoBR = (ts) => {
  if (!ts) return "";
  const d = new Date(ts);
  return `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
};
export const pct = (taxa) => `${(taxa * 100).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%`;

export function lerValor(txt) {
  let s = String(txt ?? "").replace(/[^\d.,]/g, "");
  if (!s) return NaN;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{3}($|\.)/.test(s)) s = s.replace(/\./g, "");
  return round2(parseFloat(s));
}
export const valorParaCampo = (v) =>
  v || v === 0 ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";

export const I = {
  casa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>',
  dinheiro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>',
  capacete: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20"/><path d="M4 18v-2a8 8 0 0 1 16 0v2"/><path d="M10 8V5h4v3"/></svg>',
  foto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
  nota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>',
  planta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 12h7v9M14 3v6h7M14 15h3"/></svg>',
  chamado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4M12 14h.01"/></svg>',
  pessoas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4a3.5 3.5 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3"/></svg>',
  mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
  mais1: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  envio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  pag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7 7 17M16 17H7V8"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  clipe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21 11-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8L13 3.4a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6L15 6.6"/></svg>',
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  seta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  voltar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
  sino: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v.01M14 21h7v-4"/></svg>',
};

// ------------------------------------------------------------------ avisos e janelas
export function aviso(msg, erro = false) {
  const el = $("#aviso");
  el.textContent = msg;
  el.className = "aviso" + (erro ? " erro" : "");
  el.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => (el.hidden = true), erro ? 6500 : 2800);
}

let aoFechar = [];
export function abrirModal(html, classe = "") {
  fecharModal();
  const m = $("#modal");
  m.className = "modal " + classe;
  m.innerHTML = `<div class="caixa" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  document.body.style.overflow = "hidden";
  return m.firstElementChild;
}
export function aoFecharModal(f) {
  aoFechar.push(f);
}
export function fecharModal() {
  const m = $("#modal");
  if (m.hidden) return;
  m.hidden = true;
  m.innerHTML = "";
  document.body.style.overflow = "";
  aoFechar.forEach((f) => f());
  aoFechar = [];
}
export const cabModal = (titulo) =>
  `<div class="cab"><h2>${titulo}</h2><button type="button" class="fechar" aria-label="Fechar">×</button></div>`;

// ------------------------------------------------------------------ texto simples com **negrito**, ## títulos e - listas
export function textoRico(t) {
  const linha = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  let html = "", lista = false;
  for (const l of String(t || "").split(/\r?\n/)) {
    if (/^\s*-\s+/.test(l)) {
      if (!lista) html += "<ul>";
      lista = true;
      html += `<li>${linha(l.replace(/^\s*-\s+/, ""))}</li>`;
      continue;
    }
    if (lista) html += "</ul>";
    lista = false;
    if (/^##\s+/.test(l)) html += `<h3>${linha(l.replace(/^##\s+/, ""))}</h3>`;
    else if (l.trim()) html += `<p>${linha(l)}</p>`;
  }
  return html + (lista ? "</ul>" : "");
}

// ------------------------------------------------------------------ arquivos
// Comprime fotos do celular (4–12 MB) para ~300–600 KB, mantendo o texto legível.
export async function prepararArquivo(f, max = 2000) {
  if (!f.type.startsWith("image/") || f.type === "image/gif" || f.size < 450_000) return f;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k);
    cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= f.size) return f;
    return new File([blob], (f.name || "foto").replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return f;
  }
}

// Seletor de arquivos (foto da câmera, galeria/PDF, arrastar, colar).
// html: seletorHTML(id, {...}); depois: const s = ligarSeletor(caixa, id, {aoAdicionar}).
export function seletorHTML(id, { rotulo = "", dica = "", camera = true, arquivo = true, pdf = true, multiplas = true } = {}) {
  return `
  <div class="anexos" data-seletor="${id}">
    ${rotulo ? `<div class="rotulo-anexos">${rotulo}</div>` : ""}
    <div class="botoes">
      ${camera ? `<label class="btn">${I.camera} Tirar foto<input type="file" accept="image/*" capture="environment" hidden data-entrada></label>` : ""}
      ${arquivo ? `<label class="btn">${I.clipe} ${pdf ? "Arquivo / print" : "Da galeria"}<input type="file" accept="image/*${pdf ? ",application/pdf" : ""}" ${multiplas ? "multiple" : ""} hidden data-entrada></label>` : ""}
    </div>
    ${dica ? `<div class="dica">${dica}</div>` : ""}
    <div class="lista"></div>
  </div>`;
}

const seletoresAtivos = [];
addEventListener("paste", (ev) => {
  const s = seletoresAtivos[0];
  const fs = [...(ev.clipboardData?.files || [])];
  if (s && fs.length && !$("#modal").hidden) {
    ev.preventDefault();
    s.adicionar(fs);
  }
});

export function ligarSeletor(raiz, id, { aoAdicionar, pdf = true } = {}) {
  const zona = $(`[data-seletor="${id}"]`, raiz);
  const lista = $(".lista", zona);
  const itens = [];
  const desenhar = () => {
    lista.innerHTML = itens
      .map((a, i) =>
        a.file.type.startsWith("image/")
          ? `<div class="mini"><img src="${a.url}" alt=""><button type="button" class="tirar" data-tirar="${i}" aria-label="Tirar">×</button></div>`
          : `<div class="mini pdf">PDF<button type="button" class="tirar" data-tirar="${i}" aria-label="Tirar">×</button></div>`
      )
      .join("");
  };
  const api = {
    arquivos: () => itens.map((a) => a.file),
    adicionar(files) {
      const novos = [];
      for (const f of files) {
        if (!f || !(f.type.startsWith("image/") || (pdf && f.type === "application/pdf"))) {
          aviso(pdf ? "Use foto (JPG/PNG) ou PDF." : "Use uma foto.", true);
          continue;
        }
        itens.push({ file: f, url: URL.createObjectURL(f) });
        novos.push(f);
      }
      desenhar();
      if (novos.length) aoAdicionar?.(novos);
    },
    limpar() {
      itens.length = 0;
      desenhar();
    },
  };
  $$("[data-entrada]", zona).forEach((inp) =>
    inp.addEventListener("change", () => {
      api.adicionar([...inp.files]);
      inp.value = "";
    })
  );
  lista.addEventListener("click", (ev) => {
    const i = ev.target.dataset.tirar;
    if (i !== undefined) {
      itens.splice(+i, 1);
      desenhar();
    }
  });
  zona.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    zona.classList.add("arrastando");
  });
  zona.addEventListener("dragleave", () => zona.classList.remove("arrastando"));
  zona.addEventListener("drop", (ev) => {
    ev.preventDefault();
    zona.classList.remove("arrastando");
    api.adicionar([...ev.dataTransfer.files]);
  });
  seletoresAtivos.push(api);
  aoFecharModal(() => seletoresAtivos.splice(seletoresAtivos.indexOf(api), 1));
  return api;
}

// ------------------------------------------------------------------ miniaturas e visualizador
const cacheUrls = new Map();
let dadosRef = null;
export function usarDados(d) {
  dadosRef = d;
}
export async function urlsDe(caminhos) {
  const agora = Date.now();
  const faltam = caminhos.filter((c) => !(cacheUrls.get(c)?.ate > agora));
  if (faltam.length) {
    const r = await dadosRef.urls(faltam);
    for (const [c, u] of Object.entries(r)) cacheUrls.set(c, { url: u, ate: agora + 50 * 60 * 1000 });
  }
  return Object.fromEntries(caminhos.map((c) => [c, cacheUrls.get(c)?.url]));
}

export const ehPdf = (a) => (a.tipo_mime || "").includes("pdf") || /\.pdf$/i.test(a.caminho || "");

export function miniatura(a, grupo = "") {
  const pdf = ehPdf(a);
  return `<button type="button" class="mini ${pdf ? "pdf" : ""}" data-acao="ver-anexo" data-anexo="${a.id}" data-grupo="${esc(grupo)}"
    ${pdf ? "" : `data-carregar="${esc(a.caminho)}"`} title="${esc(a.legenda || a.nome_arquivo || "")}">${pdf ? "PDF" : ""}</button>`;
}

export async function carregarMiniaturas(raiz = document) {
  const els = $$("[data-carregar]", raiz);
  if (!els.length) return;
  try {
    const urls = await urlsDe([...new Set(els.map((e) => e.dataset.carregar))]);
    for (const e of els) {
      const u = urls[e.dataset.carregar];
      if (u && !e.querySelector("img")) e.insertAdjacentHTML("afterbegin", `<img src="${esc(u)}" alt="" loading="lazy">`);
      e.removeAttribute("data-carregar");
    }
  } catch {}
}

// Visualizador com anterior/próxima dentro do mesmo grupo de anexos.
export async function verAnexos(lista, inicio, { nomeDe, podeExcluir, aoExcluir } = {}) {
  let i = inicio;
  const mostrar = async () => {
    const a = lista[i];
    const pdf = ehPdf(a);
    const url = (await urlsDe([a.caminho]))[a.caminho];
    const caixa = abrirModal(
      `<div class="cab"><h2 style="font-size:1rem">${esc(a.legenda || a.nome_arquivo || (pdf ? "Documento" : "Foto"))}</h2>
        <a class="btn peq" href="${esc(url)}" target="_blank" rel="noopener">Abrir</a>
        <button type="button" class="fechar" aria-label="Fechar">×</button></div>
      <div class="visor-corpo">
        ${pdf ? `<iframe src="${esc(url)}" title="Documento"></iframe>` : `<img src="${esc(url)}" alt="">`}
        ${lista.length > 1 ? `<button type="button" class="nav ant" ${i === 0 ? "disabled" : ""} aria-label="Anterior">${I.voltar}</button>
          <button type="button" class="nav prox" ${i === lista.length - 1 ? "disabled" : ""} aria-label="Próxima">${I.seta}</button>` : ""}
      </div>
      <div class="visor-rodape">${lista.length > 1 ? `${i + 1} de ${lista.length} · ` : ""}${a.data_ref ? dataBR(a.data_ref) + " · " : ""}enviado por ${esc(nomeDe?.(a.criado_por) || "")} em ${quandoBR(a.criado_em)}
        ${podeExcluir?.(a) ? ` · <button type="button" class="btn peq sem-borda excluir">Excluir</button>` : ""}</div>`,
      "visor"
    );
    $(".ant", caixa)?.addEventListener("click", () => (i--, mostrar()));
    $(".prox", caixa)?.addEventListener("click", () => (i++, mostrar()));
    $(".excluir", caixa)?.addEventListener("click", async () => {
      if (!confirm("Excluir este arquivo? Ele continua registrado no histórico.")) return;
      await aoExcluir(a);
      fecharModal();
    });
    // deslizar para o lado no celular
    let x0 = null;
    caixa.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
    caixa.addEventListener("touchend", (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (dx < -60 && i < lista.length - 1) (i++, mostrar());
      else if (dx > 60 && i > 0) (i--, mostrar());
      x0 = null;
    });
  };
  await mostrar();
}

export function chip(texto, tipo = "neutro", icone = "") {
  return `<span class="chip ${tipo}">${icone}${texto}</span>`;
}

export function segmentos(itens, atual, acao) {
  return `<div class="alternar">${itens
    .map(([id, txt]) => `<button type="button" data-acao="${acao}" data-valor="${id}" aria-pressed="${id === atual}">${txt}</button>`)
    .join("")}</div>`;
}
