// Empréstimo do pai: envios (pai → obra) e parcelas (Thiago → pai). Juros e início das parcelas vêm do contrato.
import { calcular, round2, simularExtra, valorAnteciparParcelas, parcelasFuturas } from "../calculo.js";
import {
  $, esc, R$, N, I, dataBR, dataCurta, mesAno, quandoBR, pct, lerValor, valorParaCampo, aviso,
  abrirModal, fecharModal, cabModal, seletorHTML, ligarSeletor, miniatura, chip, segmentos,
} from "../ui.js";

const M = "emprestimo";
let calc = null;
const nomePai = (ctx) => ctx.d.membros.find((m) => m.papel === "pai")?.nome || "Pai";
const nomeFilho = (ctx) => ctx.d.membros.find((m) => m.papel === "filho")?.nome || "Thiago";
const outroNome = (ctx) => (ctx.eu.papel === "pai" ? nomeFilho(ctx) : nomePai(ctx));
const parte = (ctx) => ctx.eu.papel === "pai" || ctx.eu.papel === "filho";
const temJuros = (cfg) => Number(cfg.taxa_mensal) > 0;
const txtJuros = (cfg) => (temJuros(cfg) ? `${pct(cfg.taxa_mensal)} ao mês sobre o saldo` : "sem juros");
const txtInicioParcelas = (cfg, primeira) =>
  cfg.parcelas_apos_envios ? `a partir de ${primeira ? dataBR(primeira) : "o mês seguinte ao último envio"}` : "desde o 1º mês";

export function calcEmprestimo(ctx) {
  if (!ctx.d.emprestimo_config) return null;
  return calcular(ctx.d.emprestimo_config, ctx.d.lancamentos, ctx.hoje);
}

function pendencias(ctx, c) {
  const out = [];
  const meus = ctx.d.lancamentos.filter((l) => !l.excluido_em && l.criado_por === ctx.d.uid);
  const semComp = meus.filter((l) => !ctx.anexosDe(l.id, M).length);
  const aConferir = parte(ctx) ? ctx.d.lancamentos.filter((l) => !l.excluido_em && l.criado_por !== ctx.d.uid && !l.conferido_em) : [];
  if (!c.semInicio && c.atrasoPagamento > 0)
    out.push(["erro", `Parcela em atraso: ${R$(c.atrasoPagamento)}`, `Vencidas até hoje: ${c.parcelasVencidas} parcela(s) de ${R$(c.config.parcela)}. Pago: ${R$(c.pagoAteHoje)}.`]);
  if (!c.semInicio && c.envioPendente > 0)
    out.push(["alerta", `Envio do mês pendente: ${R$(c.envioPendente)}`, `Pelo combinado, até este mês já seriam ${R$(c.envioEsperadoHoje)} enviados.`]);
  if (aConferir.length)
    out.push(["info", `${aConferir.length} lançamento(s) de ${esc(outroNome(ctx))} para você conferir`, "Veja o comprovante e toque em “Confirmar que recebi”.", "extrato"]);
  if (semComp.length) out.push(["alerta", `${semComp.length} lançamento(s) seu(s) sem comprovante`, "Anexe a foto ou o PDF do PIX.", "extrato"]);
  return out;
}

export function faixas(lista) {
  return lista
    .map(([t, tit, txt, ir]) => `<div class="faixa ${t}"><div><strong>${tit}</strong>${txt}</div>${ir ? `<button class="btn peq" data-ir="${ir}">Ver</button>` : ""}</div>`)
    .join("");
}

