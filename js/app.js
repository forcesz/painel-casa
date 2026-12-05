// Portal da Obra: casca (login, navegação por módulo conforme o acesso de cada pessoa).
import { criarDados, modoDemo } from "./dados.js";
import { hojeISO } from "./calculo.js";
import { $, esc, I, aviso, fecharModal, prepararArquivo, carregarMiniaturas, usarDados, verAnexos } from "./ui.js";
import inicio from "./mod/inicio.js";
import emprestimo from "./mod/emprestimo.js";
import pedreiro from "./mod/pedreiro.js";
import gastos from "./mod/gastos.js";
import fotos from "./mod/fotos.js";
import projetos from "./mod/projetos.js";
import chamados from "./mod/chamados.js";
import acessos from "./mod/acessos.js";
import conta from "./mod/conta.js";
import { ativarNotificacoes } from "./notificacoes.js";

const MODULOS = [inicio, emprestimo, pedreiro, gastos, chamados, fotos, projetos, acessos, conta];
const porId = Object.fromEntries(MODULOS.map((m) => [m.id, m]));

// ------------------------------------------------------------------ contexto compartilhado
const ctx = {
  dados: null,
  d: null,
  eu: null,
  admin: false,
  demo: modoDemo,
  rota: { mod: "inicio", sub: "", id: "" },
  estado: {},
  hoje: hojeISO(),
  modulos: () => MODULOS.filter((m) => m.visivel(ctx)),
  membro: (uid) => ctx.d?.membros.find((m) => m.user_id === uid),
  nomeDe: (uid) => ctx.membro(uid)?.nome || "—",
  pode(m) {
    return ctx.admin || ctx.d.acessos.some((a) => a.user_id === ctx.d.uid && a.modulo === m);
  },
  podeEditar(m) {
    return ctx.admin || ctx.d.acessos.some((a) => a.user_id === ctx.d.uid && a.modulo === m && a.editar);
  },
  anexosDe(registroId, modulo) {
    return ctx.d.anexos.filter((a) => a.registro_id === registroId && (!modulo || a.modulo === modulo));
  },
  async enviarAnexos(modulo, registroId, files, extra = {}, progresso) {
    let n = 0;
    for (const [i, f0] of files.entries()) {
      progresso?.(`Enviando arquivo ${i + 1} de ${files.length}…`);
      const f = await prepararArquivo(f0);
      const caminho = await ctx.dados.subir(modulo, registroId, f);
      await ctx.dados.inserir("anexos", {
        modulo, registro_id: registroId, caminho, nome_arquivo: f.name || null, tipo_mime: f.type || null,
        tamanho: f.size, criado_por: ctx.d.uid, tipo: extra.tipo || "comprovante",
        legenda: extra.legenda || null, data_ref: extra.data_ref || null,
      });
      n++;
    }
    return n;
  },
  // avisa no celular de quem precisa saber (sem travar a tela se falhar)
  notificar(corpo) {
    ctx.dados.funcao("notificar", corpo).catch(() => {});
  },
  async verAnexo(id, grupo) {
    const lista = grupo ? ctx.d.anexos.filter((a) => (grupo.startsWith("mod:") ? a.modulo === grupo.slice(4) : a.registro_id === grupo)) : [];
    const todos = lista.length ? lista : ctx.d.anexos.filter((a) => a.id === id);
    const i = Math.max(0, todos.findIndex((a) => a.id === id));
    await verAnexos(todos, i, {
      nomeDe: ctx.nomeDe,
      podeExcluir: (a) => a.criado_por === ctx.d.uid,
      aoExcluir: async (a) => {
        await ctx.dados.atualizar("anexos", a.id, { excluido_em: new Date().toISOString() });
        aviso("Arquivo excluído.");
        await ctx.recarregar();
      },
    });
  },
  ir(rota) {
    if (location.hash.slice(1) === rota) render();
    else location.hash = rota;
  },
  render: () => render(),
  recarregar: () => recarregar(),
};

