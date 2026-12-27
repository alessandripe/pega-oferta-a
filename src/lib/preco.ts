/**
 * Leitura do preco escrito na mensagem da oferta. Sem dependencias.
 */

export function parseNumeroBR(str: string): number {
  const limpo = str.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  const n = Number(limpo);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Frete: o valor que vem depois de "frete" na MESMA linha, com ate 12 palavras no meio
 * ("frete R$ 15", "frete: R$ 15", "frete a partir de R$ 12", "frete para o Rio de Janeiro R$ 15",
 * "frete para SP: a partir de R$ 15"). Dois-pontos e traco entre as palavras valem; virgula,
 * ponto, "!" e "|" fecham a frase ("Frete rapido, por R$ 99" e o preco). Nunca leva o valor da
 * linha de baixo nem frete gratis/incluso ("frete gratis por R$ 99" e o preco).
 */
const FRETE_GRATIS = /^(?:gr[aá]tis|gratuito|free|incluso|inclu[ií]do)$/i;
const RE_FRETE =
  /frete((?:(?:[ \t]*[:=\u2013-][ \t]*|[ \t]+)[A-Za-zÀ-ÿ0-9/]+){0,12})[ \t]*[:=\u2013-]?[ \t]*R\$\s*([\d.,]+)/gi;

/**
 * "por", "apenas", "so", "agora" e "hoje" anunciam o preco. Colados no frete ("frete por R$ 12")
 * ou depois de verbo ("frete sai por R$ 12") ainda falam do frete. Depois de outra palavra
 * ("frete Full por R$ 99", "frete Prime por R$ 99", "frete rapido por R$ 99") e o preco do produto.
 */
const ANUNCIA_PRECO = /^(?:por|apenas|s[oó]|agora|hoje)$/i;
const VERBO_DO_FRETE = /^(?:sai|saindo|fica|ficando|custa|custando|[eé]|est[aá]|vai|vem)$/i;

function falaDoFrete(meio: string): boolean {
  const palavras = meio.split(/[^A-Za-zÀ-ÿ0-9/]+/).filter(Boolean);
  if (palavras.some((p) => FRETE_GRATIS.test(p))) return false;
  return palavras.every(
    (p, i) => !ANUNCIA_PRECO.test(p) || i === 0 || VERBO_DO_FRETE.test(palavras[i - 1]) || ANUNCIA_PRECO.test(palavras[i - 1])
  );
}

/** Outros valores que nao sao o preco do produto: parcela, minimo de compra, cashback. */
const VALOR_QUE_NAO_E_PRECO = new RegExp(
  `(?:\\d{1,2}\\s*x\\s*(?:de\\s*)?|parcelas?\\s+de\\s*|acima\\s+de\\s*|compras?\\s+(?:a\\s+partir\\s+)?de\\s*|m[ií]nimo\\s+(?:de\\s*)?|cashback\\s+(?:de\\s*)?|economi[az]e?\\s+(?:de\\s*)?)R\\$\\s*[\\d.,]+`,
  "gi"
);

/** "R$ 10 de cashback", "R$ 10,00 em cashback", "R$ 10 cashback": o valor vem antes da palavra. */
const VALOR_DE_CASHBACK = /R\$\s*\d[\d.,]*[ \t]*(?:(?:de|em|no)[ \t]+)?cashback\b/gi;

/**
 * Abatimento nao e preco: "cupom de R$ 10", "cupom FONE10 de R$ 10", "desconto de R$ 20", "vale de R$ 15",
 * "R$ 20 de desconto", "R$ 50 OFF", "R$ 20 de frete". Ficam de fora, porque ai o valor e o preco:
 * "R$ 89,90 com cupom", "com cupom R$ 89,90" e "desconto de R$ 199,90 por R$ 99,90" (e o "de ... por").
 */
const ABATIMENTO_ANTES =
  /\b(?:cupom|cupons|desconto|vale(?:-compras?)?|voucher)(?:[ \t]+[\wÀ-ÿ-]{3,20})?[ \t]*(?:no[ \t]+valor[ \t]+)?(?:de|:)[ \t]*R\$\s*\d[\d.,]*(?![\d.,]|[ \t]*~?[ \t]*\*?[ \t]*por\b)/gi;
const ABATIMENTO_DEPOIS = /R\$\s*\d[\d.,]*[ \t]*(?:(?:de|em)[ \t]+(?:desconto|cupom|cupons|frete)|off)\b/gi;

const RE_VALOR = /R\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/i;

/** Valor sem "R$": 1.949 | 1.949,90 | 531,00 | 10 (nao pega "300w", "36L", "2x"). */
const NUM_SEM_CIFRAO = String.raw`(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)(?![\d.,]*(?:\s*(?:%|x\b|un\b|unidades?\b|pe[çc]as?\b|pares?\b)|[a-z]))`;
const RE_DE_POR_SEM_CIFRAO = new RegExp(
  String.raw`(?:^|[^A-Za-zÀ-ÿ])de\s*:?\s*~?\s*` + NUM_SEM_CIFRAO + String.raw`\s*~?[\s\S]{0,40}?(?:^|[^A-Za-zÀ-ÿ])por\s*:?\s*\*?\s*(?:apenas\s+|s[oó]\s+)?` + NUM_SEM_CIFRAO,
  "i"
);
const RE_POR_SEM_CIFRAO = new RegExp(
  String.raw`(?:^|[^A-Za-zÀ-ÿ])por\s*:?\s*\*?\s*(?:apenas\s+|s[oó]\s+)?` + NUM_SEM_CIFRAO,
  "i"
);

/** "de X por Y" ou so "por Y" escritos sem "R$". null quando nao acha. */
function precoSemCifrao(texto: string): { preco: number; antigo: number | null } | null {
  const dePor = texto.match(RE_DE_POR_SEM_CIFRAO);
  if (dePor) {
    const preco = parseNumeroBR(dePor[2]);
    if (preco > 0) return { preco, antigo: parseNumeroBR(dePor[1]) || null };
  }
  const por = texto.match(RE_POR_SEM_CIFRAO);
  if (por) {
    const preco = parseNumeroBR(por[1]);
    if (preco > 0) return { preco, antigo: null };
  }
  return null;
}

export function extrairPrecos(texto: string): {
  preco: number;
  precoAntigo: number | null;
  descontoPct: number | null;
} {
  const fretes: number[] = [];
  const semFrete = texto.replace(RE_FRETE, (inteiro, meio: string, valor: string, pos: number) => {
    if (!falaDoFrete(meio)) return inteiro;
    // "frete Full de R$ 149,90 por R$ 99,90": e o "de ... por" do produto, nao frete
    const depois = texto.slice(pos + inteiro.length);
    if (/(?:^|[^A-Za-zÀ-ÿ0-9])de$/i.test(meio) && /^[ \t]*~?[ \t]*\*?[ \t]*por\b/i.test(depois)) return inteiro;
    fretes.push(parseNumeroBR(valor));
    return " ";
  });
  const limpo = [VALOR_DE_CASHBACK, ABATIMENTO_DEPOIS, ABATIMENTO_ANTES, VALOR_QUE_NAO_E_PRECO].reduce(
    (s, re) => s.replace(re, " "),
    semFrete
  );
  const comDesconto = (preco: number, antigo: number | null) => ({
    preco,
    precoAntigo: antigo && antigo > preco ? antigo : null,
    descontoPct: antigo && antigo > preco ? Math.round(((antigo - preco) / antigo) * 100) : null,
  });

  // "De R$ X por R$ Y" escrito na mensagem vale mais que qualquer chute
  const dePor = limpo.match(
    new RegExp(`\\bde\\s*:?\\s*~?${RE_VALOR.source}~?[\\s\\S]{0,40}?\\bpor\\s*:?\\s*\\*?${RE_VALOR.source}`, "i")
  );
  if (dePor) {
    const antigo = parseNumeroBR(dePor[1]);
    const preco = parseNumeroBR(dePor[2]);
    if (preco > 0) return comDesconto(preco, antigo);
  }

  const encontrados: number[] = [];
  for (const m of limpo.matchAll(new RegExp(RE_VALOR.source, "gi"))) {
    const val = parseNumeroBR(m[1]);
    if (val > 0) encontrados.push(val);
  }
  if (encontrados.length === 0) {
    // Canal que escreve o preco sem "R$": "~DE 2.299~ | *POR 1.949 em 10x*", "por 531,00 no pix"
    const semCifrao = precoSemCifrao(limpo);
    if (semCifrao) return comDesconto(semCifrao.preco, semCifrao.antigo);
    // So sobrou valor lido como frete ("Fone com frete para todo o Brasil R$ 99,90"): uma
    // mensagem de oferta sem preco nenhum e bem mais rara que esse frete ser o preco.
    const unico = fretes.find((v) => v > 0);
    return unico ? comDesconto(unico, null) : { preco: 0, precoAntigo: null, descontoPct: null };
  }
  if (encontrados.length === 1) return comDesconto(encontrados[0], null);

  // Varios valores sem "de/por": o menor e o atual e o maior o antigo, mas so se for um desconto
  // plausivel (ate 90%). Diferenca maior que isso e outra coisa (ex.: valor de outro produto).
  const sorted = [...encontrados].sort((a, b) => a - b);
  const preco = sorted[0];
  const antigo = sorted[sorted.length - 1];
  return comDesconto(preco, antigo > preco && preco >= antigo * 0.1 ? antigo : null);
}

/** Preco que a pessoa digitou na tela: "1.299,90", "1299,9", "1299.90" ou "1.299". null se vazio/invalido. */
export function lerPrecoDigitado(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  let n: number;
  if (typeof v === "string") {
    const bruto = v.trim();
    const jeitoBR = bruto.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(bruto);
    n = Number((jeitoBR ? bruto.replace(/\./g, "").replace(",", ".") : bruto).replace(/[^\d.]/g, ""));
  } else {
    n = Number(v);
  }
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
}

/** Preco como o Mercado Livre mostra na pagina: fracao "1.299" + centavos "90" -> 1299.9 */
export function precoDasPartesML(fracao: string, centavos: string): number {
  const inteiro = Number((fracao || "").replace(/\D/g, ""));
  if (!inteiro) return 0;
  const cent = Number((centavos || "").replace(/\D/g, "").slice(0, 2).padEnd(2, "0")) || 0;
  return inteiro + cent / 100;
}
