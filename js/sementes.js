// Dados de EXEMPLO do modo demonstração (fictícios). Os dados de verdade ficam no banco, protegidos pelo login.
import { COTACOES, orcamentoDe } from "./cotacoes.js";

// <OBRA_INFO>
export const OBRA_INFO = `## A obra (exemplo)
- Casa térrea com varanda: **150 m²**
- Início: **15/01/2027** · Entrega: **21/08/2027**

## O que a mão de obra faz
- Fundação, alvenaria, telhado e forro, hidráulica bruta e reboco

## Combinados
- **Material:** pedir com **10 dias úteis de antecedência**, pela aba **Chamados**

## Contatos
- Dono da obra: (00) 00000-0000`;
// </OBRA_INFO>

const THIAGO = "00000000-0000-0000-0000-0000000000bb";
const PAI = "00000000-0000-0000-0000-0000000000aa";
const CRISTIANO = "00000000-0000-0000-0000-0000000000cc";
const MAYELLE = "00000000-0000-0000-0000-0000000000dd";

export const SEMENTES = {
  membros: [
    { user_id: THIAGO, nome: "Thiago", email: "thiago@demo", papel: "filho", admin: true },
    { user_id: PAI, nome: "Pai", email: "pai@demo", papel: "pai", admin: false },
    { user_id: CRISTIANO, nome: "Cristiano", email: "cristiano@demo", papel: "pedreiro", admin: false },
    { user_id: MAYELLE, nome: "Mayelle", email: "mayelle@demo", papel: "outro", admin: false },
  ],
  acessos: [
    { user_id: PAI, modulo: "emprestimo", editar: false },
    { user_id: PAI, modulo: "fotos", editar: false },
    { user_id: PAI, modulo: "projetos", editar: false },
    { user_id: CRISTIANO, modulo: "projetos", editar: false },
    { user_id: CRISTIANO, modulo: "chamados", editar: false },
    { user_id: CRISTIANO, modulo: "pedreiro", editar: false },
    { user_id: MAYELLE, modulo: "emprestimo", editar: false },
    ...["pedreiro", "fotos", "gastos", "projetos", "chamados"].map((modulo) => ({ user_id: MAYELLE, modulo, editar: true })),
  ],
  historico: [],
  emprestimo_config: [
    { id: 1, valor_total: 142000, envio_mensal: 27000, taxa_mensal: 0, parcela: 3000, data_inicio: "2027-01-15", dia_vencimento: 15, parcelas_apos_envios: true },
  ],
  lancamentos: [],
  pedreiro_contrato: [
    {
      id: 1, prestador: "Pedreiro (exemplo)", empresa: "Construtora Exemplo", valor_total: 120000,
      num_parcelas: 30, valor_parcela: 4000, inicio: "2027-01-15", intervalo_dias: 7, fim_previsto: "2027-08-21",
      etapas: [
        { n: 1, nome: "Fundação e contrapiso", pct: 30, valor: 36000 },
        { n: 2, nome: "Alvenaria, estrutura, telhado e forro", pct: 40, valor: 48000 },
        { n: 3, nome: "Reboco geral e alvenaria complementar", pct: 30, valor: 36000 },
      ],
    },
  ],
  pedreiro_pagamentos: [],
  orcamento: [
    "Aço e ferragem", "Madeira para forma", "Alvenaria, agregados e cimento", "Cobertura, telhado e forro", "Hidráulica e esgoto",
    "Elétrica", "Acabamento", "Ferramentas, discos e andaime", "Caçamba e entulho", "Frete", "Outros",
  ].map((categoria, i) => ({ categoria, valor_previsto: orcamentoDe(COTACOES, COTACOES.escolhido).get(categoria) || 0, ordem: i + 1 })),
  cotacoes: [{ id: 1, dados: COTACOES }],
  gastos: [],
  obra_info: [{ id: 1, texto: OBRA_INFO }],
  arquivos_obra: [],
  chamados: [],
  chamado_mensagens: [],
  anexos: [],
};
