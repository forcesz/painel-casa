// Acesso aos dados, igual para todos os módulos.
//  - Supabase (produção): as regras de quem vê/edita o quê ficam no banco (RLS).
//  - Demonstração (config.js vazio): tudo no navegador, para testar as telas. Não aplica permissões.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import { SEMENTES } from "./sementes.js";

export const BUCKET = "arquivos";
export const modoDemo = !SUPABASE_URL || !SUPABASE_ANON_KEY;

// tabela -> [ordem, ascendente, linhaÚnica]
const TABELAS = {
  membros: ["nome", true],
  acessos: ["modulo", true],
  historico: ["feito_em", false],
  emprestimo_config: [null, true, true],
  lancamentos: ["data", true],
  pedreiro_contrato: [null, true, true],
  pedreiro_pagamentos: ["data", true],
  orcamento: ["ordem", true],
  cotacoes: [null, true, true],
  gastos: ["data", true],
  obra_info: [null, true, true],
  arquivos_obra: ["ordem", true],
  chamados: ["criado_em", false],
  chamado_mensagens: ["criado_em", true],
  anexos: ["criado_em", true],
};

const extensao = (nome, tipo) => {
  const m = /\.([a-z0-9]{2,5})$/i.exec(nome || "");
  if (m) return m[1].toLowerCase();
  return { "application/pdf": "pdf", "image/png": "png", "image/webp": "webp" }[tipo] || "jpg";
};

export function traduzErro(msg = "") {
  if (/Invalid login credentials/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/Failed to fetch|NetworkError|network|Load failed/i.test(msg)) return "Sem conexão com a internet. Tente de novo.";
  if (/row-level security|permission denied/i.test(msg)) return "Você não tem permissão para isso.";
  if (/Password should be|at least/i.test(msg)) return "A senha precisa ter pelo menos 8 caracteres.";
  if (/Signups not allowed|signup.*disabled/i.test(msg)) return "O primeiro acesso é pelo link que o Thiago manda. Peça a ele.";
  if (/already registered/i.test(msg)) return "Este e-mail já tem acesso. Entre com a senha ou peça um link novo ao Thiago.";
  if (/expired|invalid.*(otp|token)|Email link/i.test(msg)) return "Este link venceu ou já foi usado. Peça um link novo ao Thiago.";
  if (/exceeded the maximum allowed size|Payload too large/i.test(msg)) return "Arquivo grande demais (máx. 50 MB).";
  if (/mime type/i.test(msg)) return "Tipo de arquivo não aceito. Use foto (JPG/PNG) ou PDF.";
  if (/duplicate key.*chave_nfce/i.test(msg)) return "Esta nota já foi lançada.";
  return msg;
}