// ------------------------------------------------------------------ telas
function vResumo(ctx) {
  const c = calc, cfg = c.config;
  const ultimos = [...ctx.d.lancamentos].filter((l) => !l.excluido_em).reverse().slice(0, 4);
  const ini = faixas(pendencias(ctx, c).map((p) => (p[3] ? [...p.slice(0, 3), `${M}/${p[3]}`] : p)));
  if (c.semInicio) {
    const p = c.plano, tot = round2(p.reduce((s, r) => s + r.pagamento, 0));
    return `${ini}
      <div class="cartao"><h2>Ainda não começou</h2>
        <p style="margin:0 0 8px">O contrato começa ${cfg.data_inicio ? `em <b>${dataBR(cfg.data_inicio)}</b>` : "no 1º PIX"} com o envio de <b>${R$(cfg.envio_mensal)}</b>.</p>
        <div class="linha-info"><span>Valor emprestado</span><b class="num">${R$(cfg.valor_total)}</b></div>
        <div class="linha-info"><span>Juros</span><b class="num">${txtJuros(cfg)}</b></div>
        <div class="linha-info"><span>Parcela</span><b class="num">${R$(cfg.parcela)} ${txtInicioParcelas(cfg, (p.find((r) => r.pagamento > 0) || {}).venc)}</b></div>
        <div class="linha-info"><span>Previsão</span><b class="num">${p.length} parcelas · ${R$(tot)}</b></div>
      </div>${listaLanc(ctx, ultimos, "Últimos lançamentos", true)}`;
  }
  const enviadoPct = Math.min(100, (c.totalEnviado / cfg.valor_total) * 100);
  const status = c.quitado ? chip("Quitado", "ok", I.ok) : c.emDia ? chip("Em dia", "ok", I.ok) : chip(`Atrasado ${R$(c.atrasoPagamento)}`, "erro");
  return `${ini}
    <div class="cartao">
      <h2>Saldo devedor hoje</h2>
      <div class="grande">${R$(c.saldoHoje)}</div>
      <div class="sub">${temJuros(cfg) ? `Com os juros de ${pct(cfg.taxa_mensal)} do mês ${c.cicloAtual}` : `Mês ${c.cicloAtual} · sem juros`} · ${esc(nomeFilho(ctx))} deve ao ${esc(nomePai(ctx))}</div>
    </div>
    <div class="grade-2">
      <div class="cartao">
        <h2>Envios (${esc(nomePai(ctx))} → obra)</h2>
        <div class="medio">${R$(c.totalEnviado)} <span class="sub">de ${R$(cfg.valor_total)}</span></div>
        <div class="barra-prog azul"><div style="width:${enviadoPct}%"></div></div>
        ${c.faltaEnviar > 0
          ? `<div class="linha-info"><span>Falta enviar</span><b class="num">${R$(c.faltaEnviar)}</b></div>
             ${c.proxEnvio ? `<div class="linha-info"><span>Próximo envio</span><b class="num">${R$(c.proxEnvio.valor)} · ${c.proxEnvio.data <= c.hoje ? "este mês" : dataBR(c.proxEnvio.data)}</b></div>` : ""}`
          : `<div class="linha-info"><span>Situação</span>${chip("Tudo enviado", "ok", I.ok)}</div>`}
      </div>
      <div class="cartao">
        <h2>Parcelas (${esc(nomeFilho(ctx))} → ${esc(nomePai(ctx))})</h2>
        <div class="medio">${R$(c.totalPago)} <span class="sub">em ${c.numPagamentos} pagamento(s)</span></div>
        <div style="margin:10px 0 6px">${status}</div>
        ${c.proxParcela ? `<div class="linha-info"><span>Próxima parcela</span><b class="num">${R$(c.proxParcela.valor)} · ${dataBR(c.proxParcela.venc)}</b></div>` : ""}
        ${!c.proxParcela && c.primeiraParcela && c.primeiraParcela > c.hoje ? `<div class="linha-info"><span>1ª parcela</span><b class="num">${dataBR(c.primeiraParcela)}</b></div>` : ""}
        ${temJuros(cfg) ? `<div class="linha-info"><span>Juros cobrados até hoje</span><b class="num">${R$(c.jurosAteHoje)}</b></div>` : ""}
      </div>
    </div>
    <div class="cartao">
      <h2>Previsão</h2>
      ${c.nuncaQuita
        ? `<p class="chip erro">Com a parcela de ${R$(cfg.parcela)} a dívida não termina (os juros são maiores que a parcela).</p>`
        : `<div class="linha-info"><span>Quitação</span><b class="num">${mesAno(c.quitacaoPrevista)} · faltam ${c.mesesRestantes} meses</b></div>
           <div class="linha-info"><span>Total para o ${esc(nomePai(ctx))}</span><b class="num">${R$(c.totalPrevistoPago)}</b></div>
           ${temJuros(cfg) ? `<div class="linha-info"><span>Desse total, juros</span><b class="num">${R$(c.jurosTotalPrevisto)}</b></div>` : `<div class="linha-info"><span>Juros</span><b class="num">sem juros</b></div>`}
           ${c.primeiraParcela ? `<div class="linha-info"><span>1ª parcela</span><b class="num">${dataBR(c.primeiraParcela)}</b></div>` : ""}
           <div class="linha-info"><span>Início</span><b class="num">${dataBR(c.inicio)} · vence dia ${c.diaVenc}</b></div>`}
      ${!c.quitado ? `<button class="btn peq sem-borda" data-ir="${M}/parcelas" style="margin-top:6px">${temJuros(cfg) ? "Antecipar parcelas e ver a economia →" : "Ver parcelas e antecipar →"}</button>` : ""}
    </div>
    ${listaLanc(ctx, ultimos, "Últimos lançamentos", true)}`;
}

function listaLanc(ctx, lista, titulo, link) {
  if (!lista.length) return `<div class="cartao"><h2>${titulo}</h2><div class="vazio">Nada lançado ainda.</div></div>`;
  return `<div class="cartao"><h2>${titulo}</h2>${lista.map((l) => cardLanc(ctx, l)).join("")}
    ${link ? `<button class="btn peq sem-borda" data-ir="${M}/extrato" style="margin-top:6px">Ver extrato completo →</button>` : ""}</div>`;
}

