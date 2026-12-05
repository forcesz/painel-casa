// Gastos da obra: foto da nota → (QR Code do cupom lido sozinho) → categoria → totais x orçamento.
import { calcularGastos } from "../calc-obra.js";
import { calcEmprestimo } from "./emprestimo.js";
import { calcPedreiro } from "./pedreiro.js";
import {
  $, esc, R$, N, I, dataBR, mesAnoLongo, quandoBR, lerValor, valorParaCampo, aviso, abrirModal, fecharModal, cabModal,
  seletorHTML, ligarSeletor, miniatura, chip, segmentos,
} from "../ui.js";
import { baixarTabela } from "./emprestimo.js";
import { round2 } from "../calculo.js";
import { resumoFornecedor, orcamentoDe, melhorDoItem } from "../cotacoes.js";

const M = "gastos";
const FORMAS = ["PIX", "Cartão de débito", "Cartão de crédito", "Dinheiro", "Boleto", "Transferência"];

// palavra na descrição do item → categoria do orçamento
const PISTAS = [
  [/cimento|areia|brita|pedrisco|tijolo|bloco|\bcal\b|argamassa|vedacit|impermeab|neutrol|concreto|reboco/i, "Alvenaria, agregados e cimento"],
  [/ferro|vergalh|arame|treli|coluna pronta|sapata|estribo|a[çc]o\b|tela soldada/i, "Aço e ferragem"],
  [/t[aá]bua|pinus|sarrafo|compensado|madeirit|forma/i, "Madeira para forma"],
  [/telha|cumeeira|goiva|forro|cedrinho|viga|caibro|pontalete|ripa|prego|fita.*veda/i, "Cobertura, telhado e forro"],
  [/tubo|cano|pvc|joelho|luva|registro|caixa d|gordura|esgoto|sif[aã]o|conex|t[eê] \d|soldável/i, "Hidráulica e esgoto"],
  [/\bfio\b|cabo flex|disjuntor|eletroduto|conduite|tomada|interruptor|caixa 4x|quadro de dist/i, "Elétrica"],
  [/disco|andaime|serra|broca|l[aâ]mina/i, "Ferramentas, discos e andaime"],
  [/ca[çc]amba|entulho/i, "Caçamba e entulho"],
  [/frete|entrega/i, "Frete"],
  [/piso|porcelanato|azulejo|rejunte|tinta|massa corrida|lou[çc]a|metais/i, "Acabamento"],
];
export function sugerirCategoria(itens, categorias) {
  const soma = new Map();
  for (const it of itens || []) {
    const cat = PISTAS.find(([re]) => re.test(it.descricao || ""))?.[1];
    if (cat && categorias.includes(cat)) soma.set(cat, (soma.get(cat) || 0) + Number(it.total || it.preco_unitario * it.quantidade || 0));
  }
  return [...soma.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

// ------------------------------------------------------------------ leitura do QR Code
let jsQR = null;
async function lerQR(file) {
  const bmp = await createImageBitmap(file);
  if ("BarcodeDetector" in window) {
    try {
      const r = await new BarcodeDetector({ formats: ["qr_code"] }).detect(bmp);
      if (r[0]?.rawValue) return r[0].rawValue;
    } catch {}
  }
  jsQR ??= (await import("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/+esm")).default;
  for (const max of [1600, 1000, 2400]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k);
    cv.height = Math.round(bmp.height * k);
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.drawImage(bmp, 0, 0, cv.width, cv.height);
    const r = jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: "attemptBoth" });
    if (r?.data) return r.data;
  }
  return null;
}

