// Pagamentos ao pedreiro (empreitada por etapas): recibo + fotos do andamento a cada pagamento.
import { calcularPedreiro } from "../calc-obra.js";
import {
  $, esc, R$, I, dataBR, quandoBR, lerValor, valorParaCampo, aviso, abrirModal, fecharModal, cabModal,
  seletorHTML, ligarSeletor, miniatura, chip,
} from "../ui.js";
import { baixarTabela } from "./emprestimo.js";

const M = "pedreiro";
const souPrestador = (ctx) => ctx.eu.papel === "pedreiro";
export const calcPedreiro = (ctx) => (ctx.d.pedreiro_contrato ? calcularPedreiro(ctx.d.pedreiro_contrato, ctx.d.pedreiro_pagamentos, ctx.hoje) : null);

function vPrincipal(ctx) {
  const c = calcPedreiro(ctx);
  const ct = c.contrato;
  const pags = [...ctx.d.pedreiro_pagamentos].filter((p) => ctx.estado.pedExcl || !p.excluido_em).reverse();
  const aConferir = souPrestador(ctx) ? pags.filter((p) => !p.excluido_em && !p.conferido_em) : [];
  const pctPago = Math.min(100, (c.pago / ct.valor_total) * 100);
  const dif = c.diferenca;
  return `
    ${aConferir.length ? `<div class="faixa info"><div><strong>${aConferir.length} pagamento(s) para você confirmar</strong>Confira o valor e toque em “Confirmar que recebi”.</div></div>` : ""}
    <div class="cartao">
      <h2>${esc(ct.prestador)}${ct.empresa ? ` · ${esc(ct.empresa)}` : ""}</h2>
      <div class="grande">${R$(c.pago)}</div>
      <div class="sub">pagos de ${R$(ct.valor_total)} · ${c.numPagamentos} pagamento(s) (≈ ${String(c.parcelasEquivalentes).replace(".", ",")} de ${ct.num_parcelas} parcelas)</div>
      <div class="barra-prog"><div style="width:${pctPago}%"></div></div>
      <div class="linha-info"><span>Falta pagar</span><b class="num">${R$(c.falta)}</b></div>
      ${c.proximaData ? `<div class="linha-info"><span>Próxima parcela (cronograma)</span><b class="num">${R$(c.proximoValor)} · ${dataBR(c.proximaData)}</b></div>` : ""}
      ${c.vencidas ? `<div class="linha-info"><span>Cronograma até hoje (${c.vencidas} semana${c.vencidas > 1 ? "s" : ""})</span><b class="num">${R$(c.previstoHoje)}</b></div>
        <div class="linha-info"><span>Situação</span>${Math.abs(dif) < 0.01 ? chip("Em dia com o cronograma", "ok", I.ok) : dif > 0 ? chip(`Adiantado ${R$(dif)}`, "ok") : chip(`Abaixo do cronograma ${R$(-dif)}`, "alerta")}</div>` : ""}
      <div class="linha-info"><span>Obra</span><b class="num">${dataBR(ct.inicio)} a ${dataBR(ct.fim_previsto)}${c.diasParaEntrega != null && c.diasParaEntrega >= 0 ? ` · faltam ${c.diasParaEntrega} dias` : ""}</b></div>
      <p class="sub" style="margin-bottom:0">Os pagamentos semanais dependem do avanço da obra. A última parcela (${R$(c.retencao)}) fica retida até a vistoria final.</p>
    </div>

    <div class="cartao">
      <h2>Etapas</h2>
      ${c.etapas.map((e) => `
        <div class="etapa ${e.n === c.etapaAtual && !c.quitado ? "atual" : ""}">
          <div class="topo-l"><b>${e.n}. ${esc(e.nome)}</b><span class="sub">${e.pct}%</span></div>
          <div class="barra-prog fina"><div style="width:${Math.min(100, (e.pago / e.valor) * 100)}%"></div></div>
          <div class="sub">${R$(e.pago)} de ${R$(e.valor)}${e.falta > 0 ? ` · falta ${R$(e.falta)}` : " · concluída"}</div>
        </div>`).join("")}
    </div>

    <div class="cartao">
      <div class="mes-cab"><h2 style="margin:0">Pagamentos</h2>
        <span class="nao-imprimir">${ctx.d.pedreiro_pagamentos.some((p) => p.excluido_em) ? `<button class="btn peq sem-borda" data-acao="${M}:excl">${ctx.estado.pedExcl ? "Esconder" : "Mostrar"} excluídos</button>` : ""}
        <button class="btn peq" data-acao="${M}:csv">Planilha</button></span></div>
      ${pags.length ? pags.map((p) => cardPag(ctx, p)).join("") : `<div class="vazio">Nenhum pagamento ainda.</div>`}
    </div>`;
}

