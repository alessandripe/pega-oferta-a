// Post de oferta para o X (Twitter): texto curto que cabe em 280 caracteres e o link de
// "intent" que abre o X ja com o texto pronto. So falta a pessoa clicar em Postar.

const LIMITE_X = 280;
/** O X conta todo link como 23 caracteres, nao importa o tamanho. */
const PESO_LINK = 23;

export interface OfertaParaX {
  titulo: string;
  preco: number;
  preco_antigo: number | null;
  desconto_pct: number | null;
  cupom: string;
  url_afiliado: string;
}

function brl(v: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
}

/** Tamanho como o X conta: letras latinas (com acento) valem 1, emoji e outros valem 2. */
export function tamanhoNoX(texto: string): number {
  let total = 0;
  for (const parte of texto.split(/(https?:\/\/\S+)/)) {
    if (/^https?:\/\//.test(parte)) {
      total += PESO_LINK;
      continue;
    }
    for (const c of parte) {
      const cp = c.codePointAt(0) ?? 0;
      const leve =
        cp <= 0x10ff ||
        (cp >= 0x2000 && cp <= 0x200d) ||
        (cp >= 0x2010 && cp <= 0x201f) ||
        (cp >= 0x2032 && cp <= 0x2037);
      total += leve ? 1 : 2;
    }
  }
  return total;
}

/** Texto do post: titulo, preco, cupom e link. O titulo e cortado se passar de 280. */
export function textoPostX(o: OfertaParaX): string {
  const linhasFixas: string[] = [];
  const temAntigo = o.preco > 0 && Boolean(o.preco_antigo && o.preco_antigo > o.preco);
  if (temAntigo && o.preco_antigo) {
    const desc = o.desconto_pct ? ` (-${o.desconto_pct}%)` : "";
    linhasFixas.push(`De ${brl(o.preco_antigo)} por ${brl(o.preco)}${desc}`);
  } else if (o.preco > 0) {
    linhasFixas.push(`Por ${brl(o.preco)}`);
  }
  if (o.cupom) linhasFixas.push(`Cupom: ${o.cupom}`);
  linhasFixas.push(o.url_afiliado.trim());

  const montar = (titulo: string) => `🔥 ${titulo}\n\n${linhasFixas.join("\n")}`;
  let titulo = o.titulo.replace(/\s+/g, " ").trim();
  if (tamanhoNoX(montar(titulo)) <= LIMITE_X) return montar(titulo);

  // Corta o titulo palavra por palavra ate caber (com reticencias).
  const palavras = titulo.split(" ");
  while (palavras.length > 1) {
    palavras.pop();
    titulo = `${palavras.join(" ").replace(/[\s,.;:-]+$/, "")}…`;
    if (tamanhoNoX(montar(titulo)) <= LIMITE_X) return montar(titulo);
  }
  return montar(titulo);
}

/** Abre o X com o texto pronto para postar. */
export function linkIntentX(texto: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(texto)}`;
}