// ------------------------------------------------------------------ início
async function iniciar() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  ctx.dados = await criarDados();
  usarDados(ctx.dados);
  const link = /^#senha=([\w-]+)/.exec(location.hash);
  if (link) {
    history.replaceState(null, "", location.pathname);
    try {
      await ctx.dados.usarLink(link[1]);
      return telaCriarSenha();
    } catch (e) {
      return telaLogin(e.message);
    }
  }
  const s = await ctx.dados.sessao();
  if (!s) return telaLogin();
  lerRota();
  await recarregar();
  ctx.dados.assinar(() => {
    clearTimeout(iniciar.t);
    iniciar.t = setTimeout(() => recarregar().catch(() => {}), 500);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") recarregar().catch(() => {});
  });
  verificarCompartilhado();
  if (!modoDemo && "Notification" in window && Notification.permission === "granted") ativarNotificacoes(ctx, true).catch(() => {});
}

async function recarregar() {
  ctx.d = await ctx.dados.carregar();
  ctx.hoje = hojeISO();
  ctx.eu = ctx.membro(ctx.d.uid) || null;
  ctx.admin = !!ctx.eu?.admin;
  if (!ctx.eu) {
    $("#app").innerHTML = `<div class="login"><div class="cartao"><h2>Sem acesso</h2>
      <p>Sua conta entrou, mas ainda não foi liberada no portal. Peça para o Thiago liberar.</p>
      <button class="btn" data-acao="sair">Sair</button></div></div>`;
    return;
  }
  if ($("#modal").hidden) render();
  else render.pendente = true;
}

function lerRota() {
  const [mod = "inicio", sub = "", id = ""] = decodeURIComponent(location.hash.slice(1)).split("/");
  ctx.rota = { mod: mod || "inicio", sub, id };
}

// ------------------------------------------------------------------ login
function telaLogin(erro = "") {
  $("#app").innerHTML = `
  <div class="login">
    <div class="marca">
      <img src="icones/icone-192.png" alt="">
      <h1>Nossa Casa</h1>
      <div class="sub">Portal da obra</div>
    </div>
    <form class="cartao" id="form-login">
      ${modoDemo ? `<div class="faixa info"><div><strong>Modo demonstração</strong>Escreva <b>thiago</b>, <b>pai</b> ou <b>cristiano</b> no e-mail. Nada sai deste aparelho.</div></div>` : ""}
      <label class="campo"><span>E-mail</span><input type="${modoDemo ? "text" : "email"}" name="email" autocomplete="username" required ${modoDemo ? 'value="thiago"' : ""}></label>
      <label class="campo"><span>Senha</span><input type="password" name="senha" autocomplete="current-password" ${modoDemo ? "" : "required"}></label>
      ${erro ? `<p class="chip erro">${esc(erro)}</p>` : ""}
      <button class="btn prim bloco" type="submit">Entrar</button>
      ${modoDemo ? "" : `<p class="sub" style="text-align:center;margin-bottom:0">Primeira vez ou esqueceu a senha?<br>Peça ao Thiago o link para criar sua senha.</p>`}
    </form>
  </div>`;
  $("#form-login").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const b = ev.target.querySelector("button");
    b.disabled = true;
    b.textContent = "Entrando…";
    try {
      await ctx.dados.entrar(f.get("email"), f.get("senha"));
      await iniciar();
    } catch (e) {
      telaLogin(e.message);
    }
  });
}

// Criar a própria senha pelo link que o administrador manda (a sessão já está aberta pelo link).
function telaCriarSenha(erro = "") {
  $("#app").innerHTML = `
  <div class="login">
    <div class="marca"><img src="icones/icone-192.png" alt=""><h1>Nossa Casa</h1><div class="sub">Portal da obra</div></div>
    <form class="cartao" id="form-senha">
      <h2>Crie sua senha</h2>
      <label class="campo"><span>Senha (mínimo 8 letras ou números)</span><input type="password" name="s1" autocomplete="new-password" minlength="8" required></label>
      <label class="campo"><span>Repita a senha</span><input type="password" name="s2" autocomplete="new-password" minlength="8" required></label>
      ${erro ? `<p class="chip erro">${esc(erro)}</p>` : ""}
      <button class="btn prim bloco" type="submit">Salvar e entrar</button>
    </form>
  </div>`;
  $("#form-senha").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    if (f.s1.value !== f.s2.value) return telaCriarSenha("As duas senhas não são iguais.");
    const b = ev.target.querySelector("[type=submit]");
    b.disabled = true;
    b.textContent = "Salvando…";
    try {
      await ctx.dados.trocarSenha(f.s1.value);
      await iniciar();
    } catch (e) {
      telaCriarSenha(e.message);
    }
  });
}

