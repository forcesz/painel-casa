// Contas de comparação das cotações. COTACOES aqui é só exemplo para o modo demonstração;
// as cotações de verdade ficam no banco (tabela cotacoes), protegidas pelo login.
import { round2 } from "./calculo.js";

// <COTACOES>
export const COTACOES = {
  "titulo": "Cotações de exemplo (demonstração)",
  "escolhido": "lojaA",
  "fornecedores": [
    {
      "id": "lojaA",
      "nome": "Loja A (exemplo)",
      "curto": "Loja A",
      "local": "Cidade/UF",
      "numero": "001",
      "data": "2026-09-10",
      "subtotal": 10450,
      "frete": 0,
      "total_doc": 10450,
      "ajustes": [
        {
          "categoria": "Cobertura, telhado e forro",
          "valor": 1200,
          "motivo": "telhas que faltaram na cotação"
        }
      ],
      "problemas": [
        "<b>Telhas:</b> cotou menos do que a lista pedia."
      ],
      "positivos": [
        "Frete grátis"
      ]
    },
    {
      "id": "lojaB",
      "nome": "Loja B (exemplo)",
      "curto": "Loja B",
      "local": "Cidade/UF",
      "numero": "002",
      "data": "2026-09-12",
      "subtotal": 11900,
      "frete": 300,
      "total_doc": 12200,
      "ajustes": [],
      "problemas": [
        "<b>Frete</b> cobrado à parte."
      ],
      "positivos": [
        "Cotou tudo certo"
      ]
    }
  ],
  "itens": [
    {
      "n": 1,
      "material": "Cimento 50 kg",
      "qtd": "100 sc",
      "categoria": "Alvenaria, agregados e cimento",
      "v": {
        "lojaA": 4200,
        "lojaB": 4500
      }
    },
    {
      "n": 2,
      "material": "Coluna pronta 10x10 6m",
      "qtd": "10",
      "categoria": "Aço e ferragem",
      "v": {
        "lojaA": 1250,
        "lojaB": 1200
      }
    },
    {
      "n": 3,
      "material": "Telha cerâmica",
      "qtd": "200 m²",
      "categoria": "Cobertura, telhado e forro",
      "v": {
        "lojaA": 5000,
        "lojaB": 6200
      },
      "nota": {
        "lojaA": "faltou quantidade"
      },
      "erro": [
        "lojaA"
      ]
    }
  ],
  "lista": [
    {
      "grupo": "Exemplo",
      "texto": "Lista de materiais pedida às lojas."
    }
  ]
};
// </COTACOES>

// Totais de um fornecedor: como veio no documento e "equalizado" (corrigindo erros e faltas).
export function resumoFornecedor(cot, id) {
  const f = cot.fornecedores.find((x) => x.id === id);
  const somaItens = round2(cot.itens.reduce((s, it) => s + Number(it.v[id] || 0), 0));
  const diferenca = round2(f.subtotal - somaItens); // desconto/arredondamento que o documento aplica fora dos itens
  const totalAjustes = round2((f.ajustes || []).reduce((s, a) => s + a.valor, 0));
  return { ...f, somaItens, diferenca, totalAjustes, ajustado: round2(f.total_doc + totalAjustes) };
}

// Orçamento por categoria se a compra for feita com esse fornecedor (equalizado).
export function orcamentoDe(cot, id) {
  const f = resumoFornecedor(cot, id);
  const m = new Map();
  const soma = (cat, v) => m.set(cat, round2((m.get(cat) || 0) + v));
  for (const it of cot.itens) soma(it.categoria, Number(it.v[id] || 0));
  if (f.diferenca) soma(f.diferenca_categoria || "Outros", f.diferenca);
  if (f.frete) soma("Frete", f.frete);
  for (const a of f.ajustes || []) soma(a.categoria, a.valor);
  return m;
}

// Por item: o menor preço entre os que cotaram certo.
export function melhorDoItem(it) {
  const ok = Object.entries(it.v).filter(([id, v]) => v > 0 && !(it.erro || []).includes(id));
  return ok.length ? ok.sort((a, b) => a[1] - b[1])[0][0] : null;
}
