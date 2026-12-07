// Regras do empréstimo. Funções puras: sem tela, sem banco (testadas em testes/calculo.test.mjs).
//
// Modelo combinado:
// - O pai envia `envio_mensal` por mês até somar `valor_total` (o último envio é o que falta).
// - O filho paga `parcela` por mês desde o 1º mês ou, com `parcelas_apos_envios`, a partir do mês
//   seguinte ao do último envio (quando o pai termina de enviar `valor_total`).
// - Juros de `taxa_mensal` sobre o saldo devedor, uma vez por mês, no começo de cada mês do contrato.
// - "Mês do contrato" k vai de (início + k-1 meses) até a véspera de (início + k meses).
//   Cada lançamento entra no mês do contrato da sua data.

export const round2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

// ---------- datas (sempre 'AAAA-MM-DD', sem fuso) ----------
const pad = (n) => String(n).padStart(2, "0");
export function parseISO(s) {
  const [a, m, d] = s.split("-").map(Number);
  return { a, m, d };
}
export function toISO(a, m, d) {
  return `${a}-${pad(m)}-${pad(d)}`;
}
const diasNoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();

// Soma n meses mantendo o dia (31/01 + 1 mês = 28 ou 29/02).
export function addMeses(iso, n, dia) {
  const p = parseISO(iso);
  const total = p.a * 12 + (p.m - 1) + n;
  const a = Math.floor(total / 12);
  const m = (total % 12) + 1;
  const d = Math.min(dia ?? p.d, diasNoMes(a, m));
  return toISO(a, m, d);
}

