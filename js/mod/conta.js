// "Mais": atalhos para todas as partes liberadas, conta, notificações, instalar e demonstração.
import { $, esc, I, aviso, abrirModal, fecharModal, cabModal } from "../ui.js";
import { estadoNotificacao, ativarNotificacoes, desativarNotificacoes, suportaNotificacao } from "../notificacoes.js";

const M = "conta";

async function exemplo(ctx) {
  const d = ctx.dados;
  d.limpar();
  const { thiago, pai, cristiano } = d.pessoas;
  const hoje = new Date();
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const dia = (n) => iso(new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + n)));
  await d.atualizar("emprestimo_config", 1, { data_inicio: dia(-70), dia_vencimento: +dia(-70).slice(8) });
  await d.atualizar("pedreiro_contrato", 1, { inicio: dia(-30), fim_previsto: dia(190) });
  await d.entrar("pai");
  const e1 = await d.inserir("lancamentos", { tipo: "envio", valor: 30000, data: dia(-70), criado_por: pai });
  await d.inserir("lancamentos", { tipo: "envio", valor: 30000, data: dia(-40), criado_por: pai });
  await d.inserir("lancamentos", { tipo: "envio", valor: 30000, data: dia(-9), criado_por: pai, obs: "Terceira parte" });
  await d.entrar("thiago");
  const p1 = await d.inserir("lancamentos", { tipo: "pagamento", valor: 3000, data: dia(-69), criado_por: thiago });
  await d.inserir("lancamentos", { tipo: "pagamento", valor: 3000, data: dia(-38), criado_por: thiago });
  await d.inserir("lancamentos", { tipo: "pagamento", valor: 3000, data: dia(-8), criado_por: thiago });
  await d.atualizar("lancamentos", e1.id, { conferido_em: new Date().toISOString() });
  for (let s = 0; s < 4; s++)
    await d.inserir("pedreiro_pagamentos", { valor: 4000, data: dia(-30 + s * 7), etapa: 1, criado_por: thiago, obs: s === 3 ? "Baldrames concluídos" : null });
  const notas = [
    [-28, "Loja de ferragens (exemplo)", 1380, "Aço e ferragem", "12 sapatas prontas 60x60"],
    [-25, "Depósito de materiais", 5810, "Alvenaria, agregados e cimento", "140 sacos de cimento"],
    [-20, "Areial (exemplo)", 4060, "Alvenaria, agregados e cimento", "28 m³ de areia média"],
    [-12, "Madeireira (exemplo)", 3840, "Madeira para forma", "120 tábuas pinus 1x12"],
    [-3, "Frete (exemplo)", 350, "Frete", "Entrega dos tijolos"],
  ];
  for (const [n, fornecedor, valor, categoria, descricao] of notas)
    await d.inserir("gastos", { data: dia(n), fornecedor, valor, categoria, descricao, forma_pagamento: "PIX", criado_por: thiago });
  await d.entrar("cristiano");
  const ch = await d.inserir("chamados", { tipo: "material", titulo: "30 sacos de cal hidratada", descricao: "Para o reboco da parede da cozinha", precisa_ate: dia(6), urgencia: "normal", status: "aberto", criado_por: cristiano });
  await d.inserir("chamados", { tipo: "ferramenta", titulo: "Discos de corte para alvenaria", descricao: "Acabaram os dois que tinha", precisa_ate: dia(2), urgencia: "urgente", status: "aberto", criado_por: cristiano });
  await d.inserir("chamado_mensagens", { chamado_id: ch.id, texto: "Se der, a marca que veio da última vez", autor: cristiano });
  await d.entrar("pai");
  await d.atualizar("lancamentos", p1.id, { conferido_em: new Date().toISOString() });
  await d.entrar("thiago");
}