function cardLanc(ctx, l) {
  const envio = l.tipo === "envio";
  const comps = ctx.anexosDe(l.id, M);
  const meu = l.criado_por === ctx.d.uid;
  const titulo = envio ? `PIX do ${esc(ctx.nomeDe(l.criado_por))} para a obra` : `Parcela paga por ${esc(ctx.nomeDe(l.criado_por))}`;
  const conf = l.conferido_em
    ? chip(`${esc(ctx.nomeDe(l.conferido_por))} confirmou`, "ok", I.ok)
    : meu ? chip(`Aguardando ${esc(outroNome(ctx))} confirmar`) : "";
  return `
  <div class="lanc ${l.tipo} ${l.excluido_em ? "excluido" : ""}">
    <div class="ico">${envio ? I.envio : I.pag}</div>
    <div class="corpo">
      <div class="topo-l"><span class="titulo">${titulo}</span><span class="valor">${R$(l.valor)}</span></div>
      <div class="meta">${dataBR(l.data)}${l.atualizado_em ? " · editado" : ""}${l.excluido_em ? ` · EXCLUÍDO em ${quandoBR(l.excluido_em)}` : ""}</div>
      ${l.obs ? `<div class="obs">${esc(l.obs)}</div>` : ""}
      ${comps.length ? `<div class="miniaturas">${comps.map((a) => miniatura(a, l.id)).join("")}</div>` : l.excluido_em ? "" : `<div class="meta falta">Sem comprovante</div>`}
      ${l.excluido_em ? "" : `<div class="acoes-l">
          ${conf}
          ${parte(ctx) && !meu && !l.conferido_em ? `<button class="btn peq azul" data-acao="${M}:conferir" data-id="${l.id}">${I.ok} Confirmar que recebi</button>` : ""}
          ${!meu && l.conferido_em && l.conferido_por === ctx.d.uid ? `<button class="btn peq sem-borda" data-acao="${M}:desconferir" data-id="${l.id}">Desfazer</button>` : ""}
          ${parte(ctx) ? `<button class="btn peq" data-acao="${M}:anexar" data-id="${l.id}">${I.clipe} Anexar</button>` : ""}
          ${meu ? `<button class="btn peq sem-borda" data-acao="${M}:editar" data-id="${l.id}">Editar</button>` : ""}
        </div>`}
    </div>
  </div>`;
}

function vExtrato(ctx) {
  const c = calc;
  const mostrar = ctx.estado.empExcluidos;
  const todos = ctx.d.lancamentos.filter((l) => mostrar || !l.excluido_em);
  const temExcl = ctx.d.lancamentos.some((l) => l.excluido_em);
  let corpo;
  if (c.semInicio || !c.extrato.length) {
    corpo = todos.length ? `<div class="cartao">${todos.map((l) => cardLanc(ctx, l)).join("")}</div>` : `<div class="cartao vazio">Nenhum lançamento ainda.</div>`;
  } else {
    const ids = new Set(todos.map((l) => l.id));
    const excl = new Map();
    if (mostrar)
      for (const l of ctx.d.lancamentos.filter((x) => x.excluido_em)) {
        const r = c.extrato.find((r) => l.data >= r.ini && l.data <= r.fim) || c.extrato[0];
        excl.set(r.k, [...(excl.get(r.k) || []), l]);
      }
    corpo = [...c.extrato].reverse().map((r) => {
      const itens = [...r.itens.filter((l) => ids.has(l.id)), ...(excl.get(r.k) || [])];
      const atual = r.k === c.cicloAtual;
      return `
        <div class="cartao ${atual ? "mes-atual" : ""}">
          <div class="mes-cab"><h3>Mês ${r.k} · ${mesAno(r.ini)}</h3>
            <span class="sub">${dataCurta(r.ini)} a ${dataBR(r.fim)} · vence ${dataCurta(r.venc)}${atual ? " · <b>mês atual</b>" : ""}</span></div>
          <div class="mes-nums">
            <div><span>Saldo inicial</span><b>${R$(r.saldoIni)}</b></div>
            <div><span>+ Juros</span><b>${R$(r.juros)}</b></div>
            <div><span>+ Envios</span><b style="color:var(--azul)">${R$(r.envio)}</b></div>
            <div><span>− Parcelas</span><b style="color:var(--verde)">${R$(r.pagamento)}</b></div>
            <div><span>= Saldo final</span><b>${R$(r.saldoFim)}</b></div>
          </div>
          ${itens.length ? itens.map((l) => cardLanc(ctx, l)).join("") : `<div class="sub" style="padding-top:8px">Nada lançado neste mês.</div>`}
        </div>`;
    }).join("");
  }
  return `
    <div class="nao-imprimir botoes-linha">
      <button class="btn peq" data-acao="${M}:csv">Baixar planilha (CSV)</button>
      <button class="btn peq" data-acao="${M}:imprimir">Imprimir / PDF</button>
      ${temExcl ? `<button class="btn peq sem-borda" data-acao="${M}:excluidos">${mostrar ? "Esconder" : "Mostrar"} excluídos</button>` : ""}
    </div>${corpo}`;
}