// ------------------------------------------------------------------ tela
function barra(vis) {
  // Início + até 3 módulos + Mais
  const meio = vis.filter((m) => m.naBarra).slice(0, 3);
  const itens = [porId.inicio, ...meio, porId.conta];
  const ativo = itens.some((m) => m.id === ctx.rota.mod) ? ctx.rota.mod : "conta";
  return itens
    .map((m) => {
      const n = m.contador?.(ctx);
      return `<button data-ir="${m.id}" ${m.id === ativo ? 'aria-current="page"' : ""}><span class="ic">${m.icone}${n ? `<span class="bolinha">${n}</span>` : ""}</span>${esc(m.curto || m.titulo)}</button>`;
    })
    .join("");
}

function render() {
  render.pendente = false;
  if (!ctx.eu) return;
  const vis = ctx.modulos();
  let mod = porId[ctx.rota.mod];
  if (!mod || !mod.visivel(ctx)) {
    mod = porId.inicio;
    ctx.rota = { mod: "inicio", sub: "", id: "" };
  }
  const mesmaTela = render.ultimo === location.hash;
  const rolagem = mesmaTela ? scrollY : 0;
  render.ultimo = location.hash;
  const botao = mod.botao?.(ctx);
  const voltar = mod.voltar?.(ctx);
  $("#app").innerHTML = `
    <header class="topo">
      ${voltar != null ? `<button class="voltar" data-ir="${voltar}" aria-label="Voltar">${I.voltar}</button>` : ""}
      <h1>${mod.id === "inicio" ? "Nossa Casa" : esc(mod.titulo)}</h1>
      ${modoDemo ? '<span class="selo-demo">DEMO</span>' : ""}
      <span class="quem">${esc(ctx.eu.nome)}</span>
    </header>
    <nav class="abas">${barra(vis)}</nav>
    <main id="conteudo" class="mod-${mod.id}">${mod.render(ctx)}</main>
    ${botao ? `<button class="acao-principal" data-acao="${botao.acao}">${I.mais1}${esc(botao.texto)}</button>` : ""}
  `;
  scrollTo(0, rolagem);
  carregarMiniaturas();
  mod.depois?.(ctx);
}

// ------------------------------------------------------------------ eventos
document.addEventListener("click", async (ev) => {
  const nav = ev.target.closest("[data-ir]");
  if (nav) {
    fecharModal();
    ctx.ir(nav.dataset.ir);
    return;
  }
  const b = ev.target.closest("[data-acao]");
  if (!b) return;
  const acao = b.dataset.acao;
  const [m, nome] = acao.includes(":") ? acao.split(":") : [null, acao];
  try {
    if (!m) {
      if (nome === "ver-anexo") return await ctx.verAnexo(b.dataset.anexo, b.dataset.grupo);
      if (nome === "sair") {
        await ctx.dados.sair();
        location.hash = "";
        return location.reload();
      }
      return;
    }
    const f = porId[m]?.acoes?.[nome];
    if (f) await f(ctx, b, ev);
  } catch (e) {
    b.disabled = false;
    aviso(e.message, true);
  }
});
$("#modal").addEventListener("click", (ev) => {
  if (ev.target.id === "modal" || ev.target.closest(".fechar")) {
    fecharModal();
    if (render.pendente) render();
  }
});
addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") {
    fecharModal();
    if (render.pendente) render();
  }
});
addEventListener("hashchange", () => {
  lerRota();
  if (ctx.d) render();
});

// ------------------------------------------------------------------ arquivo compartilhado (app do banco → Compartilhar → Nossa Casa)
async function verificarCompartilhado() {
  if (!new URLSearchParams(location.search).has("compartilhado") || !("caches" in window)) return;
  history.replaceState(null, "", location.pathname + location.hash);
  try {
    const cache = await caches.open("compartilhado");
    const files = [];
    for (const r of await cache.keys()) {
      const resp = await cache.match(r);
      const blob = await resp.blob();
      files.push(new File([blob], decodeURIComponent(resp.headers.get("x-nome") || "arquivo"), { type: blob.type }));
      await cache.delete(r);
    }
    if (files.length) porId.inicio.receberCompartilhado(ctx, files);
  } catch {
    aviso("Não consegui receber o arquivo compartilhado.", true);
  }
}

iniciar().catch((e) => {
  $("#app").innerHTML = `<div class="login"><div class="cartao"><h2>Não consegui abrir</h2><p>${esc(e.message)}</p>
    <button class="btn" onclick="location.reload()">Tentar de novo</button></div></div>`;
});