export function menosUmDia(iso) {
  const p = parseISO(iso);
  const d = new Date(Date.UTC(p.a, p.m - 1, p.d - 1));
  return toISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function hojeISO() {
  const h = new Date();
  return toISO(h.getFullYear(), h.getMonth() + 1, h.getDate());
}

// ---------- contrato ----------
export function normalizarConfig(c) {
  return {
    valor_total: Number(c.valor_total ?? 160000),
    envio_mensal: Number(c.envio_mensal ?? 30000),
    taxa_mensal: Number(c.taxa_mensal ?? 0.012),
    parcela: Number(c.parcela ?? 3000),
    data_inicio: c.data_inicio || null,
    dia_vencimento: c.dia_vencimento ? Number(c.dia_vencimento) : null,
    parcelas_apos_envios: !!c.parcelas_apos_envios,
  };
}

function criarCalendario(inicio, diaVenc) {
  const dia0 = parseISO(inicio).d;
  const ini = (k) => addMeses(inicio, k - 1, dia0);
  const fim = (k) => addMeses(inicio, k, dia0); // exclusivo
  const venc = (k) => {
    const i = ini(k);
    const p = parseISO(i);
    let v = toISO(p.a, p.m, Math.min(diaVenc, diasNoMes(p.a, p.m)));
    if (v < i) v = addMeses(toISO(p.a, p.m, 1), 1, diaVenc);
    return v;
  };
  const cicloDe = (data) => {
    if (data < inicio) return 1;
    const p = parseISO(data), q = parseISO(inicio);
    let k = (p.a - q.a) * 12 + (p.m - q.m) + 1;
    while (k > 1 && ini(k) > data) k--;
    while (fim(k) <= data) k++;
    return k;
  };
  return { ini, fim, venc, cicloDe };
}

// Plano previsto do zero, sem nenhum lançamento real.
export function planoContratado(configBruta, inicio) {
  const c = normalizarConfig(configBruta);
  return calcular({ ...c, data_inicio: inicio || c.data_inicio || hojeISO() }, [], "0000-01-01", true).projecao;
}

const LIMITE_MESES = 600;

export function calcular(configBruta, lancamentosBrutos, hoje = hojeISO(), semPlano = false) {
  const c = normalizarConfig(configBruta);
  const lancs = lancamentosBrutos
    .filter((l) => !l.excluido_em)
    .map((l) => ({ ...l, valor: Number(l.valor) }));

  const envios = lancs.filter((l) => l.tipo === "envio");
  const inicio =
    c.data_inicio || (envios.length ? envios.map((l) => l.data).sort()[0] : null);

  const totalEnviado = round2(envios.reduce((s, l) => s + l.valor, 0));
  const totalPago = round2(
    lancs.filter((l) => l.tipo === "pagamento").reduce((s, l) => s + l.valor, 0)
  );

  if (!inicio) {
    return {
      semInicio: true,
      config: c,
      totalEnviado,
      totalPago,
      plano: planoContratado(c, hoje),
    };
  }

  const diaVenc = c.dia_vencimento || parseISO(inicio).d;
  const cal = criarCalendario(inicio, diaVenc);
  const cicloAtual = hoje < inicio ? 0 : cal.cicloDe(hoje);

  // soma por mês do contrato
  const porCiclo = new Map();
  for (const l of lancs) {
    const k = cal.cicloDe(l.data);
    const e = porCiclo.get(k) || { envio: 0, pagamento: 0, itens: [] };
    e[l.tipo] = round2(e[l.tipo] + l.valor);
    e.itens.push(l);
    porCiclo.set(k, e);
  }
  const ultimoComLanc = Math.max(0, ...porCiclo.keys());
  const planCum = (k) => Math.min(c.valor_total, c.envio_mensal * k);

  // 1) Extrato real: só o que foi lançado, até o mês atual (ou o último mês com lançamento).
  const extrato = [];
  let saldo = 0, jurosAcum = 0;
  const ultimoReal = Math.max(cicloAtual, ultimoComLanc);
  for (let k = 1; k <= ultimoReal; k++) {
    const e = porCiclo.get(k) || { envio: 0, pagamento: 0, itens: [] };
    const saldoIni = saldo;
    const juros = saldoIni > 0 ? round2(saldoIni * c.taxa_mensal) : 0;
    jurosAcum = round2(jurosAcum + juros);
    saldo = round2(saldoIni + juros + e.envio - e.pagamento);
    extrato.push({
      k, ini: cal.ini(k), fim: menosUmDia(cal.fim(k)), venc: cal.venc(k),
      saldoIni, juros, envio: e.envio, pagamento: e.pagamento, saldoFim: saldo,
      itens: e.itens.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0)),
    });
  }
  const linhaAtual = extrato.find((r) => r.k === cicloAtual);
  const saldoHoje = linhaAtual ? linhaAtual.saldoFim : 0;
  const jurosAteHoje = round2(
    extrato.filter((r) => r.k <= cicloAtual).reduce((s, r) => s + r.juros, 0)
  );

  // 2) Projeção: real no passado + o que falta pelo combinado do mês atual em diante.
  const projecao = [];
  saldo = 0;
  let enviadoAcum = 0, nuncaQuita = false;
  let cicloEnvioFinal = null; // mês em que o pai termina de enviar (real ou previsto)
  const cobraParcela = (k) => !c.parcelas_apos_envios || (cicloEnvioFinal != null && k > cicloEnvioFinal);
  for (let k = 1; k <= LIMITE_MESES; k++) {
    const e = porCiclo.get(k) || { envio: 0, pagamento: 0 };
    const saldoIni = saldo;
    const juros = saldoIni > 0 ? round2(saldoIni * c.taxa_mensal) : 0;
    let envioPrev = 0, pagPrev = 0;
    if (k >= cicloAtual) {
      envioPrev = Math.max(0, round2(planCum(k) - enviadoAcum - e.envio));
    }
    const envio = round2(e.envio + envioPrev);
    enviadoAcum = round2(enviadoAcum + envio);
    if (cicloEnvioFinal == null && enviadoAcum >= c.valor_total - 0.005) cicloEnvioFinal = k;
    if (k >= cicloAtual && cobraParcela(k)) {
      const devido = round2(saldoIni + juros + envio - e.pagamento);
      pagPrev = Math.max(0, Math.min(round2(c.parcela - e.pagamento), devido));
    }
    const pagamento = round2(e.pagamento + pagPrev);
    saldo = round2(saldoIni + juros + envio - pagamento);
    projecao.push({
      k, ini: cal.ini(k), venc: cal.venc(k), saldoIni, juros, envio, pagamento,
      saldoFim: saldo, real: k < cicloAtual || (envioPrev === 0 && pagPrev === 0 && k <= ultimoComLanc),
      envioPrev, pagPrev, cobra: cobraParcela(k),
    });
    if (k >= Math.max(cicloAtual, ultimoComLanc) && enviadoAcum >= c.valor_total - 0.005 && saldo <= 0.005) break;
    if (k === LIMITE_MESES) nuncaQuita = true;
  }
  const ultima = projecao[projecao.length - 1];
  const totalPrevistoPago = round2(projecao.reduce((s, r) => s + r.pagamento, 0));
  const jurosTotalPrevisto = round2(projecao.reduce((s, r) => s + r.juros, 0));

  // 3) Em dia? Parcelas vencidas até hoje x pago até hoje.
  let parcelasVencidas = 0;
  let esperadoPago = 0;
  for (const r of projecao) {
    if (r.venc > hoje) break;
    if (!r.cobra) continue;
    parcelasVencidas++;
    esperadoPago = round2(esperadoPago + c.parcela);
  }
  const pagoAteHoje = round2(
    lancs.filter((l) => l.tipo === "pagamento" && l.data <= hoje).reduce((s, l) => s + l.valor, 0)
  );
  const quitado = totalEnviado >= c.valor_total - 0.005 && saldoHoje <= 0.005 && totalPago > 0;
  const atrasoPagamento = quitado ? 0 : Math.max(0, round2(esperadoPago - pagoAteHoje));

  const envioEsperadoHoje = cicloAtual > 0 ? planCum(cicloAtual) : 0;
  const envioPendente = Math.max(0, round2(envioEsperadoHoje - totalEnviado));

  // próximos eventos
  const proxParcela = quitado
    ? null
    : projecao.find((r) => r.pagPrev > 0 && (r.venc >= hoje || r.k >= cicloAtual)) || null;
  const proxEnvio =
    totalEnviado >= c.valor_total - 0.005
      ? null
      : projecao.find((r) => r.envioPrev > 0) || null;

  return {
    semInicio: false,
    config: c,
    inicio,
    diaVenc,
    cicloAtual,
    hoje,
    totalEnviado,
    faltaEnviar: Math.max(0, round2(c.valor_total - totalEnviado)),
    envioEsperadoHoje,
    envioPendente,
    totalPago,
    pagoAteHoje,
    numPagamentos: lancs.filter((l) => l.tipo === "pagamento").length,
    saldoHoje,
    jurosAteHoje,
    parcelasVencidas,
    esperadoPago,
    atrasoPagamento,
    emDia: atrasoPagamento <= 0.005,
    quitado,
    proxParcela: proxParcela && { venc: proxParcela.venc, valor: proxParcela.pagPrev, k: proxParcela.k },
    proxEnvio: proxEnvio && { data: proxEnvio.ini, valor: proxEnvio.envioPrev, k: proxEnvio.k },
    primeiraParcela: (projecao.find((r) => r.cobra) || {}).venc || null,
    quitacaoPrevista: nuncaQuita ? null : ultima.venc,
    mesesTotais: nuncaQuita ? null : ultima.k,
    mesesRestantes: nuncaQuita ? null : Math.max(0, ultima.k - Math.max(cicloAtual, 0)),
    nuncaQuita,
    totalPrevistoPago,
    jurosTotalPrevisto,
    extrato,
    projecao,
    plano: semPlano ? null : planoContratado(c, inicio),
  };
}

