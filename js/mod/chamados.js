// Chamados: o pedreiro pede material/ferramenta/ajuda; o Thiago recebe aviso no celular e responde.
import { somarDiasUteis, diasUteisEntre } from "../calc-obra.js";
import { $, esc, I, dataBR, quandoBR, aviso, abrirModal, fecharModal, cabModal, seletorHTML, ligarSeletor, miniatura, chip } from "../ui.js";

const M = "chamados";
const PRAZO_UTEIS = 10; // cláusula 2.1: material com 10 dias úteis de antecedência
const TIPOS = { material: "Material", ferramenta: "Ferramenta / andaime", duvida: "Dúvida", problema: "Problema na obra", outro: "Outro" };
const STATUS = {
  aberto: ["Aberto", "alerta"], visto: ["Visto", "info"], providenciando: ["Providenciando", "info"],
  entregue: ["Entregue na obra", "ok"], resolvido: ["Resolvido", "ok"], cancelado: ["Cancelado", "neutro"],
};
const FECHADOS = ["resolvido", "cancelado"];
const abertos = (ctx) => ctx.d.chamados.filter((c) => !FECHADOS.includes(c.status));
const responsavel = (ctx) => ctx.podeEditar(M);

function aviso10(c) {
  if (!c.precisa_ate || c.tipo !== "material") return "";
  const uteis = diasUteisEntre(c.criado_em.slice(0, 10), c.precisa_ate);
  return uteis < PRAZO_UTEIS ? chip(`Pedido com ${uteis} dia(s) útil(eis) de antecedência`, "alerta") : "";
}

function cardChamado(ctx, c) {
  const [txt, cor] = STATUS[c.status];
  const msgs = ctx.d.chamado_mensagens.filter((m) => m.chamado_id === c.id).length;
  const atrasado = c.precisa_ate && c.precisa_ate < ctx.hoje && !FECHADOS.includes(c.status) && c.status !== "entregue";
  return `<a class="chamado ${c.urgencia === "urgente" ? "urgente" : ""}" href="#${M}/ver/${c.id}">
    <div class="topo-l"><b>#${c.numero} · ${esc(c.titulo)}</b>${chip(txt, cor)}</div>
    <div class="meta">${TIPOS[c.tipo]} · ${esc(ctx.nomeDe(c.criado_por))} em ${quandoBR(c.criado_em)}${msgs ? ` · ${msgs} resposta(s)` : ""}</div>
    ${c.precisa_ate ? `<div class="meta ${atrasado ? "negativo" : ""}">Precisa até ${dataBR(c.precisa_ate)}${atrasado ? " · passou do prazo" : ""}</div>` : ""}
    ${c.urgencia === "urgente" ? chip("URGENTE", "erro") : ""}
  </a>`;
}

function vLista(ctx) {
  const fechados = ctx.rota.sub === "fechados";
  const lista = ctx.d.chamados.filter((c) => FECHADOS.includes(c.status) === fechados);
  lista.sort((a, b) => (a.urgencia === "urgente") - (b.urgencia === "urgente") || (a.criado_em < b.criado_em ? 1 : -1)).sort((a, b) => (b.urgencia === "urgente") - (a.urgencia === "urgente"));
  return `
    <div class="subabas">
      <button data-ir="${M}" ${!fechados ? 'aria-current="page"' : ""}>Em aberto (${abertos(ctx).length})</button>
      <button data-ir="${M}/fechados" ${fechados ? 'aria-current="page"' : ""}>Resolvidos</button>
    </div>
    ${!fechados && ctx.eu.papel === "pedreiro" ? `<div class="faixa info"><div><strong>Precisa de material?</strong>Peça com ${PRAZO_UTEIS} dias úteis de antecedência para não parar a obra.</div></div>` : ""}
    <div class="cartao lista-chamados">${lista.length ? lista.map((c) => cardChamado(ctx, c)).join("") : `<div class="vazio">${fechados ? "Nenhum chamado resolvido ainda." : "Nenhum chamado em aberto."}</div>`}</div>`;
}