// ------------------------------------------------------------------ Supabase
async function criarSupabase() {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm");
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "portal-obra-sessao" },
  });
  const ok = ({ data, error }) => {
    if (error) throw new Error(traduzErro(error.message));
    return data;
  };
  let uid = null;
  const filtrar = (q, chave) => {
    if (typeof chave === "object") for (const [k, v] of Object.entries(chave)) q = q.eq(k, v);
    else q = q.eq("id", chave);
    return q;
  };

  return {
    demo: false,
    async sessao() {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user?.id || null;
      return data.session ? { uid, email: data.session.user.email } : null;
    },
    async entrar(email, senha) {
      uid = ok(await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha })).user.id;
    },
    async sair() {
      await sb.auth.signOut();
      uid = null;
    },
    async trocarSenha(nova) {
      ok(await sb.auth.updateUser({ password: nova }));
    },
    // link "criar minha senha" gerado pelo administrador
    async usarLink(tokenHash) {
      uid = ok(await sb.auth.verifyOtp({ type: "recovery", token_hash: tokenHash })).user.id;
    },
    async carregar() {
      const nomes = Object.keys(TABELAS);
      const res = await Promise.all(
        nomes.map((t) => {
          const [ordem, asc, unica] = TABELAS[t];
          let q = sb.from(t).select("*");
          if (ordem) q = q.order(ordem, { ascending: asc });
          if (t === "historico") q = q.limit(400);
          if (t === "anexos") q = q.is("excluido_em", null);
          return (unica ? q.maybeSingle() : q).then(ok);
        })
      );
      const d = { uid };
      nomes.forEach((t, i) => (d[t] = res[i] ?? (TABELAS[t][2] ? null : [])));
      return d;
    },
    async inserir(tabela, obj) {
      return ok(await sb.from(tabela).insert(obj).select().single());
    },
    async atualizar(tabela, chave, campos) {
      return ok(await filtrar(sb.from(tabela).update(campos), chave).select().maybeSingle());
    },
    async upsert(tabela, obj) {
      return ok(await sb.from(tabela).upsert(obj).select());
    },
    async apagar(tabela, chave) {
      ok(await filtrar(sb.from(tabela).delete(), chave));
    },
    async subir(modulo, registroId, arquivo) {
      const caminho = `${modulo}/${registroId || "geral"}/${crypto.randomUUID()}.${extensao(arquivo.name, arquivo.type)}`;
      ok(await sb.storage.from(BUCKET).upload(caminho, arquivo, { contentType: arquivo.type || undefined }));
      return caminho;
    },
    async urls(caminhos) {
      if (!caminhos.length) return {};
      const r = ok(await sb.storage.from(BUCKET).createSignedUrls(caminhos, 3600));
      return Object.fromEntries(r.filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
    },
    async funcao(nome, corpo) {
      const { data, error } = await sb.functions.invoke(nome, { body: corpo });
      if (error) {
        let msg = error.message;
        try {
          msg = (await error.context.json()).erro || msg;
        } catch {}
        throw new Error(traduzErro(msg));
      }
      return data;
    },
    assinar(aoMudar) {
      const canal = sb.channel("portal-obra");
      for (const t of Object.keys(TABELAS)) if (t !== "historico") canal.on("postgres_changes", { event: "*", schema: "public", table: t }, aoMudar);
      canal.subscribe();
      return () => sb.removeChannel(canal);
    },
  };
}