// ---------- antecipação ----------
// Pagar um valor extra hoje (além da parcela do mês) abate o saldo; a parcela de 3.000 continua
// e a dívida termina antes. Economia = juros que deixam de existir.
export function simularExtra(configBruta, lancamentos, hoje, extra) {
  const base = calcular(configBruta, lancamentos, hoje, true);
  if (base.semInicio || !(extra > 0)) return null;
  const com = calcular(
    configBruta,
    [...lancamentos, { tipo: "pagamento", data: hoje, valor: extra }],
    hoje,
    true
  );
  return {
    extra: round2(extra),
    economiaJuros: round2(base.jurosTotalPrevisto - com.jurosTotalPrevisto),
    mesesAMenos: (base.mesesTotais ?? 0) - (com.mesesTotais ?? 0),
    quitacaoAntes: base.quitacaoPrevista,
    quitacaoDepois: com.quitacaoPrevista,
    totalAntes: base.totalPrevistoPago,
    totalDepois: com.totalPrevistoPago,
    quitaAgora: com.mesesTotais != null && com.mesesTotais <= Math.max(base.cicloAtual, 1) && com.faltaEnviar <= 0.005,
  };
}

// Valor de hoje das últimas n parcelas (trazidas a valor presente pelos juros do contrato).
// Pagar esse valor agora elimina exatamente as n últimas parcelas.
export function valorAnteciparParcelas(calc, n) {
  if (!calc || calc.semInicio || !n) return { valor: 0, nominal: 0, parcelas: [] };
  const futuras = calc.projecao.filter((r) => r.k > calc.cicloAtual && r.pagamento > 0);
  const ultimas = futuras.slice(-n);
  const t = calc.config.taxa_mensal;
  return {
    valor: round2(ultimas.reduce((s, r) => s + r.pagamento / Math.pow(1 + t, r.k - calc.cicloAtual), 0)),
    nominal: round2(ultimas.reduce((s, r) => s + r.pagamento, 0)),
    parcelas: ultimas,
  };
}

export function parcelasFuturas(calc) {
  if (!calc || calc.semInicio) return 0;
  return calc.projecao.filter((r) => r.k > calc.cicloAtual && r.pagamento > 0).length;
}