function cardPag(ctx, p) {
  const recibos = ctx.anexosDe(p.id, M);
  const fotos = ctx.pode("fotos") ? ctx.anexosDe(p.id, "fotos") : [];
  const meu = p.criado_por === ctx.d.uid;
  const etapa = (ctx.d.pedreiro_contrato.etapas || []).find((e) => Number(e.n) === Number(p.etapa));
  return `
  <div class="lanc pagamento ${p.excluido_em ? "excluido" : ""}">
    <div class="ico">${I.capacete}</div>
    <div class="corpo">
      <div class="topo-l"><span class="titulo">${dataBR(p.data)}</span><span class="valor">${R$(p.valor)}</span></div>
      <div class="meta">Etapa ${p.etapa}${etapa ? ` · ${esc(etapa.nome)}` : ""}${p.excluido_em ? ` · EXCLUÍDO em ${quandoBR(p.excluido_em)}` : ""}</div>
      ${p.obs ? `<div class="obs">${esc(p.obs)}</div>` : ""}
      ${recibos.length || fotos.length
        ? `<div class="miniaturas">${recibos.map((a) => miniatura(a, p.id)).join("")}${fotos.map((a) => miniatura(a, p.id)).join("")}</div>`
        : p.excluido_em ? "" : `<div class="meta falta">Sem recibo</div>`}
      ${p.excluido_em ? "" : `<div class="acoes-l">
        ${p.conferido_em ? chip(`${esc(ctx.nomeDe(p.conferido_por))} confirmou`, "ok", I.ok) : meu ? chip("Aguardando confirmação") : ""}
        ${souPrestador(ctx) && !p.conferido_em ? `<button class="btn peq azul" data-acao="${M}:conferir" data-id="${p.id}">${I.ok} Confirmar que recebi</button>` : ""}
        ${souPrestador(ctx) && p.conferido_por === ctx.d.uid ? `<button class="btn peq sem-borda" data-acao="${M}:desconferir" data-id="${p.id}">Desfazer</button>` : ""}
        ${ctx.podeEditar(M) ? `<button class="btn peq" data-acao="${M}:anexar" data-id="${p.id}">${I.clipe} Anexar</button>` : ""}
        ${meu ? `<button class="btn peq sem-borda" data-acao="${M}:editar" data-id="${p.id}">Editar</button>` : ""}
      </div>`}
    </div>
  </div>`;
}