function vParcelas(ctx) {
  const c = calc, cfg = c.config;
  const atual = (ctx.estado.empPlano || "atual") === "atual" && !c.semInicio;
  const linhas = atual ? c.projecao : c.plano;
  const tot = round2(linhas.reduce((s, r) => s + r.pagamento, 0));
  const juros = round2(linhas.reduce((s, r) => s + r.juros, 0));
  const ult = linhas[linhas.length - 1];
  return `
    <div class="cartao">
      ${c.semInicio ? `<h2>Plano previsto</h2>` : segmentos([["atual", "Previsão atual"], ["orig", "Plano original"]], atual ? "atual" : "orig", `${M}:plano`)}
      <div class="sub" style="margin-bottom:10px">${atual
        ? "Meses passados com os valores <b>reais</b>; daqui pra frente, o combinado."
        : `Pagando exatamente ${R$(cfg.parcela)} por mês ${txtInicioParcelas(cfg, (c.plano || linhas).find((r) => r.pagamento > 0)?.venc)}, ${temJuros(cfg) ? `com ${pct(cfg.taxa_mensal)} de juros ao mês sobre o saldo` : "sem juros"}.`}</div>
      <div class="linha-info"><span>Parcelas</span><b class="num">${ult.k} · até ${mesAno(ult.venc)}</b></div>
      <div class="linha-info"><span>Total pago ao ${esc(nomePai(ctx))}</span><b class="num">${R$(tot)}</b></div>
      ${temJuros(cfg) ? `<div class="linha-info"><span>Juros no total</span><b class="num">${R$(juros)}</b></div>` : ""}
    </div>
    ${c.semInicio || c.quitado ? "" : cartaoAntecipar(ctx)}
    <div class="cartao">
      <div class="tabela-wrap"><table>
        <caption class="sub">Valores em R$.</caption>
        <thead><tr><th>Mês</th><th>Vence</th><th>Envio</th>${temJuros(cfg) ? "<th>Juros</th>" : ""}<th>Parcela</th><th>Saldo</th></tr></thead>
        <tbody>${linhas.map((r) => {
          const previsto = atual && r.k >= c.cicloAtual && (r.envioPrev > 0 || r.pagPrev > 0);
          const atrasado = atual && r.k < c.cicloAtual && r.pagamento + 0.005 < cfg.parcela && r.saldoFim > 0.005;
          const cls = [atual && r.k === c.cicloAtual ? "atual" : "", previsto ? "previsto" : "", atrasado ? "atrasado" : ""].join(" ");
          return `<tr class="${cls}"><td>${r.k}</td><td>${dataBR(r.venc).replace(/\/(\d\d)(\d\d)$/, "/$2")}</td><td>${r.envio ? N(r.envio) : ""}</td>${temJuros(cfg) ? `<td>${N(r.juros)}</td>` : ""}<td>${r.pagamento ? N(r.pagamento) : ""}</td><td>${N(r.saldoFim)}</td></tr>`;
        }).join("")}</tbody>
      </table></div>
      ${atual ? `<p class="sub" style="margin-bottom:0">Verde = mês atual. Cinza = previsto. Parcela em vermelho = paga a menos.</p>` : ""}
    </div>`;
}

// ------------------------------------------------------------------ antecipação
function cartaoAntecipar(ctx) {
  const max = parcelasFuturas(calc);
  if (!max) return "";
  const e = ctx.estado;
  e.antModo ??= "n";
  e.antN = Math.min(Math.max(1, e.antN || 3), max);
  e.antValor ??= "";
  const rapidas = [1, 3, 6, 12, 24].filter((n) => n < max);
  const sj = !temJuros(calc.config);
  const linhas = [...rapidas, max].map((n) => {
    const a = valorAnteciparParcelas(calc, n);
    return `<tr><td>${n === max ? "Quitar tudo" : `${n} parcela${n > 1 ? "s" : ""}`}</td><td>${N(a.valor)}</td>${sj ? "" : `<td class="positivo">${N(a.nominal - a.valor)}</td>`}
      <td><button class="btn peq" data-acao="${M}:antN" data-n="${n}">Ver</button></td></tr>`;
  });
  return `
    <div class="cartao" id="cartao-antecipar">
      <h2>Antecipar parcelas</h2>
      <p class="sub" style="margin-top:0">Pague um valor a mais agora, além da parcela do mês. As parcelas seguintes continuam ${R$(calc.config.parcela)};
      o que muda é que <b>as últimas somem</b>${sj ? " e a dívida acaba antes (sem juros, não há desconto)" : " e os juros delas deixam de existir"}.</p>
      ${segmentos([["n", "Nº de parcelas"], ["valor", "Valor livre"]], e.antModo, `${M}:antModo`)}
      ${e.antModo === "n"
        ? `<label class="campo"><span>Quantas parcelas antecipar? (faltam ${max})</span><input type="number" min="1" max="${max}" id="ant-n" value="${e.antN}" inputmode="numeric"></label>`
        : `<label class="campo"><span>Quanto quer pagar a mais hoje?</span><input type="text" class="valor" inputmode="decimal" id="ant-valor" value="${esc(e.antValor)}" placeholder="0,00"></label>`}
      <div id="ant-resultado">${resultadoAntecipar(ctx)}</div>
      <details style="margin-top:14px"><summary class="sub" style="cursor:pointer">Tabela rápida</summary>
        <table style="margin-top:8px"><thead><tr><th>Antecipar</th><th>Pagar hoje</th>${sj ? "" : "<th>Economia</th>"}<th></th></tr></thead><tbody>${linhas.join("")}</tbody></table>
      </details>
    </div>`;
}