// ------------------------------------------------------------------ telas
function vResumo(ctx) {
  const g = calcularGastos(ctx.d.orcamento, ctx.d.gastos);
  const pctTot = g.previsto ? Math.min(100, (g.total / g.previsto) * 100) : 0;
  const maxMes = Math.max(1, ...g.porMes.map((m) => m.total));
  const emp = ctx.pode("emprestimo") ? calcEmprestimo(ctx) : null;
  const ped = ctx.pode("pedreiro") ? calcPedreiro(ctx) : null;
  const custo = round2(g.total + (ped?.pago || 0));
  return `
    <div class="cartao">
      <h2>Gasto com material</h2>
      <div class="grande">${R$(g.total)}</div>
      <div class="sub">${g.numNotas} nota(s) · orçamento ${R$(g.previsto)}</div>
      <div class="barra-prog ${g.total > g.previsto ? "estourou" : ""}"><div style="width:${pctTot}%"></div></div>
      <div class="linha-info"><span>${g.saldo >= 0 ? "Sobra no orçamento" : "Acima do orçamento"}</span><b class="num ${g.saldo < 0 ? "negativo" : ""}">${R$(Math.abs(g.saldo))}</b></div>
    </div>
    ${ped || emp ? `<div class="cartao">
      <h2>Custo da obra até agora</h2>
      <div class="linha-info"><span>Material</span><b class="num">${R$(g.total)}</b></div>
      ${ped ? `<div class="linha-info"><span>Pedreiro (pago)</span><b class="num">${R$(ped.pago)}</b></div>` : ""}
      <div class="linha-info"><span><b>Total gasto</b></span><b class="num">${R$(custo)}</b></div>
      ${emp && !emp.semInicio ? `<div class="linha-info"><span>Recebido do empréstimo</span><b class="num">${R$(emp.totalEnviado)}</b></div>
        <div class="linha-info"><span>${emp.totalEnviado - custo >= 0 ? "Sobra do empréstimo" : "Gasto além do empréstimo"}</span><b class="num ${emp.totalEnviado - custo < 0 ? "negativo" : "positivo"}">${R$(Math.abs(emp.totalEnviado - custo))}</b></div>` : ""}
    </div>` : ""}
    <div class="cartao">
      <h2>Por categoria</h2>
      ${g.porCategoria.filter((c) => c.previsto || c.gasto).map((c) => `
        <div class="etapa">
          <div class="topo-l"><b>${esc(c.categoria)}</b><span class="num ${c.previsto && c.gasto > c.previsto ? "negativo" : ""}">${R$(c.gasto)}</span></div>
          ${c.previsto ? `<div class="barra-prog fina ${c.gasto > c.previsto ? "estourou" : ""}"><div style="width:${Math.min(100, (c.gasto / c.previsto) * 100)}%"></div></div>
            <div class="sub">${Math.round((c.gasto / c.previsto) * 100)}% de ${R$(c.previsto)}${c.gasto > c.previsto ? ` · passou ${R$(c.gasto - c.previsto)}` : ` · sobra ${R$(c.previsto - c.gasto)}`}</div>`
            : `<div class="sub">sem valor no orçamento · ${c.notas} nota(s)</div>`}
        </div>`).join("")}
    </div>
    ${g.porMes.length ? `<div class="cartao"><h2>Por mês</h2>${g.porMes.map((m) => `
      <div class="barra-mes"><span>${mesAnoLongo(m.mes + "-01")}</span><div class="barra-prog fina"><div style="width:${(m.total / maxMes) * 100}%"></div></div><b class="num">${R$(m.total)}</b></div>`).join("")}</div>` : ""}
    ${g.porFornecedor.length ? `<div class="cartao"><h2>Onde mais compramos</h2>${g.porFornecedor.slice(0, 8).map((f) => `
      <div class="linha-info"><span>${esc(f.fornecedor)} <span class="sub">(${f.notas})</span></span><b class="num">${R$(f.total)}</b></div>`).join("")}</div>` : ""}`;
}