export function modalPagamento(ctx, p = null, arquivos = []) {
  const c = calcPedreiro(ctx);
  const editando = !!p;
  const etapas = c.contrato.etapas || [];
  const caixa = abrirModal(`${cabModal(editando ? "Editar pagamento" : `Pagamento ao ${esc(c.contrato.prestador.split(" ")[0])}`)}
    <form id="form-ped">
      <label class="campo"><span>Valor</span><input class="valor" type="text" inputmode="decimal" name="valor" required value="${valorParaCampo(p ? p.valor : c.proximoValor)}"></label>
      <div class="grade-2" style="gap:0 14px">
        <label class="campo"><span>Data</span><input type="date" name="data" required value="${p?.data || ctx.hoje}" max="${ctx.hoje}"></label>
        <label class="campo"><span>Etapa</span><select name="etapa">${etapas.map((e) => `<option value="${e.n}" ${Number(p?.etapa ?? c.etapaAtual) === Number(e.n) ? "selected" : ""}>${e.n}. ${esc(e.nome)}</option>`).join("")}</select></label>
      </div>
      <label class="campo"><span>Observação (opcional)</span><textarea name="obs" placeholder="Ex.: semana 3, baldrames concluídos">${esc(p?.obs || "")}</textarea></label>
      ${editando ? "" : `
        ${seletorHTML("recibo", { rotulo: "Recibo / comprovante do PIX", dica: "Foto do recibo assinado ou print do PIX." })}
        ${seletorHTML("fotos", { rotulo: "Fotos do andamento da obra", dica: "Tire algumas fotos de como a obra está hoje.", pdf: false })}
        <label class="campo"><span>O que foi feito (legenda das fotos)</span><input type="text" name="legenda" placeholder="Ex.: baldrames prontos, começando a impermeabilização"></label>`}
      <div class="progresso-envio" id="progresso"></div>
      <div class="rodape">
        ${editando ? `<button type="button" class="btn perigo" id="excluir">Excluir</button>` : ""}
        <button type="submit" class="btn prim">${editando ? "Salvar" : "Registrar pagamento"}</button>
      </div>
    </form>`);
  const form = $("#form-ped", caixa);
  const recibo = editando ? null : ligarSeletor(caixa, "recibo");
  const fotos = editando ? null : ligarSeletor(caixa, "fotos", { pdf: false });
  if (arquivos.length) recibo.adicionar(arquivos);
  $("#excluir", caixa)?.addEventListener("click", async () => {
    if (!confirm("Excluir este pagamento? Ele continua no histórico.")) return;
    await ctx.dados.atualizar("pedreiro_pagamentos", p.id, { excluido_em: new Date().toISOString() });
    fecharModal();
    aviso("Pagamento excluído.");
    ctx.recarregar();
  });
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = form.elements;
    const valor = lerValor(f.valor.value);
    if (!(valor > 0)) return aviso("Informe o valor.", true);
    if (!f.data.value || f.data.value > ctx.hoje) return aviso("Confira a data.", true);
    const campos = { valor, data: f.data.value, etapa: Number(f.etapa.value), obs: f.obs.value.trim() || null };
    if (!editando && !recibo.arquivos().length && !confirm("Registrar sem recibo? Dá para anexar depois.")) return;
    if (!editando && !fotos.arquivos().length && !confirm("Sem fotos da obra desta vez?")) return;
    const btn = form.querySelector("[type=submit]");
    const prog = $("#progresso", caixa);
    btn.disabled = true;
    btn.textContent = "Salvando…";
    try {
      if (editando) {
        await ctx.dados.atualizar("pedreiro_pagamentos", p.id, campos);
      } else {
        const novo = await ctx.dados.inserir("pedreiro_pagamentos", { ...campos, criado_por: ctx.d.uid });
        try {
          await ctx.enviarAnexos(M, novo.id, recibo.arquivos(), { tipo: "recibo" }, (t) => (prog.textContent = "Recibo: " + t));
          await ctx.enviarAnexos("fotos", novo.id, fotos.arquivos(), { tipo: "foto", legenda: f.legenda.value.trim() || null, data_ref: campos.data }, (t) => (prog.textContent = "Fotos: " + t));
        } catch (e) {
          aviso(`Pagamento salvo, mas algum arquivo não subiu: ${e.message}. Use “Anexar”.`, true);
        }
        ctx.notificar({ tipo: "pagamento_pedreiro", id: novo.id });
      }
      fecharModal();
      aviso(editando ? "Alteração salva." : "Pagamento registrado.");
      ctx.recarregar();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = editando ? "Salvar" : "Registrar pagamento";
      prog.textContent = "";
      aviso(e.message, true);
    }
  });
}

function modalAnexar(ctx, id) {
  const p = ctx.d.pedreiro_pagamentos.find((x) => x.id === id);
  const caixa = abrirModal(`${cabModal("Anexar ao pagamento")}
    <p class="sub" style="margin-top:0">${R$(p.valor)} em ${dataBR(p.data)}</p>
    ${seletorHTML("recibo", { rotulo: "Recibo / comprovante" })}
    ${seletorHTML("fotos", { rotulo: "Fotos da obra", pdf: false })}
    <label class="campo"><span>Legenda das fotos</span><input type="text" id="legenda"></label>
    <div class="progresso-envio" id="progresso"></div>
    <div class="rodape"><button class="btn prim" id="enviar">Enviar</button></div>`);
  const recibo = ligarSeletor(caixa, "recibo");
  const fotos = ligarSeletor(caixa, "fotos", { pdf: false });
  $("#enviar", caixa).addEventListener("click", async (ev) => {
    if (!recibo.arquivos().length && !fotos.arquivos().length) return aviso("Escolha algum arquivo.", true);
    ev.target.disabled = true;
    try {
      const prog = (t) => ($("#progresso", caixa).textContent = t);
      await ctx.enviarAnexos(M, id, recibo.arquivos(), { tipo: "recibo" }, prog);
      await ctx.enviarAnexos("fotos", id, fotos.arquivos(), { tipo: "foto", legenda: $("#legenda", caixa).value.trim() || null, data_ref: p.data }, prog);
      fecharModal();
      aviso("Arquivos anexados.");
      ctx.recarregar();
    } catch (e) {
      ev.target.disabled = false;
      aviso(e.message, true);
    }
  });
}