function resultadoAntecipar(ctx) {
  const e = ctx.estado;
  let extra, nominal = null, n = null;
  if (e.antModo === "n") {
    n = e.antN;
    const a = valorAnteciparParcelas(calc, n);
    extra = a.valor;
    nominal = a.nominal;
  } else {
    extra = lerValor(e.antValor);
    if (!(extra > 0)) return `<div class="sub">Digite um valor para ver ${temJuros(calc.config) ? "a economia" : "o novo prazo"}.</div>`;
    extra = Math.min(extra, valorAnteciparParcelas(calc, parcelasFuturas(calc)).valor);
  }
  const s = simularExtra(ctx.d.emprestimo_config, ctx.d.lancamentos, ctx.hoje, extra);
  if (!s) return "";
  const quita = s.quitaAgora || s.mesesAMenos >= parcelasFuturas(calc);
  return `
    <div class="faixa info" style="display:block;margin:0">
      <div class="linha-info"><span>Pagar hoje (a mais)</span><b class="num" style="font-size:1.45rem">${R$(s.extra)}</b></div>
      ${nominal != null ? `<div class="linha-info"><span>Essas ${n} parcela(s) valem no futuro</span><b class="num">${R$(nominal)}</b></div>` : ""}
      ${temJuros(calc.config) ? `<div class="linha-info"><span>Economia de juros</span><b class="num positivo" style="font-size:1.25rem">${R$(s.economiaJuros)}</b></div>` : ""}
      <div class="linha-info"><span>Fim da dívida</span><b class="num direita">${quita ? "quitada hoje" : `${mesAno(s.quitacaoDepois)}<br><span class="sub">era ${mesAno(s.quitacaoAntes)}</span>`}</b></div>
      <div class="linha-info"><span>Parcelas a menos</span><b class="num">${s.mesesAMenos}</b></div>
      <div class="linha-info"><span>Total para o ${esc(nomePai(ctx))}</span><b class="num direita">${R$(s.totalDepois)}<br><span class="sub">era ${R$(s.totalAntes)}</span></b></div>
    </div>
    ${ctx.eu.papel === "filho" ? `<button class="btn prim bloco" style="margin-top:12px" data-acao="${M}:antRegistrar" data-valor="${s.extra}" data-n="${n ?? ""}">Registrar antecipação de ${R$(s.extra)}</button>` : ""}`;
}

function vContrato(ctx) {
  const cfg = calc.config;
  const hist = ctx.d.historico.filter((h) => h.modulo === M).slice(0, 60);
  return `
    <div class="cartao">
      <h2>Contrato</h2>
      <div class="linha-info"><span>Valor emprestado</span><b class="num">${R$(cfg.valor_total)}</b></div>
      <div class="linha-info"><span>Envio por mês</span><b class="num">${R$(cfg.envio_mensal)}</b></div>
      <div class="linha-info"><span>Juros</span><b class="num">${temJuros(cfg) ? `${pct(cfg.taxa_mensal)} ao mês` : "sem juros"}</b></div>
      <div class="linha-info"><span>Parcela</span><b class="num">${R$(cfg.parcela)}</b></div>
      <div class="linha-info"><span>1ª parcela</span><b class="num">${cfg.parcelas_apos_envios ? `mês seguinte ao último envio${calc.primeiraParcela ? ` (${dataBR(calc.primeiraParcela)})` : ""}` : "no 1º mês"}</b></div>
      <div class="linha-info"><span>Início</span><b class="num">${cfg.data_inicio ? dataBR(cfg.data_inicio) : calc.inicio ? `${dataBR(calc.inicio)} (1º envio)` : "no 1º envio"}</b></div>
      <div class="linha-info"><span>Vencimento</span><b class="num">${cfg.dia_vencimento ? `dia ${cfg.dia_vencimento}` : "mesmo dia do início"}</b></div>
      ${parte(ctx) ? `<button class="btn peq" data-acao="${M}:contrato" style="margin-top:8px">Alterar contrato</button>` : ""}
    </div>
    <div class="cartao">
      <h2>Como o cálculo funciona</h2>
      <p style="margin-top:0">Cada <b>mês do contrato</b> começa no dia do início (ex.: de 15/01 a 14/02).
      ${temJuros(cfg) ? `No começo de cada mês o saldo devedor ganha ${pct(cfg.taxa_mensal)} de juros.` : "Não há juros: o saldo é só o que foi enviado menos o que foi pago."} Os envios do ${esc(nomePai(ctx))} aumentam o saldo
      e as parcelas do ${esc(nomeFilho(ctx))} diminuem${cfg.parcelas_apos_envios ? `; as parcelas começam no mês seguinte ao último envio` : ""}. Pagou a mais, a dívida acaba antes${temJuros(cfg) ? "; atrasou, ela fica maior" : ""}.</p>
      <p class="sub" style="margin-bottom:0">Nada é apagado de verdade: exclusões e edições ficam no histórico abaixo.</p>
    </div>
    <div class="cartao"><h2>Histórico do empréstimo</h2>${historicoHTML(ctx, hist)}</div>`;
}

export function historicoHTML(ctx, hist) {
  if (!hist.length) return `<div class="vazio">Nada ainda.</div>`;
  const NOMES = { lancamentos: "lançamento", pedreiro_pagamentos: "pagamento ao pedreiro", gastos: "gasto", chamados: "chamado", anexos: "arquivo",
    emprestimo_config: "contrato do empréstimo", pedreiro_contrato: "contrato do pedreiro", orcamento: "orçamento", cotacoes: "cotações", obra_info: "informações da obra",
    arquivos_obra: "projeto", acessos: "acesso", membros: "pessoa" };
  return `<ul class="historico">${hist.map((h) => {
    const r = h.depois || h.antes || {};
    let o = NOMES[h.tabela] || h.tabela;
    if (h.tabela === "lancamentos") o = r.tipo === "envio" ? "envio" : "parcela";
    if (h.tabela === "anexos") o = r.tipo === "foto" ? "foto" : r.tipo === "nota" ? "nota fiscal" : "arquivo";
    const val = r.valor != null ? ` de ${R$(r.valor)}` : r.titulo ? ` “${esc(r.titulo)}”` : "";
    let det = "";
    if (h.acao === "alterou" && h.antes && h.depois) {
      const mud = [];
      for (const k of ["valor", "data", "obs", "etapa", "categoria", "status", "fornecedor", "parcela", "taxa_mensal", "envio_mensal", "valor_total", "data_inicio", "dia_vencimento", "parcelas_apos_envios", "editar"])
        if (k in h.depois && String(h.antes[k] ?? "") !== String(h.depois[k] ?? "")) mud.push(`${k.replace("_", " ")}: ${esc(h.antes[k] ?? "—")} → ${esc(h.depois[k] ?? "—")}`);
      det = mud.length ? ` (${mud.join("; ")})` : "";
    }
    return `<li><b>${esc(ctx.nomeDe(h.feito_por) === "—" ? "Sistema" : ctx.nomeDe(h.feito_por))}</b> ${h.acao} ${o}${val}${det}<div class="quando">${quandoBR(h.feito_em)}</div></li>`;
  }).join("")}</ul>`;
}

