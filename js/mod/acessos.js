// Acessos (só admin): quem vê e quem edita cada parte do portal; criar login e trocar senha.
import { $, esc, I, aviso, abrirModal, fecharModal, cabModal } from "../ui.js";
import { historicoHTML } from "./emprestimo.js";

const M = "acessos";
export const MODULOS_ACESSO = [
  ["emprestimo", "Empréstimo", "Ver o empréstimo. Quem lança é definido pelo papel (pai ou filho)."],
  ["pedreiro", "Pedreiro", "Ver pagamentos ao pedreiro. Editar = registrar pagamentos."],
  ["fotos", "Fotos da obra", "Ver fotos. Editar = enviar fotos."],
  ["gastos", "Gastos", "Ver notas e totais. Editar = lançar notas e mudar orçamento."],
  ["projetos", "Projeto e informações", "Ver plantas e combinados. Editar = mudar arquivos e textos."],
  ["chamados", "Chamados", "Abrir e acompanhar chamados. Editar = responder e mudar a situação."],
];
const PAPEIS = { filho: "Dono da obra", pai: "Pai (empréstimo)", pedreiro: "Pedreiro / prestador", outro: "Outro" };

function vAcessos(ctx) {
  const outros = ctx.d.membros.filter((m) => !m.admin);
  const admins = ctx.d.membros.filter((m) => m.admin);
  return `
    <div class="cartao">
      <h2>Quem vê o quê</h2>
      <p class="sub" style="margin-top:0">Marque <b>Ver</b> para liberar a parte do portal e <b>Editar</b> para a pessoa poder lançar e mudar. As mudanças valem na hora.</p>
      ${admins.map((m) => `<div class="pessoa"><div class="topo-l"><b>${esc(m.nome)}</b>${`<span class="chip ok">Administrador · vê tudo</span>`}</div>
        <div class="sub">${esc(m.email || "")}</div></div>`).join("")}
      ${outros.map((m) => `
        <div class="pessoa">
          <div class="topo-l"><b>${esc(m.nome)}</b><span class="sub">${PAPEIS[m.papel] || m.papel}</span></div>
          <div class="sub">${esc(m.email || "")}</div>
          <table class="tabela-acessos"><tbody>
            ${MODULOS_ACESSO.map(([id, nome, dica]) => {
              const a = ctx.d.acessos.find((x) => x.user_id === m.user_id && x.modulo === id);
              return `<tr title="${esc(dica)}"><td>${nome}</td>
                <td><label class="chave"><input type="checkbox" data-acesso="${m.user_id}|${id}|ver" ${a ? "checked" : ""}> Ver</label></td>
                <td><label class="chave"><input type="checkbox" data-acesso="${m.user_id}|${id}|editar" ${a?.editar ? "checked" : ""} ${a ? "" : "disabled"}> Editar</label></td></tr>`;
            }).join("")}
          </tbody></table>
          <div class="acoes-l">
            <button class="btn peq" data-acao="${M}:pessoa" data-id="${m.user_id}">Nome e papel</button>
            ${ctx.demo ? "" : `<button class="btn peq" data-acao="${M}:senha" data-id="${m.user_id}">Link para criar senha</button>`}
          </div>
        </div>`).join("")}
      <button class="btn prim" data-acao="${M}:nova" style="margin-top:12px">${I.mais1} Adicionar pessoa</button>
    </div>
    <div class="cartao"><h2>Histórico geral</h2>${historicoHTML(ctx, ctx.d.historico.slice(0, 120))}</div>`;
}

// Link para a pessoa criar a própria senha (vale 1 hora e só uma vez).
function mostrarLink(nome, email, link) {
  const msg = `Oi, ${nome}! Este é o portal da obra da nossa casa. Toque no link para criar a sua senha (vale por 1 hora):\n${link}\n\nDepois é só entrar em ${location.origin + location.pathname} com o e-mail ${email} e a sua senha.`;
  abrirModal(`${cabModal("Link para criar a senha")}
    <p>Mande para <b>${esc(nome)}</b>. O link vale <b>1 hora</b> e funciona uma vez só; se vencer, gere outro aqui.</p>
    <div class="cartao" style="box-shadow:none;border:1px solid var(--linha);word-break:break-all;font-size:.85rem">${esc(link)}</div>
    <div class="rodape">
      <button class="btn" id="copiar">Copiar mensagem</button>
      <a class="btn prim" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Enviar no WhatsApp</a>
    </div>`);
  $("#copiar").addEventListener("click", async () => {
    await navigator.clipboard.writeText(msg);
    aviso("Copiado.");
  });
}
const site = () => location.origin + location.pathname;