export default {
  id: M,
  titulo: "Mais",
  icone: I.mais,
  visivel: () => true,
  render(ctx) {
    const mods = ctx.modulos().filter((m) => m.id !== "inicio" && m.id !== M);
    return `
      <div class="cartao menu">
        ${mods.map((m) => `<a href="#${m.id}" class="item-menu">${m.icone}<span>${esc(m.titulo)}</span>${I.seta}</a>`).join("")}
      </div>
      <div class="cartao">
        <h2>Minha conta</h2>
        <div class="linha-info"><span>Nome</span><b>${esc(ctx.eu.nome)}</b></div>
        ${ctx.eu.email ? `<div class="linha-info"><span>E-mail</span><b>${esc(ctx.eu.email)}</b></div>` : ""}
        <div id="notif-linha"></div>
        <div class="botoes-linha" style="margin-top:8px">
          ${ctx.demo ? "" : `<button class="btn peq" data-acao="${M}:senha">Trocar senha</button>`}
          <button class="btn peq perigo" data-acao="sair">Sair</button>
        </div>
      </div>
      <div class="cartao">
        <h2>Instalar no celular</h2>
        <p style="margin-top:0"><b>Android (Chrome):</b> menu ⋮ → <i>Instalar app</i> ou <i>Adicionar à tela inicial</i>.
        Depois, no app do banco ou na galeria, toque em <b>Compartilhar</b> e escolha <b>Nossa Casa</b>: o arquivo já vem anexado.</p>
        <p style="margin-bottom:0"><b>iPhone (Safari):</b> Compartilhar → <i>Adicionar à Tela de Início</i>. As notificações só funcionam depois disso.</p>
      </div>
      ${ctx.demo ? `<div class="cartao"><h2>Demonstração</h2>
        <p class="sub" style="margin-top:0">Veja o portal como cada pessoa vê.</p>
        <div class="botoes-linha">
          ${["thiago", "mayelle", "pai", "cristiano"].map((p) => `<button class="btn peq" data-acao="${M}:demoPessoa" data-p="${p}">Entrar como ${p[0].toUpperCase() + p.slice(1)}</button>`).join("")}
        </div>
        <div class="botoes-linha" style="margin-top:8px">
          <button class="btn peq" data-acao="${M}:demoExemplo">Criar dados de exemplo</button>
          <button class="btn peq perigo" data-acao="${M}:demoLimpar">Apagar dados de teste</button>
        </div></div>` : ""}`;
  },
  async depois(ctx) {
    const el = $("#notif-linha");
    if (!el || ctx.demo) return;
    const st = await estadoNotificacao().catch(() => "sem-suporte");
    const txt = { ativa: "Ligadas neste aparelho", desligada: "Desligadas neste aparelho", bloqueada: "Bloqueadas no navegador", "sem-suporte": suportaNotificacao() ? "" : "Instale o portal para ativar" }[st];
    el.innerHTML = `<div class="linha-info"><span>${I.sino} Notificações</span><span>${txt}
      ${st === "desligada" ? `<button class="btn peq prim" data-acao="${M}:notifOn">Ativar</button>` : ""}
      ${st === "ativa" ? `<button class="btn peq sem-borda" data-acao="${M}:notifOff">Desligar</button>` : ""}</span></div>`;
  },
  acoes: {
    async notifOn(ctx) {
      await ativarNotificacoes(ctx);
      aviso("Notificações ligadas.");
      ctx.render();
    },
    async notifOff(ctx) {
      await desativarNotificacoes(ctx);
      ctx.render();
    },
    senha(ctx) {
      const caixa = abrirModal(`${cabModal("Trocar senha")}
        <form id="form-senha">
          <label class="campo"><span>Nova senha (mín. 8 caracteres)</span><input type="password" name="s1" minlength="8" autocomplete="new-password" required></label>
          <label class="campo"><span>Repita</span><input type="password" name="s2" minlength="8" autocomplete="new-password" required></label>
          <div class="rodape"><button class="btn prim" type="submit">Salvar</button></div>
        </form>`);
      $("#form-senha", caixa).addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const { s1, s2 } = ev.target.elements;
        if (s1.value !== s2.value) return aviso("As senhas não são iguais.", true);
        try {
          await ctx.dados.trocarSenha(s1.value);
          fecharModal();
          aviso("Senha trocada.");
        } catch (e) {
          aviso(e.message, true);
        }
      });
    },
    async demoPessoa(ctx, b) {
      await ctx.dados.entrar(b.dataset.p);
      ctx.ir("inicio");
      ctx.recarregar();
    },
    async demoExemplo(ctx) {
      await exemplo(ctx);
      aviso("Exemplo criado.");
      ctx.ir("inicio");
      ctx.recarregar();
    },
    async demoLimpar(ctx) {
      if (!confirm("Apagar todos os dados de teste?")) return;
      ctx.dados.limpar();
      ctx.recarregar();
    },
  },
};