// ------------------------------------------------------------------ formulários
function sugestao(tipo) {
  const c = calc;
  if (tipo === "envio") return c.semInicio ? c.config.envio_mensal : c.proxEnvio?.valor || Math.min(c.config.envio_mensal, c.faltaEnviar) || "";
  if (c.semInicio) return c.config.parcela;
  return c.atrasoPagamento > 0 ? c.atrasoPagamento : c.proxParcela?.valor || c.config.parcela;
}

export function modalLancamento(ctx, l = null, arquivos = [], pre = {}) {
  calc = calcEmprestimo(ctx);
  const tipo = l?.tipo || (ctx.eu.papel === "pai" ? "envio" : "pagamento");
  const editando = !!l;
  const recentes = ctx.d.lancamentos.filter((x) => !x.excluido_em && x.criado_por === ctx.d.uid).slice(-8).reverse();
  const titulo = editando ? "Editar lançamento" : pre.titulo || (tipo === "envio" ? "PIX enviado para a obra" : "Parcela paga ao " + nomePai(ctx));
  const caixa = abrirModal(`${cabModal(titulo)}
    <form id="form-lanc">
      ${!editando && arquivos.length && recentes.length ? `<label class="campo"><span>Este comprovante é de</span>
          <select name="destino"><option value="">Um pagamento novo</option>${recentes.map((x) => `<option value="${x.id}">${x.tipo === "envio" ? "Envio" : "Parcela"} de ${R$(x.valor)} em ${dataBR(x.data)}</option>`).join("")}</select></label>` : ""}
      <div id="campos-novos">
        <label class="campo"><span>Valor</span><input class="valor" type="text" inputmode="decimal" name="valor" required value="${valorParaCampo(l ? l.valor : pre.valor ?? sugestao(tipo))}" placeholder="0,00"></label>
        <label class="campo"><span>Data do PIX</span><input type="date" name="data" required value="${l?.data || ctx.hoje}" max="${ctx.hoje}"></label>
        <label class="campo"><span>Observação (opcional)</span><textarea name="obs" placeholder="Ex.: parcela de março">${esc(l?.obs || pre.obs || "")}</textarea></label>
      </div>
      ${editando ? "" : seletorHTML("comp", { dica: "Print ou PDF do PIX. No computador dá para arrastar ou colar (Ctrl+V)." })}
      <div class="progresso-envio" id="progresso"></div>
      <div class="rodape">
        ${editando ? `<button type="button" class="btn perigo" id="excluir">Excluir</button>` : ""}
        <button type="submit" class="btn prim">${editando ? "Salvar" : "Registrar"}</button>
      </div>
    </form>`);
  const form = $("#form-lanc", caixa);
  const sel = editando ? null : ligarSeletor(caixa, "comp");
  if (arquivos.length) sel.adicionar(arquivos);
  const destino = form.elements.destino;
  destino?.addEventListener("change", () => ($("#campos-novos", caixa).hidden = !!destino.value));
  $("#excluir", caixa)?.addEventListener("click", async () => {
    if (!confirm("Excluir este lançamento? Ele continua no histórico.")) return;
    await ctx.dados.atualizar("lancamentos", l.id, { excluido_em: new Date().toISOString() });
    fecharModal();
    aviso("Lançamento excluído.");
    ctx.recarregar();
  });
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = form.querySelector("[type=submit]");
    const prog = $("#progresso", caixa);
    const destinoId = destino?.value;
    const valor = lerValor(form.elements.valor.value);
    const data = form.elements.data.value;
    const obs = form.elements.obs.value.trim() || null;
    if (!destinoId) {
      if (!(valor > 0)) return aviso("Informe o valor.", true);
      if (!data || data > ctx.hoje) return aviso("Confira a data.", true);
    }
    const files = sel?.arquivos() || [];
    if (!editando && !destinoId && !files.length && !confirm("Registrar sem comprovante? Dá para anexar depois.")) return;
    btn.disabled = true;
    btn.textContent = "Salvando…";
    try {
      if (editando) {
        await ctx.dados.atualizar("lancamentos", l.id, { valor, data, obs });
        aviso("Alteração salva.");
      } else {
        const novo = destinoId ? null : await ctx.dados.inserir("lancamentos", { tipo, valor, data, obs, criado_por: ctx.d.uid });
        const alvo = destinoId || novo.id;
        try {
          await ctx.enviarAnexos(M, alvo, files, { tipo: "comprovante" }, (t) => (prog.textContent = t));
          aviso(destinoId ? "Comprovante anexado." : "Registrado.");
        } catch (e) {
          aviso(`Salvo, mas o comprovante não subiu: ${e.message}. Use “Anexar” para tentar de novo.`, true);
        }
        if (novo) ctx.notificar({ tipo: "lancamento", id: novo.id });
      }
      fecharModal();
      ctx.recarregar();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = editando ? "Salvar" : "Registrar";
      prog.textContent = "";
      aviso(e.message, true);
    }
  });
}