function vNotas(ctx) {
  const e = ctx.estado;
  const cats = ctx.d.orcamento.map((o) => o.categoria);
  const busca = (e.gBusca || "").toLowerCase();
  let lista = [...ctx.d.gastos].filter((g) => e.gExcl || !g.excluido_em).reverse();
  if (e.gCat) lista = lista.filter((g) => g.categoria === e.gCat);
  if (busca) lista = lista.filter((g) => [g.fornecedor, g.descricao, g.obs, ...(g.itens || []).map((i) => i.descricao)].join(" ").toLowerCase().includes(busca));
  const total = round2(lista.filter((g) => !g.excluido_em).reduce((s, g) => s + Number(g.valor), 0));
  return `
    <div class="filtros nao-imprimir">
      <input type="search" id="g-busca" placeholder="Buscar loja ou item…" value="${esc(e.gBusca || "")}">
      <select id="g-cat"><option value="">Todas as categorias</option>${cats.map((c) => `<option ${c === e.gCat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    </div>
    <div class="botoes-linha nao-imprimir">
      <span class="sub">${lista.length} nota(s) · <b>${R$(total)}</b></span>
      <button class="btn peq" data-acao="${M}:csv">Planilha</button>
      ${ctx.d.gastos.some((g) => g.excluido_em) ? `<button class="btn peq sem-borda" data-acao="${M}:excl">${e.gExcl ? "Esconder" : "Mostrar"} excluídas</button>` : ""}
    </div>
    <div class="cartao">${lista.length ? lista.map((g) => cardGasto(ctx, g)).join("") : `<div class="vazio">Nenhuma nota${busca || e.gCat ? " com esse filtro" : " ainda. Toque em “Lançar nota”"}.</div>`}</div>`;
}

function cardGasto(ctx, g) {
  const fotos = ctx.anexosDe(g.id, M);
  return `
  <div class="lanc gasto ${g.excluido_em ? "excluido" : ""}">
    <div class="ico">${I.nota}</div>
    <div class="corpo">
      <div class="topo-l"><span class="titulo">${esc(g.fornecedor || "Sem fornecedor")}</span><span class="valor">${R$(g.valor)}</span></div>
      <div class="meta">${dataBR(g.data)} · ${esc(g.categoria)}${g.forma_pagamento ? ` · ${esc(g.forma_pagamento)}` : ""}${g.chave_nfce ? " · NFC-e" : ""}${g.excluido_em ? ` · EXCLUÍDA` : ""}</div>
      ${g.descricao ? `<div class="obs">${esc(g.descricao)}</div>` : ""}
      ${g.itens?.length ? `<details class="itens"><summary>${g.itens.length} item(ns)</summary><table>${g.itens.map((i) =>
        `<tr><td>${esc(i.descricao)}</td><td>${N(i.quantidade).replace(/,00$/, "")} ${esc(i.unidade || "")}</td><td>${N(i.total ?? i.preco_unitario * i.quantidade)}</td></tr>`).join("")}</table></details>` : ""}
      ${fotos.length ? `<div class="miniaturas">${fotos.map((a) => miniatura(a, g.id)).join("")}</div>` : g.excluido_em ? "" : `<div class="meta falta">Sem foto da nota</div>`}
      ${!g.excluido_em && ctx.podeEditar(M) ? `<div class="acoes-l"><button class="btn peq" data-acao="${M}:anexar" data-id="${g.id}">${I.clipe} Anexar</button>
        <button class="btn peq sem-borda" data-acao="${M}:editar" data-id="${g.id}">Editar</button></div>` : ""}
    </div>
  </div>`;
}

function vOrcamento(ctx) {
  const g = calcularGastos(ctx.d.orcamento, ctx.d.gastos);
  const pode = ctx.podeEditar(M);
  return `
    <div class="cartao">
      <h2>Orçamento de material</h2>
      ${baseOrcamento(ctx)}
      <form id="form-orc">
        <table class="orc"><thead><tr><th>Categoria</th><th>Previsto</th><th>Gasto</th></tr></thead><tbody>
          ${ctx.d.orcamento.map((o) => {
            const c = g.porCategoria.find((x) => x.categoria === o.categoria);
            return `<tr><td>${esc(o.categoria)}</td><td>${pode ? `<input type="text" inputmode="decimal" name="${esc(o.categoria)}" value="${valorParaCampo(o.valor_previsto)}">` : N(o.valor_previsto)}</td><td>${N(c?.gasto || 0)}</td></tr>`;
          }).join("")}
          <tr class="total"><td>Total</td><td>${N(g.previsto)}</td><td>${N(g.total)}</td></tr>
        </tbody></table>
        ${pode ? `<div class="botoes-linha" style="margin-top:12px"><button class="btn prim" type="submit">Salvar orçamento</button>
          <button class="btn" type="button" data-acao="${M}:novaCat">Nova categoria</button></div>` : ""}
      </form>
    </div>`;
}

function baseOrcamento(ctx) {
  const cot = ctx.d.cotacoes?.dados;
  const f = cot?.fornecedores?.find((x) => x.id === cot.escolhido);
  if (!f) return `<p class="sub" style="margin-top:0">Ajuste os valores conforme as cotações.</p>`;
  return `<p class="sub" style="margin-top:0">Material bruto pela cotação <b>${esc(f.nome)} nº ${esc(f.numero)}</b>, corrigida (${R$(resumoFornecedor(cot, f.id).ajustado)}).
    Para trocar, vá em <a href="#${M}/cotacoes">Cotações</a>. Elétrica e acabamento ainda sem cotação.</p>`;
}

// ------------------------------------------------------------------ cotações
function vCotacoes(ctx) {
  const cot = ctx.d.cotacoes?.dados;
  if (!cot?.fornecedores?.length) return `<div class="cartao"><div class="vazio">Nenhuma cotação cadastrada.</div></div>`;
  const pode = ctx.podeEditar(M);
  const forn = cot.fornecedores.map((f) => resumoFornecedor(cot, f.id)).sort((a, b) => a.ajustado - b.ajustado);
  const menor = forn[0].ajustado;
  const nomeCurto = Object.fromEntries(cot.fornecedores.map((f) => [f.id, f.curto || f.nome]));
  const ids = forn.map((f) => f.id);
  const ganhos = Object.fromEntries(ids.map((id) => [id, 0]));
  cot.itens.forEach((it) => { const m = melhorDoItem(it); if (m) ganhos[m]++; });
  return `
    <div class="cartao">
      <h2>${esc(cot.titulo || "Cotações")}</h2>
      <p class="sub" style="margin-top:0">“Corrigido” = total do documento consertando telhas erradas, itens faltando e duplicados, para comparar todos pela mesma lista.</p>
      ${forn.map((f, i) => `
        <div class="cotacao ${f.id === cot.escolhido ? "escolhida" : ""}">
          <div class="topo-l"><b>${i + 1}º ${esc(f.nome)}</b><span class="num">${R$(f.ajustado)}</span></div>
          <div class="meta">${esc(f.local)} · nº ${esc(f.numero)} · ${dataBR(f.data)}${f.ajustado > menor ? ` · <span class="negativo">+${R$(f.ajustado - menor)}</span>` : ""}</div>
          <div class="linha-info"><span>No documento${f.frete ? ` (com frete ${R$(f.frete)})` : ""}</span><b class="num">${R$(f.total_doc)}</b></div>
          ${(f.ajustes || []).map((a) => `<div class="linha-info"><span class="sub">${a.valor > 0 ? "+" : "−"} ${esc(a.motivo)}</span><b class="num sub">${R$(Math.abs(a.valor))}</b></div>`).join("")}
          ${f.obs_total ? `<div class="sub">${esc(f.obs_total)}</div>` : ""}
          <details><summary>${f.problemas.length} problema(s) · ${f.positivos?.length || 0} ponto(s) bom(ns) · melhor preço em ${ganhos[f.id]} item(ns)</summary>
            <ul class="lista-cot">${f.problemas.map((p) => `<li>${p}</li>`).join("")}</ul>
            ${f.positivos?.length ? `<ul class="lista-cot bom">${f.positivos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
            ${f.extra ? `<p class="sub">${esc(f.extra)}</p>` : ""}
          </details>
          ${f.id === cot.escolhido ? `<div class="chip ok">Base do orçamento</div>`
            : pode ? `<button class="btn peq" data-acao="${M}:usarCotacao" data-id="${f.id}">Usar como orçamento</button>` : ""}
        </div>`).join("")}
    </div>
    <div class="cartao">
      <h2>Item a item</h2>
      <p class="sub" style="margin-top:0">Valor total de cada item no documento. <b class="melhor-txt">Verde</b> = menor preço entre os que cotaram certo; <s>riscado</s> = cotou errado ou faltando.</p>
      <div class="rolar-x"><table class="cot">
        <thead><tr><th>Item</th>${ids.map((id) => `<th>${esc(nomeCurto[id])}</th>`).join("")}</tr></thead>
        <tbody>${cot.itens.map((it) => {
          const m = melhorDoItem(it);
          return `<tr><td><b>${it.n}.</b> ${esc(it.material)} <small>${esc(it.qtd)}</small></td>${ids.map((id) => {
            const v = Number(it.v[id] || 0);
            const erro = (it.erro || []).includes(id);
            const nota = it.nota?.[id];
            return `<td class="${id === m ? "melhor" : ""}">${erro ? `<s>${v ? N(v) : "—"}</s>` : N(v)}${nota ? `<small>${esc(nota)}</small>` : ""}</td>`;
          }).join("")}</tr>`;
        }).join("")}
          <tr class="total"><td>No documento</td>${ids.map((id) => `<td>${N(forn.find((f) => f.id === id).total_doc)}</td>`).join("")}</tr>
          <tr class="total"><td>Corrigido</td>${ids.map((id) => `<td>${N(forn.find((f) => f.id === id).ajustado)}</td>`).join("")}</tr>
        </tbody></table></div>
    </div>
    <div class="cartao">
      <h2>Lista pedida aos fornecedores</h2>
      ${(cot.lista || []).map((l) => `<details class="itens"><summary>${esc(l.grupo)}</summary><p class="sub">${esc(l.texto)}</p></details>`).join("")}
    </div>`;
}

async function usarCotacao(ctx, id) {
  const cot = ctx.d.cotacoes.dados;
  const f = resumoFornecedor(cot, id);
  const orc = orcamentoDe(cot, id);
  if (!confirm(`Usar a cotação ${f.nome} (${R$(f.ajustado)} corrigida) como orçamento do material bruto?\n\nAs categorias ${[...orc.keys()].join(", ")} recebem os valores dessa cotação. As outras (elétrica, acabamento…) ficam como estão.`)) return;
  const linhas = [...orc.entries()].map(([categoria, valor_previsto]) => {
    const o = ctx.d.orcamento.find((x) => x.categoria === categoria);
    return { categoria, valor_previsto, ordem: o?.ordem ?? ctx.d.orcamento.length + 1 };
  });
  // categorias do material bruto que essa cotação não tem (ex.: frete) voltam a zero
  const cotadas = new Set(cot.itens.map((it) => it.categoria).concat("Frete"));
  for (const o of ctx.d.orcamento) if (cotadas.has(o.categoria) && !orc.has(o.categoria)) linhas.push({ categoria: o.categoria, valor_previsto: 0, ordem: o.ordem });
  try {
    await ctx.dados.upsert("orcamento", linhas);
    await ctx.dados.atualizar("cotacoes", 1, { dados: { ...cot, escolhido: id } });
    aviso(`Orçamento agora pela ${f.nome}.`);
    ctx.recarregar();
  } catch (e) {
    aviso(e.message, true);
  }
}

// ------------------------------------------------------------------ formulário
export function modalGasto(ctx, g = null, arquivos = []) {
  const editando = !!g;
  const cats = ctx.d.orcamento.map((o) => o.categoria);
  let itens = g?.itens ? [...g.itens] : [];
  let chave = g?.chave_nfce || null;
  const caixa = abrirModal(`${cabModal(editando ? "Editar nota" : "Lançar nota / gasto")}
    <form id="form-gasto">
      ${editando ? "" : seletorHTML("nota", { rotulo: "Foto da nota", dica: "Cupom com QR Code: o portal lê a nota sozinho. Nota grande (DANFE): preencha abaixo." })}
      <div id="qr-status"></div>
      ${editando ? "" : `<details class="nao-imprimir" id="det-link"><summary class="sub" style="cursor:pointer">${I.qr} Colar o link do QR Code</summary>
        <div class="linha-campo"><input type="url" id="link-qr" placeholder="http://www.fazenda.pr.gov.br/nfce/qrcode?p=…"><button type="button" class="btn" id="ler-link">Ler</button></div></details>`}
      <label class="campo"><span>Valor total</span><input class="valor" type="text" inputmode="decimal" name="valor" required value="${valorParaCampo(g?.valor)}" placeholder="0,00"></label>
      <div class="grade-2" style="gap:0 14px">
        <label class="campo"><span>Data</span><input type="date" name="data" required value="${g?.data || ctx.hoje}" max="${ctx.hoje}"></label>
        <label class="campo"><span>Pagamento</span><select name="forma_pagamento"><option value="">—</option>${FORMAS.map((f) => `<option ${g?.forma_pagamento === f ? "selected" : ""}>${f}</option>`).join("")}</select></label>
      </div>
      <label class="campo"><span>Loja / fornecedor</span><input type="text" name="fornecedor" list="lista-forn" value="${esc(g?.fornecedor || "")}" placeholder="Ex.: Casa do Construtor">
        <datalist id="lista-forn">${[...new Set(ctx.d.gastos.map((x) => x.fornecedor).filter(Boolean))].map((f) => `<option value="${esc(f)}">`).join("")}</datalist></label>
      <label class="campo"><span>Categoria</span><select name="categoria">${cats.map((c) => `<option ${(g?.categoria || "Outros") === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
      <label class="campo"><span>O que foi comprado</span><input type="text" name="descricao" value="${esc(g?.descricao || "")}" placeholder="Ex.: 40 sacos de cimento e 3 m³ de areia"></label>
      <div id="itens-lidos"></div>
      <label class="campo"><span>Observação (opcional)</span><textarea name="obs">${esc(g?.obs || "")}</textarea></label>
      <div class="progresso-envio" id="progresso"></div>
      <div class="rodape">
        ${editando ? `<button type="button" class="btn perigo" id="excluir">Excluir</button>` : ""}
        <button type="submit" class="btn prim">${editando ? "Salvar" : "Lançar"}</button>
      </div>
    </form>`);
  const form = $("#form-gasto", caixa);
  const f = form.elements;
  const status = $("#qr-status", caixa);
  const desenharItens = () => {
    $("#itens-lidos", caixa).innerHTML = itens.length
      ? `<details class="itens" open><summary>${itens.length} item(ns) da nota</summary><table>${itens.map((i) =>
          `<tr><td>${esc(i.descricao)}</td><td>${N(i.quantidade).replace(/,00$/, "")} ${esc(i.unidade || "")}</td><td>${N(i.total ?? i.preco_unitario * i.quantidade)}</td></tr>`).join("")}</table></details>`
      : "";
  };
  desenharItens();

  const aplicarCupom = (r) => {
    if (ctx.d.gastos.some((x) => x.chave_nfce && x.chave_nfce === r.chave && !x.excluido_em)) {
      status.innerHTML = `<div class="faixa erro"><div><strong>Esta nota já foi lançada.</strong></div></div>`;
      return;
    }
    itens = r.itens || [];
    chave = r.chave || null;
    f.valor.value = valorParaCampo(r.total);
    if (r.data) f.data.value = r.data;
    if (r.fornecedor) f.fornecedor.value = r.fornecedor;
    if (r.forma_pagamento && FORMAS.includes(r.forma_pagamento)) f.forma_pagamento.value = r.forma_pagamento;
    const cat = sugerirCategoria(itens, cats);
    if (cat) f.categoria.value = cat;
    if (!f.descricao.value) f.descricao.value = itens.slice(0, 3).map((i) => i.descricao).join(", ") + (itens.length > 3 ? ` e mais ${itens.length - 3}` : "");
    desenharItens();
    status.innerHTML = `<div class="faixa info"><div><strong>Nota lida pela Sefaz-PR ${I.ok}</strong>${itens.length} item(ns) · ${R$(r.total)}${cat ? ` · categoria sugerida: ${esc(cat)}` : ""}. Confira e toque em Lançar.</div></div>`;
  };
  const consultar = async (url) => {
    status.innerHTML = `<div class="faixa info"><div>Consultando a nota na Sefaz-PR…</div></div>`;
    try {
      aplicarCupom(await ctx.dados.funcao("nfce", { url }));
    } catch (e) {
      status.innerHTML = `<div class="faixa alerta"><div><strong>Não consegui ler a nota</strong>${esc(e.message)} Preencha os campos abaixo.</div></div>`;
    }
  };
  const sel = editando ? null : ligarSeletor(caixa, "nota", {
    aoAdicionar: async (novos) => {
      if (chave) return;
      for (const file of novos.filter((x) => x.type.startsWith("image/"))) {
        status.innerHTML = `<div class="faixa info"><div>Procurando o QR Code na foto…</div></div>`;
        let txt = null;
        try {
          txt = await lerQR(file);
        } catch {}
        if (txt && /fazenda\.pr\.gov\.br\/nfce\/qrcode/i.test(txt)) return consultar(txt);
        if (txt && /nfce|qrcode/i.test(txt)) {
          status.innerHTML = `<div class="faixa alerta"><div><strong>Cupom de outro estado</strong>Só a Sefaz-PR é consultada. Preencha abaixo.</div></div>`;
          return;
        }
      }
      status.innerHTML = `<div class="faixa neutra"><div>Sem QR Code de cupom na foto: preencha valor, loja e categoria abaixo.</div></div>`;
    },
  });
  if (arquivos.length) sel.adicionar(arquivos);
  $("#ler-link", caixa)?.addEventListener("click", () => {
    const u = $("#link-qr", caixa).value.trim();
    if (u) consultar(u);
  });

  $("#excluir", caixa)?.addEventListener("click", async () => {
    if (!confirm("Excluir esta nota? Ela continua no histórico.")) return;
    await ctx.dados.atualizar("gastos", g.id, { excluido_em: new Date().toISOString(), chave_nfce: null });
    fecharModal();
    aviso("Nota excluída.");
    ctx.recarregar();
  });
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const valor = lerValor(f.valor.value);
    if (!(valor > 0)) return aviso("Informe o valor.", true);
    if (!f.data.value || f.data.value > ctx.hoje) return aviso("Confira a data.", true);
    const campos = {
      valor, data: f.data.value, fornecedor: f.fornecedor.value.trim() || null, categoria: f.categoria.value,
      forma_pagamento: f.forma_pagamento.value || null, descricao: f.descricao.value.trim() || null, obs: f.obs.value.trim() || null,
      itens: itens.length ? itens : null, chave_nfce: chave,
    };
    if (!editando && !sel.arquivos().length && !confirm("Lançar sem foto da nota?")) return;
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true;
    btn.textContent = "Salvando…";
    try {
      if (editando) await ctx.dados.atualizar("gastos", g.id, campos);
      else {
        const novo = await ctx.dados.inserir("gastos", { ...campos, criado_por: ctx.d.uid });
        try {
          await ctx.enviarAnexos(M, novo.id, sel.arquivos(), { tipo: "nota", data_ref: campos.data }, (t) => ($("#progresso", caixa).textContent = t));
        } catch (e) {
          aviso(`Nota salva, mas a foto não subiu: ${e.message}`, true);
        }
      }
      fecharModal();
      aviso(editando ? "Alteração salva." : `Lançado: ${R$(valor)} em ${campos.categoria}.`);
      ctx.recarregar();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = editando ? "Salvar" : "Lançar";
      aviso(e.message, true);
    }
  });
}

function modalAnexar(ctx, id) {
  const g = ctx.d.gastos.find((x) => x.id === id);
  const caixa = abrirModal(`${cabModal("Anexar à nota")}<p class="sub" style="margin-top:0">${esc(g.fornecedor || "")} · ${R$(g.valor)}</p>
    ${seletorHTML("nota")}<div class="progresso-envio" id="progresso"></div><div class="rodape"><button class="btn prim" id="enviar">Enviar</button></div>`);
  const sel = ligarSeletor(caixa, "nota");
  $("#enviar", caixa).addEventListener("click", async (ev) => {
    if (!sel.arquivos().length) return aviso("Escolha a foto ou o PDF.", true);
    ev.target.disabled = true;
    try {
      await ctx.enviarAnexos(M, id, sel.arquivos(), { tipo: "nota", data_ref: g.data }, (t) => ($("#progresso", caixa).textContent = t));
      fecharModal();
      ctx.recarregar();
    } catch (e) {
      ev.target.disabled = false;
      aviso(e.message, true);
    }
  });
}

const SUBS = [["resumo", "Resumo"], ["notas", "Notas"], ["cotacoes", "Cotações"], ["orcamento", "Orçamento"]];

export default {
  id: M,
  titulo: "Gastos da obra",
  curto: "Gastos",
  icone: I.nota,
  naBarra: true,
  visivel: (ctx) => ctx.pode(M),
  cartaoInicio(ctx) {
    const g = calcularGastos(ctx.d.orcamento, ctx.d.gastos);
    return `<a class="cartao cartao-mod" href="#${M}">
      <div class="cab-mod">${I.nota}<h2>Gastos com material</h2>${I.seta}</div>
      <div class="medio">${R$(g.total)} <span class="sub">de ${R$(g.previsto)} previstos</span></div>
      <div class="barra-prog fina ${g.total > g.previsto ? "estourou" : ""}"><div style="width:${g.previsto ? Math.min(100, (g.total / g.previsto) * 100) : 0}%"></div></div>
      <div class="sub">${g.numNotas} nota(s)</div>
    </a>`;
  },
  botao: (ctx) => (ctx.podeEditar(M) ? { texto: "Lançar nota", acao: `${M}:novo` } : null),
  render(ctx) {
    const sub = SUBS.some((s) => s[0] === ctx.rota.sub) ? ctx.rota.sub : "resumo";
    return `<div class="subabas">${SUBS.map(([id, t]) => `<button data-ir="${M}/${id}" ${id === sub ? 'aria-current="page"' : ""}>${t}</button>`).join("")}</div>
      ${{ resumo: vResumo, notas: vNotas, cotacoes: vCotacoes, orcamento: vOrcamento }[sub](ctx)}`;
  },
  depois(ctx) {
    const busca = $("#g-busca");
    busca?.addEventListener("input", () => {
      ctx.estado.gBusca = busca.value;
      clearTimeout(busca.t);
      busca.t = setTimeout(() => {
        ctx.render();
        const b = $("#g-busca");
        b.focus();
        b.setSelectionRange(b.value.length, b.value.length);
      }, 350);
    });
    $("#g-cat")?.addEventListener("change", (ev) => {
      ctx.estado.gCat = ev.target.value;
      ctx.render();
    });
    $("#form-orc")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const linhas = ctx.d.orcamento.map((o) => ({ ...o, valor_previsto: lerValor(ev.target.elements[o.categoria]?.value) || 0 }));
      try {
        await ctx.dados.upsert("orcamento", linhas.map(({ categoria, valor_previsto, ordem }) => ({ categoria, valor_previsto, ordem })));
        aviso("Orçamento salvo.");
        ctx.recarregar();
      } catch (e) {
        aviso(e.message, true);
      }
    });
  },
  receber(ctx, files) {
    modalGasto(ctx, null, files);
  },
  acoes: {
    novo: (ctx) => modalGasto(ctx),
    editar: (ctx, b) => modalGasto(ctx, ctx.d.gastos.find((g) => g.id === b.dataset.id)),
    anexar: (ctx, b) => modalAnexar(ctx, b.dataset.id),
    usarCotacao: (ctx, b) => usarCotacao(ctx, b.dataset.id),
    excl(ctx) {
      ctx.estado.gExcl = !ctx.estado.gExcl;
      ctx.render();
    },
    async novaCat(ctx) {
      const nome = prompt("Nome da nova categoria:");
      if (!nome?.trim()) return;
      await ctx.dados.upsert("orcamento", [{ categoria: nome.trim(), valor_previsto: 0, ordem: ctx.d.orcamento.length + 1 }]);
      ctx.recarregar();
    },
    csv(ctx) {
      baixarTabela([
        ["Data", "Fornecedor", "CNPJ", "Categoria", "Valor", "Pagamento", "Descrição", "Itens", "Observação", "Excluída em"],
        ...ctx.d.gastos.map((g) => [dataBR(g.data), g.fornecedor || "", g.cnpj || "", g.categoria, N(g.valor), g.forma_pagamento || "", g.descricao || "",
          (g.itens || []).map((i) => `${i.quantidade} ${i.unidade || ""} ${i.descricao}`).join(" | "), g.obs || "", quandoBR(g.excluido_em)]),
      ], `gastos-obra-${ctx.hoje}.csv`);
    },
  },
};