export default {
  id: M,
  titulo: "Pedreiro",
  curto: "Pedreiro",
  icone: I.capacete,
  naBarra: true,
  visivel: (ctx) => ctx.pode(M) && !!ctx.d.pedreiro_contrato,
  contador: (ctx) => (souPrestador(ctx) ? ctx.d.pedreiro_pagamentos.filter((p) => !p.excluido_em && !p.conferido_em).length : 0),
  cartaoInicio(ctx) {
    const c = calcPedreiro(ctx);
    if (!c) return "";
    const n = this.contador(ctx);
    return `<a class="cartao cartao-mod" href="#${M}">
      <div class="cab-mod">${I.capacete}<h2>${souPrestador(ctx) ? "Meus pagamentos" : "Pedreiro"}</h2>${I.seta}</div>
      <div class="medio">${R$(c.pago)} <span class="sub">de ${R$(c.contrato.valor_total)}</span></div>
      <div class="barra-prog fina"><div style="width:${Math.min(100, (c.pago / c.contrato.valor_total) * 100)}%"></div></div>
      <div class="sub">${c.proximaData ? `Próxima: ${R$(c.proximoValor)} em ${dataBR(c.proximaData)}` : c.quitado ? "Contrato pago" : ""} · etapa ${c.etapaAtual}</div>
      ${n ? `<div class="sub alerta-txt">${n} para confirmar</div>` : ""}
    </a>`;
  },
  botao: (ctx) => (ctx.podeEditar(M) && !calcPedreiro(ctx)?.quitado ? { texto: "Registrar pagamento", acao: `${M}:novo` } : null),
  render: (ctx) => vPrincipal(ctx),
  receber(ctx, files) {
    modalPagamento(ctx, null, files);
  },
  acoes: {
    novo: (ctx) => modalPagamento(ctx),
    editar: (ctx, b) => modalPagamento(ctx, ctx.d.pedreiro_pagamentos.find((p) => p.id === b.dataset.id)),
    anexar: (ctx, b) => modalAnexar(ctx, b.dataset.id),
    async conferir(ctx, b) {
      b.disabled = true;
      await ctx.dados.atualizar("pedreiro_pagamentos", b.dataset.id, { conferido_em: new Date().toISOString(), conferido_por: ctx.d.uid });
      aviso("Recebimento confirmado.");
      ctx.recarregar();
    },
    async desconferir(ctx, b) {
      await ctx.dados.atualizar("pedreiro_pagamentos", b.dataset.id, { conferido_em: null, conferido_por: null });
      ctx.recarregar();
    },
    excl(ctx) {
      ctx.estado.pedExcl = !ctx.estado.pedExcl;
      ctx.render();
    },
    csv(ctx) {
      const etapas = ctx.d.pedreiro_contrato.etapas || [];
      baixarTabela([
        ["Data", "Valor", "Etapa", "Observação", "Confirmado por", "Confirmado em", "Recibos", "Excluído em"],
        ...ctx.d.pedreiro_pagamentos.map((p) => [dataBR(p.data), String(p.valor).replace(".", ","), `${p.etapa}. ${etapas.find((e) => +e.n === +p.etapa)?.nome || ""}`,
          p.obs || "", p.conferido_por ? ctx.nomeDe(p.conferido_por) : "", quandoBR(p.conferido_em), ctx.anexosDe(p.id, M).length, quandoBR(p.excluido_em)]),
      ], `pedreiro-${ctx.hoje}.csv`);
    },
  },
};