function modalAnexar(ctx, id) {
  const l = ctx.d.lancamentos.find((x) => x.id === id);
  const caixa = abrirModal(`${cabModal("Anexar comprovante")}
    <p class="sub" style="margin-top:0">${l.tipo === "envio" ? "Envio" : "Parcela"} de <b>${R$(l.valor)}</b> em ${dataBR(l.data)}</p>
    ${seletorHTML("comp")}<div class="progresso-envio" id="progresso"></div>
    <div class="rodape"><button class="btn prim" id="enviar">Enviar</button></div>`);
  const sel = ligarSeletor(caixa, "comp");
  $("#enviar", caixa).addEventListener("click", async (ev) => {
    if (!sel.arquivos().length) return aviso("Escolha a foto ou o PDF.", true);
    ev.target.disabled = true;
    try {
      await ctx.enviarAnexos(M, id, sel.arquivos(), {}, (t) => ($("#progresso", caixa).textContent = t));
      fecharModal();
      aviso("Comprovante anexado.");
      ctx.recarregar();
    } catch (e) {
      ev.target.disabled = false;
      aviso(e.message, true);
    }
  });
}

function modalContrato(ctx) {
  const c = ctx.d.emprestimo_config;
  const caixa = abrirModal(`${cabModal("Contrato do empréstimo")}
    <p class="faixa alerta" style="display:block">Mudar o contrato refaz todos os cálculos. Fica no histórico com o seu nome.</p>
    <form id="form-contrato"><div class="grade-2" style="gap:0 14px">
      <label class="campo"><span>Valor emprestado</span><input type="text" inputmode="decimal" name="valor_total" value="${valorParaCampo(c.valor_total)}"></label>
      <label class="campo"><span>Envio por mês</span><input type="text" inputmode="decimal" name="envio_mensal" value="${valorParaCampo(c.envio_mensal)}"></label>
      <label class="campo"><span>Juros ao mês (%)</span><input type="text" inputmode="decimal" name="taxa" value="${(Number(c.taxa_mensal) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}"></label>
      <label class="campo"><span>Parcela</span><input type="text" inputmode="decimal" name="parcela" value="${valorParaCampo(c.parcela)}"></label>
      <label class="campo"><span>Início do contrato</span><input type="date" name="data_inicio" value="${c.data_inicio || ""}"><div class="ajuda">Vazio = data do 1º envio.</div></label>
      <label class="campo"><span>Dia do vencimento</span><input type="number" min="1" max="31" name="dia_vencimento" value="${c.dia_vencimento || ""}"><div class="ajuda">Vazio = dia do início.</div></label>
    </div>
    <label class="campo" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="parcelas_apos_envios" ${c.parcelas_apos_envios ? "checked" : ""} style="width:auto"><span>1ª parcela só no mês seguinte ao último envio</span></label><div class="rodape"><button class="btn prim" type="submit">Salvar contrato</button></div></form>`);
  $("#form-contrato", caixa).addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    const taxa = lerValor(f.taxa.value);
    const campos = {
      valor_total: lerValor(f.valor_total.value), envio_mensal: lerValor(f.envio_mensal.value),
      taxa_mensal: Math.round((taxa / 100) * 1e6) / 1e6, parcela: lerValor(f.parcela.value),
      data_inicio: f.data_inicio.value || null, dia_vencimento: f.dia_vencimento.value ? Number(f.dia_vencimento.value) : null,
      parcelas_apos_envios: f.parcelas_apos_envios.checked,
    };
    if ([campos.valor_total, campos.envio_mensal, campos.parcela].some((v) => !(v > 0)) || !(taxa >= 0)) return aviso("Confira os valores.", true);
    await ctx.dados.atualizar("emprestimo_config", 1, campos);
    fecharModal();
    aviso("Contrato atualizado.");
    ctx.recarregar();
  });
}

function baixarCSV(ctx) {
  const linhas = [["Data", "Tipo", "Valor", "Lançado por", "Observação", "Confirmado por", "Confirmado em", "Comprovantes", "Excluído em"]];
  for (const l of ctx.d.lancamentos)
    linhas.push([dataBR(l.data), l.tipo === "envio" ? "Envio (pai → obra)" : "Parcela (filho → pai)", N(l.valor), ctx.nomeDe(l.criado_por), l.obs || "",
      l.conferido_por ? ctx.nomeDe(l.conferido_por) : "", quandoBR(l.conferido_em), ctx.anexosDe(l.id, M).length, quandoBR(l.excluido_em)]);
  linhas.push([]);
  linhas.push(["Mês", "Início", "Saldo inicial", "Juros", "Envios", "Parcelas", "Saldo final"]);
  for (const r of calc.extrato || []) linhas.push([r.k, dataBR(r.ini), N(r.saldoIni), N(r.juros), N(r.envio), N(r.pagamento), N(r.saldoFim)]);
  baixarTabela(linhas, `emprestimo-casa-${ctx.hoje}.csv`);
}