// ------------------------------------------------------------------ Demonstração
function criarDemo() {
  const CHAVE = "portal-obra-demo";
  const novo = () => ({ ...structuredClone(SEMENTES), arquivos: {}, uid: null });
  const ler = () => {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || "null");
    if (!salvo) return novo();
    for (const t of Object.keys(SEMENTES)) salvo[t] ??= structuredClone(SEMENTES[t]); // tabela nova numa demo antiga
    return salvo;
  };
  let db = ler();
  const ouvintes = new Set();
  const gravar = () => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(db));
    } catch {
      throw new Error("Memória da demonstração cheia. Use Mais → Apagar dados de teste.");
    }
    ouvintes.forEach((f) => setTimeout(f, 0));
  };
  const casa = (linha, chave) =>
    typeof chave === "object" ? Object.entries(chave).every(([k, v]) => linha[k] === v) : linha.id === chave;
  const hist = (tabela, acao, antes, depois) =>
    db.historico.unshift({
      id: Date.now() + Math.random(),
      modulo: (depois || antes)?.modulo || MOD_DE[tabela] || "?",
      tabela, registro: (depois || antes)?.id, acao, antes, depois, feito_por: db.uid, feito_em: new Date().toISOString(),
    });
  const MOD_DE = {
    lancamentos: "emprestimo", emprestimo_config: "emprestimo", pedreiro_pagamentos: "pedreiro", pedreiro_contrato: "pedreiro",
    gastos: "gastos", orcamento: "gastos", cotacoes: "gastos", obra_info: "projetos", arquivos_obra: "projetos", chamados: "chamados",
    acessos: "admin", membros: "admin",
  };
  const paraDataURL = (blob) =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  const PESSOA = { thiago: SEMENTES.membros[0].user_id, pai: SEMENTES.membros[1].user_id, cristiano: SEMENTES.membros[2].user_id, mayelle: SEMENTES.membros[3].user_id };

  return {
    demo: true,
    async sessao() {
      return db.uid ? { uid: db.uid } : null;
    },
    async entrar(email) {
      const k = Object.keys(PESSOA).find((n) => (email || "").toLowerCase().includes(n)) || "thiago";
      db.uid = PESSOA[k];
      gravar();
    },
    async sair() {
      db.uid = null;
      gravar();
    },
    async trocarSenha() {},
    async usarLink() {},
    async carregar() {
      db = ler();
      const d = { uid: db.uid };
      for (const [t, [ordem, asc, unica]] of Object.entries(TABELAS)) {
        if (unica) {
          d[t] = (db[t] || SEMENTES[t] || [])[0] || null;
          continue;
        }
        let l = [...(db[t] || [])];
        if (t === "anexos") l = l.filter((x) => !x.excluido_em);
        if (ordem) l.sort((a, b) => ((a[ordem] ?? "") < (b[ordem] ?? "") ? -1 : (a[ordem] ?? "") > (b[ordem] ?? "") ? 1 : 0) * (asc ? 1 : -1));
        d[t] = l;
      }
      return d;
    },
    async inserir(tabela, obj) {
      const agora = new Date().toISOString();
      const n = { id: crypto.randomUUID(), criado_em: agora, criado_por: db.uid, ...obj };
      if (tabela === "chamados") n.numero = (db.chamados.length ? Math.max(...db.chamados.map((c) => c.numero)) : 0) + 1;
      if (tabela === "chamado_mensagens") n.autor = db.uid;
      db[tabela].push(n);
      hist(tabela, "criou", null, n);
      gravar();
      return n;
    },
    async atualizar(tabela, chave, campos) {
      const l = db[tabela].find((x) => casa(x, chave));
      const antes = { ...l };
      Object.assign(l, campos, { atualizado_em: new Date().toISOString() });
      if ("conferido_em" in campos && campos.conferido_em) l.conferido_por = db.uid;
      hist(tabela, campos.excluido_em ? "excluiu" : "conferido_em" in campos ? (campos.conferido_em ? "conferiu" : "desconferiu") : "alterou", antes, { ...l });
      gravar();
      return l;
    },
    async upsert(tabela, objs) {
      const lista = Array.isArray(objs) ? objs : [objs];
      for (const obj of lista) {
        const chave = tabela === "acessos" ? { user_id: obj.user_id, modulo: obj.modulo } : tabela === "orcamento" ? { categoria: obj.categoria } : obj.id;
        const l = db[tabela].find((x) => casa(x, chave));
        if (l) Object.assign(l, obj);
        else db[tabela].push({ ...obj });
      }
      gravar();
      return lista;
    },
    async apagar(tabela, chave) {
      db[tabela] = db[tabela].filter((x) => !casa(x, chave));
      gravar();
    },
    async subir(modulo, registroId, arquivo) {
      const caminho = `${modulo}/${registroId || "geral"}/${crypto.randomUUID()}.${extensao(arquivo.name, arquivo.type)}`;
      db.arquivos[caminho] = await paraDataURL(arquivo);
      gravar();
      return caminho;
    },
    async urls(caminhos) {
      return Object.fromEntries(caminhos.map((c) => [c, db.arquivos[c] || SEMENTES_ARQUIVOS[c] || ""]));
    },
    async funcao(nome, corpo) {
      if (nome === "nfce") throw new Error("Na demonstração a consulta da Sefaz não funciona. Digite os dados da nota.");
      if (nome === "usuarios") {
        if (corpo.acao === "criar") {
          const id = crypto.randomUUID();
          db.membros.push({ user_id: id, nome: corpo.nome, email: corpo.email, papel: corpo.papel || "outro", admin: false });
          gravar();
          return { user_id: id, senha: "demo1234" };
        }
        return { senha: "demo1234" };
      }
      return { ok: true };
    },
    assinar(f) {
      ouvintes.add(f);
      const aoStorage = (e) => e.key === CHAVE && f();
      addEventListener("storage", aoStorage);
      return () => {
        ouvintes.delete(f);
        removeEventListener("storage", aoStorage);
      };
    },
    limpar() {
      const uid = db.uid;
      db = novo();
      db.uid = uid;
      gravar();
    },
    pessoas: PESSOA,
  };
}
const SEMENTES_ARQUIVOS = {};

export async function criarDados() {
  return modoDemo ? criarDemo() : criarSupabase();
}
