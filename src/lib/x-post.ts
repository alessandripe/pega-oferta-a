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

// Variacoes de texto no jeito do Cumpadi da Promo. A cada clique sai uma combinacao diferente
// (abertura + preco + cupom + fecho), para os posts nao ficarem sempre iguais.
// {t} = titulo, {de} = preco antigo, {por} = preco, {pct} = desconto, {c} = cupom.

const ABERTURAS = [
  "🔥 {t}",
  "Cumpadi achou: {t}",
  "Corre, cumpadi! 🏃 {t}",
  "🚨 Promo no radar: {t}",
  "Olha o preção, cumpadi 👀\n{t}",
  "Tá barato demais! {t}",
  "Achadinho do dia: {t}",
  "Segura essa, cumpadi: {t}",
  "💸 Bora economizar? {t}",
  "Promoção boa é assim: {t}",
];

const PRECO_COM_ANTIGO = [
  "De {de} por {por}{pct}",
  "Era {de}, agora {por}{pct} 😱",
  "Caiu de {de} para {por}{pct}",
  "Sai de {de} e vai para {por}{pct}",
  "Antes {de}, hoje {por}{pct}",
];

const PRECO_SO_ATUAL = ["Por {por}", "Só {por}", "Tá saindo por {por}", "Apenas {por}", "Pagando {por}"];

const CUPOM = ["Cupom: {c}", "🎟️ Usa o cupom {c}", "Com o cupom {c}", "Não esquece o cupom: {c}"];

const FECHOS = [
  "",
  "Corre que acaba!",
  "Aproveita antes que acabe ⏳",
  "Marca aquele amigo que precisa disso 👇",
  "Vale cada centavo, cumpadi!",
  "Preço desses some rápido.",
  "Depois não diz que o cumpadi não avisou 😉",
];

/** Sorteador: Math.random por padrao; os testes passam um fixo. */
export type Sorteio = () => number;

function escolher<T>(lista: T[], sortear: Sorteio): T {
  return lista[Math.min(lista.length - 1, Math.floor(sortear() * lista.length))];
}

function preencher(modelo: string, campos: Record<string, string>): string {
  return modelo.replace(/\{(\w+)\}/g, (_m, k: string) => campos[k] ?? "");
}

/**
 * Texto do post: abertura com titulo, preco, cupom, um fecho e o link. Cada chamada sorteia uma
 * versao diferente. Se passar de 280: tira o fecho e, se ainda nao couber, corta o titulo.
 */
export function textoPostX(o: OfertaParaX, sortear: Sorteio = Math.random): string {
  const temAntigo = o.preco > 0 && Boolean(o.preco_antigo && o.preco_antigo > o.preco);
  const campos: Record<string, string> = {
    de: o.preco_antigo ? brl(o.preco_antigo) : "",
    por: brl(o.preco),
    pct: o.desconto_pct ? ` (-${o.desconto_pct}%)` : "",
    c: o.cupom,
  };

  const abertura = escolher(ABERTURAS, sortear);
  const meio: string[] = [];
  if (temAntigo) meio.push(preencher(escolher(PRECO_COM_ANTIGO, sortear), campos));
  else if (o.preco > 0) meio.push(preencher(escolher(PRECO_SO_ATUAL, sortear), campos));
  if (o.cupom) meio.push(preencher(escolher(CUPOM, sortear), campos));
  const fecho = escolher(FECHOS, sortear);
  const link = o.url_afiliado.trim();

  const montar = (titulo: string, comFecho: boolean) => {
    const corpo = [...meio];
    if (comFecho && fecho) corpo.push(fecho);
    corpo.push(link);
    return `${preencher(abertura, { t: titulo })}\n\n${corpo.join("\n")}`;
  };

  let titulo = o.titulo.replace(/\s+/g, " ").trim();
  if (tamanhoNoX(montar(titulo, true)) <= LIMITE_X) return montar(titulo, true);
  if (tamanhoNoX(montar(titulo, false)) <= LIMITE_X) return montar(titulo, false);

  // Corta o titulo palavra por palavra ate caber (com reticencias).
  const palavras = titulo.split(" ");
  while (palavras.length > 1) {
    palavras.pop();
    titulo = `${palavras.join(" ").replace(/[\s,.;:-]+$/, "")}…`;
    if (tamanhoNoX(montar(titulo, false)) <= LIMITE_X) return montar(titulo, false);
  }
  return montar(titulo, false);
}

/** Abre o X com o texto pronto para postar. */
export function linkIntentX(texto: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(texto)}`;
}