export function baixarTabela(linhas, nome) {
  const csv = "﻿" + linhas.map((l) => l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ------------------------------------------------------------------ módulo
const SUBS = [["resumo", "Resumo"], ["extrato", "Extrato"], ["parcelas", "Parcelas"], ["contrato", "Contrato"]];

export default {
  id: M,
  titulo: "Empréstimo",
  curto: "Empréstimo",
  icone: I.dinheiro,
  naBarra: true,
  visivel: (ctx) => ctx.pode(M) && !!ctx.d.emprestimo_config,
  contador(ctx) {
    if (!parte(ctx)) return 0;
    return ctx.d.lancamentos.filter((l) => !l.excluido_em && l.criado_por !== ctx.d.uid && !l.conferido_em).length;
  },
  cartaoInicio(ctx) {
    const c = calcEmprestimo(ctx);
    if (!c) return "";
    const pend = pendencias(ctx, c);
    return `<a class="cartao cartao-mod" href="#${M}">
      <div class="cab-mod">${I.dinheiro}<h2>Empréstimo do ${esc(nomePai(ctx))}</h2>${I.seta}</div>
      ${c.semInicio
        ? `<div class="medio">${R$(c.config.valor_total)}</div><div class="sub">Começa ${c.config.data_inicio ? `em ${dataBR(c.config.data_inicio)}` : "no 1º envio"}</div>`
        : `<div class="medio">${R$(c.saldoHoje)} <span class="sub">saldo devedor</span></div>
           <div class="sub">Recebido ${R$(c.totalEnviado)} de ${R$(c.config.valor_total)} · ${c.emDia ? "parcelas em dia" : `atraso ${R$(c.atrasoPagamento)}`}</div>`}
      ${pend.length ? `<div class="sub alerta-txt">${pend.length} pendência(s)</div>` : ""}
    </a>`;
  },
  botao(ctx) {
    if (!parte(ctx) || calcEmprestimo(ctx)?.quitado) return null;
    return { texto: ctx.eu.papel === "pai" ? "Registrar PIX enviado" : "Registrar parcela paga", acao: `${M}:novo` };
  },
  render(ctx) {
    calc = calcEmprestimo(ctx);
    const sub = SUBS.some((s) => s[0] === ctx.rota.sub) ? ctx.rota.sub : "resumo";
    const corpo = { resumo: vResumo, extrato: vExtrato, parcelas: vParcelas, contrato: vContrato }[sub](ctx);
    return `<div class="subabas">${SUBS.map(([id, t]) => `<button data-ir="${M}/${id}" ${id === sub ? 'aria-current="page"' : ""}>${t}</button>`).join("")}</div>${corpo}`;
  },
  depois(ctx) {
    const atualizar = () => {
      const el = $("#ant-resultado");
      if (el) el.innerHTML = resultadoAntecipar(ctx);
    };
    $("#ant-n")?.addEventListener("input", (ev) => {
      const v = parseInt(ev.target.value, 10);
      if (v > 0) {
        ctx.estado.antN = Math.min(v, parcelasFuturas(calc));
        atualizar();
      }
    });
    $("#ant-valor")?.addEventListener("input", (ev) => {
      ctx.estado.antValor = ev.target.value;
      atualizar();
    });
  },
  receber(ctx, files) {
    modalLancamento(ctx, null, files);
  },
  acoes: {
    novo: (ctx) => modalLancamento(ctx),
    editar: (ctx, b) => modalLancamento(ctx, ctx.d.lancamentos.find((l) => l.id === b.dataset.id)),
    anexar: (ctx, b) => modalAnexar(ctx, b.dataset.id),
    async conferir(ctx, b) {
      b.disabled = true;
      await ctx.dados.atualizar("lancamentos", b.dataset.id, { conferido_em: new Date().toISOString(), conferido_por: ctx.d.uid });
      aviso("Confirmado. Obrigado!");
      ctx.recarregar();
    },
    async desconferir(ctx, b) {
      await ctx.dados.atualizar("lancamentos", b.dataset.id, { conferido_em: null, conferido_por: null });
      ctx.recarregar();
    },
    contrato: (ctx) => modalContrato(ctx),
    csv: (ctx) => baixarCSV(ctx),
    imprimir: () => print(),
    excluidos(ctx) {
      ctx.estado.empExcluidos = !ctx.estado.empExcluidos;
      ctx.render();
    },
    plano(ctx, b) {
      ctx.estado.empPlano = b.dataset.valor;
      ctx.render();
    },
    antModo(ctx, b) {
      ctx.estado.antModo = b.dataset.valor;
      ctx.render();
    },
    antN(ctx, b) {
      ctx.estado.antModo = "n";
      ctx.estado.antN = Number(b.dataset.n);
      ctx.render();
      $("#cartao-antecipar")?.scrollIntoView({ behavior: "smooth" });
    },
    antRegistrar(ctx, b) {
      modalLancamento(ctx, null, [], {
        valor: Number(b.dataset.valor),
        titulo: "Antecipação de parcelas",
        obs: b.dataset.n ? `Antecipação de ${b.dataset.n} parcela(s) (além da parcela do mês)` : "Pagamento extra (antecipação)",
      });
    },
  },
};