function vDetalhe(ctx) {
  const c = ctx.d.chamados.find((x) => x.id === ctx.rota.id);
  if (!c) return `<div class="cartao vazio">Chamado não encontrado.</div>`;
  const [txt, cor] = STATUS[c.status];
  const fotos = ctx.anexosDe(c.id, M);
  const msgs = ctx.d.chamado_mensagens.filter((m) => m.chamado_id === c.id);
  const meu = c.criado_por === ctx.d.uid;
  const resp = responsavel(ctx);
  const botoesStatus = resp
    ? ["visto", "providenciando", "entregue", "resolvido"].filter((s) => s !== c.status && !FECHADOS.includes(c.status))
    : [];
  return `
    <div class="cartao">
      <div class="topo-l"><h2 style="margin:0;text-transform:none;letter-spacing:0;font-size:1.15rem;color:var(--tinta)">#${c.numero} · ${esc(c.titulo)}</h2>${chip(txt, cor)}</div>
      <div class="meta" style="margin-top:6px">${TIPOS[c.tipo]} · aberto por ${esc(ctx.nomeDe(c.criado_por))} em ${quandoBR(c.criado_em)}</div>
      ${c.precisa_ate ? `<div class="linha-info"><span>Precisa até</span><b>${dataBR(c.precisa_ate)}</b></div>` : ""}
      ${c.urgencia === "urgente" ? chip("URGENTE", "erro") : ""} ${aviso10(c)}
      ${c.descricao ? `<p class="obs" style="font-size:1rem">${esc(c.descricao)}</p>` : ""}
      ${fotos.length ? `<div class="miniaturas">${fotos.map((a) => miniatura(a, c.id)).join("")}</div>` : ""}
      ${botoesStatus.length ? `<div class="acoes-l" style="margin-top:14px">${botoesStatus.map((s) => `<button class="btn peq ${s === "resolvido" || s === "entregue" ? "prim" : ""}" data-acao="${M}:status" data-status="${s}">${STATUS[s][0]}</button>`).join("")}</div>` : ""}
      ${meu && ["aberto", "visto"].includes(c.status) ? `<div class="acoes-l" style="margin-top:10px"><button class="btn peq perigo" data-acao="${M}:status" data-status="cancelado">Cancelar chamado</button></div>` : ""}
      ${meu && !resp && c.status === "entregue" ? `<div class="acoes-l" style="margin-top:10px"><button class="btn prim" data-acao="${M}:status" data-status="resolvido">${I.ok} Chegou, pode fechar</button></div>` : ""}
      ${resp && FECHADOS.includes(c.status) ? `<div class="acoes-l" style="margin-top:10px"><button class="btn peq" data-acao="${M}:status" data-status="aberto">Reabrir</button></div>` : ""}
    </div>
    <div class="cartao">
      <h2>Conversa</h2>
      <div class="conversa">${msgs.length ? msgs.map((m) => `
        <div class="msg ${m.autor === ctx.d.uid ? "minha" : ""}">
          ${m.status_novo ? `<div class="sub">${esc(ctx.nomeDe(m.autor))} mudou para <b>${STATUS[m.status_novo]?.[0] || m.status_novo}</b></div>` : ""}
          ${m.texto ? `<div class="balao">${esc(m.texto)}</div>` : ""}
          <div class="quando">${esc(ctx.nomeDe(m.autor))} · ${quandoBR(m.criado_em)}</div>
          ${ctx.anexosDe(m.id, M).length ? `<div class="miniaturas">${ctx.anexosDe(m.id, M).map((a) => miniatura(a, m.id)).join("")}</div>` : ""}
        </div>`).join("") : `<div class="sub">Nenhuma resposta ainda.</div>`}</div>
      ${c.status === "cancelado" ? "" : `<form id="form-msg" class="responder">
        <textarea name="texto" placeholder="Escreva uma resposta…" rows="2"></textarea>
        <div class="botoes-linha"><label class="btn peq">${I.camera} Foto<input type="file" accept="image/*" hidden id="msg-foto"></label>
          <span class="sub" id="msg-anexo"></span><button class="btn prim peq" type="submit">Enviar</button></div>
      </form>`}
    </div>`;
}

function modalNovo(ctx, arquivos = []) {
  const sugestao = somarDiasUteis(ctx.hoje, PRAZO_UTEIS);
  const caixa = abrirModal(`${cabModal("Novo chamado")}
    <form id="form-chamado">
      <label class="campo"><span>Tipo</span><select name="tipo">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
      <label class="campo"><span>O que precisa?</span><input type="text" name="titulo" required maxlength="120" placeholder="Ex.: 20 sacos de cimento"></label>
      <label class="campo"><span>Detalhes (quantidade, medida, marca…)</span><textarea name="descricao" placeholder="Ex.: cimento CP II, para a concretagem da laje na sexta"></textarea></label>
      <div class="grade-2" style="gap:0 14px">
        <label class="campo"><span>Precisa até</span><input type="date" name="precisa_ate" value="${sugestao}" min="${ctx.hoje}">
          <div class="ajuda" id="ajuda-prazo"></div></label>
        <label class="campo"><span>Urgência</span><select name="urgencia"><option value="normal">Normal</option><option value="urgente">Urgente (obra parada)</option></select></label>
      </div>
      ${seletorHTML("fotos", { rotulo: "Foto (opcional)", pdf: false })}
      <div class="progresso-envio" id="progresso"></div>
      <div class="rodape"><button class="btn prim" type="submit">Abrir chamado</button></div>
    </form>`);
  const form = $("#form-chamado", caixa);
  const sel = ligarSeletor(caixa, "fotos", { pdf: false });
  if (arquivos.length) sel.adicionar(arquivos);
  const prazo = () => {
    const d = form.elements.precisa_ate.value;
    const ajuda = $("#ajuda-prazo", caixa);
    if (!d || form.elements.tipo.value !== "material") return (ajuda.textContent = "");
    const n = diasUteisEntre(ctx.hoje, d);
    ajuda.innerHTML = n < PRAZO_UTEIS ? `<span class="negativo">${n} dia(s) útil(eis): o combinado é pedir com ${PRAZO_UTEIS}.</span>` : `${n} dias úteis de antecedência.`;
  };
  form.elements.precisa_ate.addEventListener("input", prazo);
  form.elements.tipo.addEventListener("change", prazo);
  prazo();
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = form.elements;
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      const c = await ctx.dados.inserir("chamados", {
        tipo: f.tipo.value, titulo: f.titulo.value.trim(), descricao: f.descricao.value.trim() || null,
        precisa_ate: f.precisa_ate.value || null, urgencia: f.urgencia.value, status: "aberto", criado_por: ctx.d.uid,
      });
      await ctx.enviarAnexos(M, c.id, sel.arquivos(), { tipo: "foto" }, (t) => ($("#progresso", caixa).textContent = t));
      ctx.notificar({ tipo: "chamado", id: c.id });
      fecharModal();
      aviso("Chamado aberto. O Thiago vai ser avisado.");
      ctx.ir(`${M}/ver/${c.id}`);
      ctx.recarregar();
    } catch (e) {
      btn.disabled = false;
      aviso(e.message, true);
    }
  });
}

