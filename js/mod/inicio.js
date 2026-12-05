// Tela inicial: o que precisa de atenção + um cartão de cada parte liberada para a pessoa.
import { esc, I, abrirModal, cabModal, fecharModal } from "../ui.js";

const M = "inicio";
const saudacao = () => {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
};

export default {
  id: M,
  titulo: "Início",
  icone: I.casa,
  visivel: () => true,
  render(ctx) {
    const mods = ctx.modulos().filter((m) => m.cartaoInicio);
    // ordem por pessoa: o mais útil para cada um primeiro
    const ordem = { pedreiro: ["chamados", "pedreiro", "projetos"], pai: ["emprestimo", "fotos", "projetos"] }[ctx.eu.papel] ||
      ["chamados", "emprestimo", "gastos", "pedreiro", "fotos", "projetos"];
    mods.sort((a, b) => (ordem.indexOf(a.id) + 99) % 99 - ((ordem.indexOf(b.id) + 99) % 99));
    return `
      <div class="ola"><h2>${saudacao()}, ${esc(ctx.eu.nome)}!</h2><div class="sub">${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</div></div>
      ${mods.length ? mods.map((m) => m.cartaoInicio(ctx)).join("") : `<div class="cartao vazio">Ainda não liberaram nenhuma parte do portal para você.</div>`}`;
  },
  // arquivo compartilhado pelo celular (app do banco, galeria): pergunta para onde vai
  receberCompartilhado(ctx, files) {
    const destinos = ctx.modulos().filter((m) => m.receber && (m.id === "emprestimo" ? ["pai", "filho"].includes(ctx.eu.papel) : m.id === "chamados" || ctx.podeEditar(m.id)));
    if (destinos.length === 1) return destinos[0].receber(ctx, files);
    if (!destinos.length) return;
    const nomes = { emprestimo: "Comprovante do empréstimo", pedreiro: "Pagamento do pedreiro", gastos: "Nota fiscal / gasto", fotos: "Fotos da obra", chamados: "Abrir chamado", projetos: "Projeto / documento" };
    const caixa = abrirModal(`${cabModal("Onde guardar?")}
      <p class="sub" style="margin-top:0">${files.length} arquivo(s) recebido(s).</p>
      <div class="menu">${destinos.map((m) => `<button class="item-menu" data-destino="${m.id}">${m.icone}<span>${nomes[m.id]}</span>${I.seta}</button>`).join("")}</div>`);
    caixa.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-destino]");
      if (!b) return;
      fecharModal();
      destinos.find((m) => m.id === b.dataset.destino).receber(ctx, files);
    });
  },
};
