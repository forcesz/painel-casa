// Informações da obra + desenhos e projetos (PDF original e páginas em imagem para abrir rápido no celular).
import { $, esc, I, aviso, abrirModal, fecharModal, cabModal, seletorHTML, ligarSeletor, textoRico, urlsDe, verAnexos, prepararArquivo } from "../ui.js";

const M = "projetos";
const tamanho = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1).replace(".", ",")} MB` : `${Math.round(b / 1e3)} KB`);

function vInfo(ctx) {
  const info = ctx.d.obra_info?.texto || "";
  const arqs = ctx.d.arquivos_obra.filter((a) => !a.excluido_em);
  const grupos = new Map();
  for (const a of arqs) grupos.set(a.grupo, [...(grupos.get(a.grupo) || []), a]);
  return `
    ${[...grupos.entries()].map(([g, lista]) => `
      <div class="cartao"><h2>${esc(g)}</h2>
        ${lista.map((a) => `
          <div class="arquivo">
            <div class="ico">${I.planta}</div>
            <div class="corpo">
              <b>${esc(a.titulo)}</b>
              <div class="meta">${a.paginas?.length ? `${a.paginas.length} página(s) · ` : ""}${a.tamanho ? tamanho(a.tamanho) : a.link ? "link" : ""}</div>
              <div class="acoes-l">
                ${a.paginas?.length ? `<button class="btn peq prim" data-acao="${M}:paginas" data-id="${a.id}">Ver no celular</button>` : ""}
                ${a.caminho ? `<a class="btn peq" target="_blank" rel="noopener" data-link-arquivo="${esc(a.caminho)}">${a.tipo_mime?.includes("pdf") ? "Abrir PDF" : "Abrir"}</a>` : ""}
                ${a.link ? `<a class="btn peq" href="${esc(a.link)}" target="_blank" rel="noopener">Abrir link</a>` : ""}
                ${ctx.podeEditar(M) ? `<button class="btn peq sem-borda" data-acao="${M}:excluir" data-id="${a.id}">Excluir</button>` : ""}
              </div>
            </div>
          </div>`).join("")}
      </div>`).join("") || `<div class="cartao vazio">Nenhum projeto anexado ainda.</div>`}
    <div class="cartao texto-obra">
      <div class="mes-cab"><h2 style="margin:0">Informações da obra</h2>${ctx.podeEditar(M) ? `<button class="btn peq" data-acao="${M}:editarInfo">Editar</button>` : ""}</div>
      ${info ? textoRico(info) : `<div class="vazio">Sem informações ainda.</div>`}
    </div>`;
}

function modalInfo(ctx) {
  const caixa = abrirModal(`${cabModal("Informações da obra")}
    <p class="sub" style="margin-top:0">Use <b>## Título</b> para seções, <b>- </b> no começo da linha para listas e **texto** para negrito.</p>
    <textarea id="txt-info" style="min-height:55vh;font-size:.92rem">${esc(ctx.d.obra_info?.texto || "")}</textarea>
    <div class="rodape"><button class="btn prim" id="salvar">Salvar</button></div>`);
  $("#salvar", caixa).addEventListener("click", async () => {
    try {
      await ctx.dados.atualizar("obra_info", 1, { texto: $("#txt-info", caixa).value });
      fecharModal();
      aviso("Informações salvas.");
      ctx.recarregar();
    } catch (e) {
      aviso(e.message, true);
    }
  });
}

function modalNovo(ctx, arquivos = []) {
  const grupos = [...new Set(["Projetos", "Projetos complementares", "Imagens", "Contratos", ...ctx.d.arquivos_obra.map((a) => a.grupo)])];
  const caixa = abrirModal(`${cabModal("Adicionar projeto ou documento")}
    <form id="form-proj">
      <label class="campo"><span>Título</span><input type="text" name="titulo" required placeholder="Ex.: Planta elétrica"></label>
      <label class="campo"><span>Grupo</span><input type="text" name="grupo" list="grupos" value="Projetos"><datalist id="grupos">${grupos.map((g) => `<option value="${esc(g)}">`).join("")}</datalist></label>
      ${seletorHTML("arq", { camera: false, multiplas: false, rotulo: "Arquivo (PDF ou imagem)" })}
      <label class="campo"><span>…ou um link (vídeo, pasta)</span><input type="url" name="link" placeholder="https://"></label>
      <div class="progresso-envio" id="progresso"></div>
      <div class="rodape"><button class="btn prim" type="submit">Adicionar</button></div>
    </form>`);
  const sel = ligarSeletor(caixa, "arq");
  if (arquivos.length) sel.adicionar(arquivos.slice(0, 1));
  $("#form-proj", caixa).addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    const arq = sel.arquivos()[0];
    if (!arq && !f.link.value.trim()) return aviso("Escolha o arquivo ou cole um link.", true);
    const btn = ev.target.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      const id = crypto.randomUUID();
      let caminho = null, tipo = null, tam = null, paginas = null;
      if (arq) {
        $("#progresso", caixa).textContent = "Enviando…";
        const pronto = arq.type.startsWith("image/") ? await prepararArquivo(arq, 3200) : arq;
        caminho = await ctx.dados.subir(M, id, pronto);
        tipo = pronto.type;
        tam = pronto.size;
        if (pronto.type.startsWith("image/")) paginas = [caminho];
      }
      await ctx.dados.inserir("arquivos_obra", {
        id, titulo: f.titulo.value.trim(), grupo: f.grupo.value.trim() || "Projetos", caminho, link: f.link.value.trim() || null,
        tipo_mime: tipo, tamanho: tam, paginas, ordem: ctx.d.arquivos_obra.length + 1, criado_por: ctx.d.uid,
      });
      fecharModal();
      aviso("Adicionado.");
      ctx.recarregar();
    } catch (e) {
      btn.disabled = false;
      aviso(e.message, true);
    }
  });
}

export default {
  id: M,
  titulo: "Projeto e informações",
  curto: "Projeto",
  icone: I.planta,
  naBarra: true,
  visivel: (ctx) => ctx.pode(M),
  cartaoInicio(ctx) {
    const n = ctx.d.arquivos_obra.filter((a) => !a.excluido_em).length;
    return `<a class="cartao cartao-mod" href="#${M}">
      <div class="cab-mod">${I.planta}<h2>Projeto da casa</h2>${I.seta}</div>
      <div class="sub">${n} arquivo(s) · plantas, projetos e combinados da obra</div>
    </a>`;
  },
  botao: (ctx) => (ctx.podeEditar(M) ? { texto: "Adicionar arquivo", acao: `${M}:novo` } : null),
  render: (ctx) => vInfo(ctx),
  async depois() {
    const links = [...document.querySelectorAll("[data-link-arquivo]")];
    if (!links.length) return;
    const urls = await urlsDe(links.map((l) => l.dataset.linkArquivo)).catch(() => ({}));
    for (const l of links) if (urls[l.dataset.linkArquivo]) l.href = urls[l.dataset.linkArquivo];
  },
  receber(ctx, files) {
    modalNovo(ctx, files);
  },
  acoes: {
    novo: (ctx) => modalNovo(ctx),
    editarInfo: (ctx) => modalInfo(ctx),
    async paginas(ctx, b) {
      const a = ctx.d.arquivos_obra.find((x) => x.id === b.dataset.id);
      const lista = a.paginas.map((caminho, i) => ({
        id: `${a.id}-${i}`, caminho, tipo_mime: "image/jpeg", legenda: `${a.titulo} · página ${i + 1}`, criado_por: a.criado_por, criado_em: a.criado_em,
      }));
      await verAnexos(lista, 0, { nomeDe: ctx.nomeDe });
    },
    async excluir(ctx, b) {
      if (!confirm("Tirar este arquivo do portal? Ele continua no histórico.")) return;
      await ctx.dados.atualizar("arquivos_obra", b.dataset.id, { excluido_em: new Date().toISOString() });
      ctx.recarregar();
    },
  },
};
