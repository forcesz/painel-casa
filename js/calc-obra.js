// Contas da obra: pedreiro, gastos e dias úteis. Funções puras (testes/obra.test.mjs).
import { round2, parseISO, toISO, hojeISO } from "./calculo.js";

// ------------------------------------------------------------------ datas
const utc = (iso) => {
  const p = parseISO(iso);
  return Date.UTC(p.a, p.m - 1, p.d);
};
const deUTC = (t) => {
  const d = new Date(t);
  return toISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
};
export const somarDias = (iso, n) => deUTC(utc(iso) + n * 86400000);
export const diasEntre = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);

function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return toISO(ano, mes, dia);
}
const cacheFeriados = new Map();
export function feriados(ano) {
  if (cacheFeriados.has(ano)) return cacheFeriados.get(ano);
  const p = pascoa(ano);
  const s = new Set([
    ...["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-19", "12-25"].map((md) => `${ano}-${md}`), // 19/12: emancipação do PR
    somarDias(p, -48), somarDias(p, -47), // carnaval
    somarDias(p, -2), // sexta-feira santa
    somarDias(p, 60), // Corpus Christi
  ]);
  cacheFeriados.set(ano, s);
  return s;
}
export function diaUtil(iso) {
  const w = new Date(utc(iso)).getUTCDay();
  return w !== 0 && w !== 6 && !feriados(+iso.slice(0, 4)).has(iso);
}
// Dias úteis depois de `de` até `ate` (inclusive).
export function diasUteisEntre(de, ate) {
  let n = 0;
  for (let d = somarDias(de, 1); d <= ate; d = somarDias(d, 1)) if (diaUtil(d)) n++;
  return n;
}
export function somarDiasUteis(de, n) {
  let d = de;
  while (n > 0) {
    d = somarDias(d, 1);
    if (diaUtil(d)) n--;
  }
  return d;
}

// ------------------------------------------------------------------ pedreiro
export function calcularPedreiro(contrato, pagamentosBrutos, hoje = hojeISO()) {
  const c = {
    ...contrato,
    valor_total: Number(contrato.valor_total),
    valor_parcela: Number(contrato.valor_parcela),
    num_parcelas: Number(contrato.num_parcelas),
    intervalo_dias: Number(contrato.intervalo_dias || 7),
  };
  const pags = pagamentosBrutos.filter((p) => !p.excluido_em).map((p) => ({ ...p, valor: Number(p.valor) }));
  const pago = round2(pags.reduce((s, p) => s + p.valor, 0));
  const vencimentos = Array.from({ length: c.num_parcelas }, (_, i) => somarDias(c.inicio, i * c.intervalo_dias));
  const vencidas = hoje < c.inicio ? 0 : vencimentos.filter((v) => v <= hoje).length;
  const previstoHoje = round2(Math.min(c.valor_total, vencidas * c.valor_parcela));
  const etapas = (c.etapas || []).map((e) => {
    const pg = round2(pags.filter((p) => Number(p.etapa) === Number(e.n)).reduce((s, p) => s + p.valor, 0));
    return { ...e, valor: Number(e.valor), pago: pg, falta: Math.max(0, round2(Number(e.valor) - pg)) };
  });
  const etapaAtual = etapas.find((e) => e.falta > 0.005)?.n ?? etapas[etapas.length - 1]?.n ?? 1;
  const proxima = vencimentos.find((v) => v >= hoje) || null;
  const falta = Math.max(0, round2(c.valor_total - pago));
  return {
    contrato: c,
    pago,
    falta,
    numPagamentos: pags.length,
    parcelasEquivalentes: c.valor_parcela ? Math.round((pago / c.valor_parcela) * 10) / 10 : 0,
    vencimentos,
    vencidas,
    previstoHoje,
    diferenca: round2(pago - previstoHoje), // + adiantado, − atrás do cronograma
    etapas,
    etapaAtual,
    proximaData: falta > 0.005 ? proxima : null,
    proximoValor: Math.min(c.valor_parcela, falta),
    retencao: c.valor_parcela, // última parcela fica retida até a vistoria (cláusula 3.4)
    diasParaEntrega: c.fim_previsto ? diasEntre(hoje, c.fim_previsto) : null,
    semanaAtual: hoje < c.inicio ? 0 : Math.floor(diasEntre(c.inicio, hoje) / 7) + 1,
    quitado: falta <= 0.005,
  };
}

// ------------------------------------------------------------------ gastos
export function calcularGastos(orcamento, gastosBrutos) {
  const gastos = gastosBrutos.filter((g) => !g.excluido_em).map((g) => ({ ...g, valor: Number(g.valor) }));
  const total = round2(gastos.reduce((s, g) => s + g.valor, 0));
  const previsto = round2(orcamento.reduce((s, o) => s + Number(o.valor_previsto || 0), 0));
  const cats = new Map(orcamento.map((o) => [o.categoria, { categoria: o.categoria, previsto: Number(o.valor_previsto || 0), gasto: 0, notas: 0 }]));
  for (const g of gastos) {
    if (!cats.has(g.categoria)) cats.set(g.categoria, { categoria: g.categoria, previsto: 0, gasto: 0, notas: 0 });
    const c = cats.get(g.categoria);
    c.gasto = round2(c.gasto + g.valor);
    c.notas++;
  }
  const porCategoria = [...cats.values()].map((c) => ({
    ...c,
    saldo: round2(c.previsto - c.gasto),
    pct: c.previsto ? c.gasto / c.previsto : null,
  }));
  const meses = new Map();
  for (const g of gastos) {
    const m = g.data.slice(0, 7);
    meses.set(m, round2((meses.get(m) || 0) + g.valor));
  }
  const fornecedores = new Map();
  for (const g of gastos) {
    const f = (g.fornecedor || "Sem fornecedor").trim();
    const e = fornecedores.get(f) || { fornecedor: f, total: 0, notas: 0 };
    e.total = round2(e.total + g.valor);
    e.notas++;
    fornecedores.set(f, e);
  }
  return {
    total,
    previsto,
    saldo: round2(previsto - total),
    numNotas: gastos.length,
    porCategoria,
    porMes: [...meses.entries()].sort().map(([mes, total]) => ({ mes, total })),
    porFornecedor: [...fornecedores.values()].sort((a, b) => b.total - a.total),
  };
}