async function mudarStatus(ctx, c, status, texto = "") {
  await ctx.dados.atualizar("chamados", c.id, { status });
  const m = await ctx.dados.inserir("chamado_mensagens", { chamado_id: c.id, texto: texto || "", status_novo: status, autor: ctx.d.uid });
  ctx.notificar({ tipo: "mensagem", id: m.id });
}

export default {
  id: M,
  titulo: "Chamados",
  curto: "Chamados",
  icone: I.chamado,
  naBarra: true,
  visivel: (ctx) => ctx.pode(M),
  contador: (ctx) => (responsavel(ctx) ? ctx.d.chamados.filter((c) => c.status === "aberto").length : 0),
  voltar: (ctx) => (ctx.rota.sub === "ver" ? M : null),
  cartaoInicio(ctx) {
    const ab = abertos(ctx);
    const novos = ab.filter((c) => c.status === "aberto").length;
    return `<a class="cartao cartao-mod" href="#${M}">
      <div class="cab-mod">${I.chamado}<h2>Chamados</h2>${I.seta}</div>
      <div class="medio">${ab.length} <span class="sub">em aberto</span></div>
      ${ab.slice(0, 3).map((c) => `<div class="sub">#${c.numero} ${esc(c.titulo)} · ${STATUS[c.status][0]}</div>`).join("")}
      ${novos && responsavel(ctx) ? `<div class="sub alerta-txt">${novos} novo(s) para ver</div>` : ""}
    </a>`;
  },
  botao: (ctx) => (ctx.rota.sub === "ver" ? null : { texto: "Novo chamado", acao: `${M}:novo` }),
  render: (ctx) => (ctx.rota.sub === "ver" ? vDetalhe(ctx) : vLista(ctx)),
  depois(ctx) {
    if (ctx.rota.sub !== "ver") return;
    const c = ctx.d.chamados.find((x) => x.id === ctx.rota.id);
    if (!c) return;
    // o responsável abriu: marca como visto
    if (responsavel(ctx) && c.status === "aberto" && c.criado_por !== ctx.d.uid) mudarStatus(ctx, c, "visto").then(() => ctx.recarregar()).catch(() => {});
    const form = $("#form-msg");
    if (!form) return;
    let foto = null;
    $("#msg-foto").addEventListener("change", (ev) => {
      foto = ev.target.files[0] || null;
      $("#msg-anexo").textContent = foto ? "1 foto anexada" : "";
    });
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const texto = form.elements.texto.value.trim();
      if (!texto && !foto) return;
      const btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      try {
        const m = await ctx.dados.inserir("chamado_mensagens", { chamado_id: c.id, texto: texto || "(foto)", autor: ctx.d.uid });
        if (foto) await ctx.enviarAnexos(M, m.id, [foto], { tipo: "foto" });
        ctx.notificar({ tipo: "mensagem", id: m.id });
        ctx.recarregar();
      } catch (e) {
        btn.disabled = false;
        aviso(e.message, true);
      }
    });
  },
  receber(ctx, files) {
    modalNovo(ctx, files);
  },
  acoes: {
    novo: (ctx) => modalNovo(ctx),
    async status(ctx, b) {
      const c = ctx.d.chamados.find((x) => x.id === ctx.rota.id);
      const s = b.dataset.status;
      let texto = "";
      if (s === "cancelado" && !confirm("Cancelar este chamado?")) return;
      if (s === "entregue" || s === "providenciando") texto = prompt(s === "entregue" ? "Recado (opcional), ex.: deixei 20 sacos no barracão" : "Recado (opcional), ex.: comprado, chega quinta") || "";
      b.disabled = true;
      await mudarStatus(ctx, c, s, texto);
      aviso(`Chamado: ${STATUS[s][0]}.`);
      ctx.recarregar();
    },
  },
};
