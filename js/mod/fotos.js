// Fotos do andamento da obra (as tiradas a cada pagamento do pedreiro + avulsas).
import { $, esc, I, dataBR, mesAnoLongo, aviso, abrirModal, fecharModal, cabModal, seletorHTML, ligarSeletor } from "../ui.js";

const M = "fotos";
const dataDe = (a) => a.data_ref || a.criado_em.slice(0, 10);

function fotosOrdenadas(ctx) {
  return ctx.d.anexos.filter((a) => a.modulo === M).sort((a, b) => (dataDe(a) + a.criado_em < dataDe(b) + b.criado_em ? 1 : -1));
}

function modalNovas(ctx, arquivos = []) {
  const caixa = abrirModal(`${cabModal("Fotos da obra")}
    <form id="form-fotos">
      ${seletorHTML("fotos", { pdf: false, dica: "Pode escolher várias de uma vez." })}
      <div class="grade-2" style="gap:0 14px">
        <label class="campo"><span>Data</span><input type="date" name="data" value="${ctx.hoje}" max="${ctx.hoje}"></label>
        <label class="campo"><span>Legenda</span><input type="text" name="legenda" placeholder="Ex.: telhado da varanda"></label>
      </div>
      <div class="progresso-envio" id="progresso"></div>
      <div class="rodape"><button class="btn prim" type="submit">Enviar fotos</button></div>
    </form>`);
  const sel = ligarSeletor(caixa, "fotos", { pdf: false });
  if (arquivos.length) sel.adicionar(arquivos);
  $("#form-fotos", caixa).addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!sel.arquivos().length) return aviso("Escolha as fotos.", true);
    const btn = ev.target.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      const f = ev.target.elements;
      await ctx.enviarAnexos(M, null, sel.arquivos(), { tipo: "foto", legenda: f.legenda.value.trim() || null, data_ref: f.data.value || ctx.hoje },
        (t) => ($("#progresso", caixa).textContent = t));
      fecharModal();
      aviso("Fotos enviadas.");
      ctx.recarregar();
    } catch (e) {
      btn.disabled = false;
      aviso(e.message, true);
    }
  });
}

export default {
  id: M,
  titulo: "Fotos da obra",
  curto: "Fotos",
  icone: I.foto,
  naBarra: true,
  visivel: (ctx) => ctx.pode(M),
  cartaoInicio(ctx) {
    const f = fotosOrdenadas(ctx);
    const ult = f.slice(0, 4);
    return `<a class="cartao cartao-mod" href="#${M}">
      <div class="cab-mod">${I.foto}<h2>Andamento da obra</h2>${I.seta}</div>
      ${ult.length ? `<div class="faixa-fotos">${ult.map((a) => `<span class="mini" data-carregar="${esc(a.caminho)}"></span>`).join("")}</div>
        <div class="sub">${f.length} foto(s) · última em ${dataBR(dataDe(f[0]))}</div>` : `<div class="sub">Nenhuma foto ainda.</div>`}
    </a>`;
  },
  botao: (ctx) => (ctx.podeEditar(M) ? { texto: "Adicionar fotos", acao: `${M}:novo` } : null),
  render(ctx) {
    const fotos = fotosOrdenadas(ctx);
    if (!fotos.length) return `<div class="cartao vazio">Nenhuma foto ainda.${ctx.podeEditar(M) ? " As fotos tiradas ao pagar o pedreiro aparecem aqui." : ""}</div>`;
    const grupos = new Map();
    for (const a of fotos) {
      const k = dataDe(a).slice(0, 7);
      grupos.set(k, [...(grupos.get(k) || []), a]);
    }
    return [...grupos.entries()].map(([mes, lista]) => {
      // agrupa por dia dentro do mês, com a legenda
      const dias = new Map();
      for (const a of lista) dias.set(dataDe(a), [...(dias.get(dataDe(a)) || []), a]);
      return `<div class="cartao"><h2>${mesAnoLongo(mes + "-01")}</h2>
        ${[...dias.entries()].map(([dia, fs]) => {
          const legendas = [...new Set(fs.map((a) => a.legenda).filter(Boolean))];
          return `<div class="dia-fotos"><div class="sub"><b>${dataBR(dia)}</b>${legendas.length ? ` · ${legendas.map(esc).join(" · ")}` : ""}</div>
            <div class="galeria">${fs.map((a) => `<button type="button" class="foto" data-acao="ver-anexo" data-anexo="${a.id}" data-grupo="mod:${M}" data-carregar="${esc(a.caminho)}" title="${esc(a.legenda || "")}"></button>`).join("")}</div></div>`;
        }).join("")}</div>`;
    }).join("");
  },
  receber(ctx, files) {
    modalNovas(ctx, files);
  },
  acoes: { novo: (ctx) => modalNovas(ctx) },
};
