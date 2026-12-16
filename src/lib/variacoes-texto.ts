// Variacoes de texto das mensagens (WhatsApp e Telegram) no jeito do Cumpadi da Promo.
// Sem sorteio (previa da tela), sai sempre a primeira opcao, que e o texto de antes.
// No envio, cada mensagem sorteia uma opcao, para os posts nao ficarem sempre iguais.

/** Sorteador: Math.random no envio; os testes passam um fixo. */
export type Sorteio = () => number;

export const ABERTURAS_MSG = [
  "🔥 Tá barato demais!",
  "Cumpadi achou! 👀",
  "🚨 Promo no radar!",
  "Corre, cumpadi! 🏃",
  "Olha o preção, cumpadi 👀",
  "✨ Achadinho do dia",
  "Segura essa, cumpadi!",
  "💸 Bora economizar?",
  "Promoção boa é assim 👇",
];

export const FECHOS_MSG = [
  "⏳ Corre que acaba!",
  "",
  "Aproveita antes que acabe ⏳",
  "Manda pra quem tá precisando 👇",
  "Vale cada centavo, cumpadi!",
  "Preço desses some rápido 💨",
  "Depois não diz que o cumpadi não avisou 😉",
];

const PRECO_COM_ANTIGO = [
  "De ~{de}~ por *{por}*{pct}",
  "Era ~{de}~, agora *{por}*{pct} 😱",
  "Caiu de ~{de}~ para *{por}*{pct}",
  "Antes ~{de}~, hoje *{por}*{pct}",
  "Sai de ~{de}~ por *{por}*{pct}",
];

const PRECO_SO_ATUAL = ["Por *{por}*", "Só *{por}*", "Tá saindo por *{por}*", "Apenas *{por}*"];

const CUPOM = ["🏷️ Cupom: `{c}`", "🎟️ Usa o cupom `{c}`", "🏷️ Com o cupom `{c}`", "🎟️ Não esquece o cupom: `{c}`"];

export function escolher<T>(lista: T[], sortear?: Sorteio): T {
  if (!sortear) return lista[0];
  return lista[Math.min(lista.length - 1, Math.max(0, Math.floor(sortear() * lista.length)))];
}

function preencher(modelo: string, campos: Record<string, string>): string {
  return modelo.replace(/\{(\w+)\}/g, (_m, k: string) => campos[k] ?? "");
}

/** Linha do preco ("De ~R$ 10~ por *R$ 5* (-50%)") com o texto sorteado. Vazio se nao tem preco. */
export function blocoPreco(
  p: { de: string; por: string; pct: string; temAntigo: boolean; temPreco: boolean },
  sortear?: Sorteio
): string {
  const campos = { de: p.de, por: p.por, pct: p.pct };
  if (p.temAntigo) return preencher(escolher(PRECO_COM_ANTIGO, sortear), campos);
  if (p.temPreco) return preencher(escolher(PRECO_SO_ATUAL, sortear), campos);
  return "";
}

/** Linha do cupom com o texto sorteado. Vazio se nao tem cupom. */
export function blocoCupom(cupom: string, sortear?: Sorteio): string {
  return cupom ? preencher(escolher(CUPOM, sortear), { c: cupom }) : "";
}

/**
 * Opcoes escritas no proprio modelo: "{Corre|Voa|Aproveita}" vira uma delas (sem sorteio, a primeira).
 * Nao mexe nas variaveis {{titulo}}, {{link}} etc.
 */
export function sortearOpcoesDoModelo(template: string, sortear?: Sorteio): string {
  return template.replace(/(?<!\{)\{([^{}\n]*\|[^{}\n]*)\}(?!\})/g, (_m, dentro: string) =>
    escolher(dentro.split("|"), sortear).trim()
  );
}

/** Modelo pronto do Cumpadi que muda a cada envio. */
export const MODELO_CUMPADI_VARIADO = "{{abertura}}\n\n*{{titulo}}*\n\n💰 {{bloco_preco}}\n{{bloco_cupom}}\n\n🛒 {{link}}\n{{fecho}}";