export default {
  id: M,
  titulo: "Acessos",
  icone: I.pessoas,
  naBarra: false,
  visivel: (ctx) => ctx.admin,
  render: (ctx) => vAcessos(ctx),
  depois(ctx) {
    document.querySelectorAll("[data-acesso]").forEach((cb) =>
      cb.addEventListener("change", async () => {
        const [user_id, modulo, tipo] = cb.dataset.acesso.split("|");
        try {
          if (tipo === "ver" && !cb.checked) await ctx.dados.apagar("acessos", { user_id, modulo });
          else {
            const atual = ctx.d.acessos.find((x) => x.user_id === user_id && x.modulo === modulo);
            await ctx.dados.upsert("acessos", { user_id, modulo, editar: tipo === "editar" ? cb.checked : !!atual?.editar });
          }
          aviso("Acesso atualizado.");
          ctx.recarregar();
        } catch (e) {
          cb.checked = !cb.checked;
          aviso(e.message, true);
        }
      })
    );
  },
  acoes: {
    nova(ctx) {
      const caixa = abrirModal(`${cabModal("Adicionar pessoa")}
        <form id="form-pessoa">
          <label class="campo"><span>Nome</span><input type="text" name="nome" required></label>
          <label class="campo"><span>E-mail (vai ser o login)</span><input type="email" name="email" required></label>
          <label class="campo"><span>Papel</span><select name="papel">${Object.entries(PAPEIS).filter(([k]) => k !== "filho").map(([k, v]) => `<option value="${k}" ${k === "outro" ? "selected" : ""}>${v}</option>`).join("")}</select></label>
          <p class="sub">Depois de criar, marque o que a pessoa pode ver.</p>
          <div class="rodape"><button class="btn prim" type="submit">Criar login</button></div>
        </form>`);
      $("#form-pessoa", caixa).addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const f = ev.target.elements;
        const btn = ev.target.querySelector("[type=submit]");
        btn.disabled = true;
        try {
          const r = await ctx.dados.funcao("usuarios", { acao: "criar", nome: f.nome.value.trim(), email: f.email.value.trim().toLowerCase(), papel: f.papel.value, site: site() });
          await ctx.recarregar();
          mostrarLink(f.nome.value.trim(), f.email.value.trim().toLowerCase(), r.link);
        } catch (e) {
          btn.disabled = false;
          aviso(e.message, true);
        }
      });
    },
    pessoa(ctx, b) {
      const m = ctx.membro(b.dataset.id);
      const caixa = abrirModal(`${cabModal("Nome e papel")}
        <form id="form-pessoa">
          <label class="campo"><span>Nome</span><input type="text" name="nome" required value="${esc(m.nome)}"></label>
          <label class="campo"><span>Papel</span><select name="papel">${Object.entries(PAPEIS).filter(([k]) => k !== "filho").map(([k, v]) => `<option value="${k}" ${k === m.papel ? "selected" : ""}>${v}</option>`).join("")}</select>
            <div class="ajuda">O papel define quem lança no empréstimo (pai) e quem confirma pagamentos do pedreiro (pedreiro).</div></label>
          <div class="rodape"><button class="btn prim" type="submit">Salvar</button></div>
        </form>`);
      $("#form-pessoa", caixa).addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const f = ev.target.elements;
        try {
          await ctx.dados.atualizar("membros", { user_id: m.user_id }, { nome: f.nome.value.trim(), papel: f.papel.value });
          fecharModal();
          ctx.recarregar();
        } catch (e) {
          aviso(e.message, true);
        }
      });
    },
    async senha(ctx, b) {
      const m = ctx.membro(b.dataset.id);
      try {
        const r = await ctx.dados.funcao("usuarios", { acao: "link", user_id: m.user_id, site: site() });
        mostrarLink(m.nome, m.email, r.link);
      } catch (e) {
        aviso(e.message, true);
      }
    },
  },
};
