/**
 * Nome do produto escrito na mensagem da oferta. Sem dependencias para poder ser testado
 * direto com `npm test` (tests/titulo-mensagem.test.mjs).
 */

export function limparTituloOferta(raw: string): string {
  return (raw || "")
    .replace(/[\uFE0F\u200D]/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/[*_~`]/g, "")
    .replace(/^[\s•\-–—|\]>]+|[\s•\-–—|\[]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Linha que e preco, cupom ou chamada para o link: nunca e o nome do produto. */
const LINHA_QUE_NAO_E_NOME =
  /^(de\s+r\$|por\s+r\$|r\$|de\s*:?\s*\d|por\s*:?\s*\d|cupom|use\s+o\s+cupom|compre\s+aqui|link|loja|resgate\s+aqui)/i;

/** Linha toda em negrito do WhatsApp/Telegram (*assim*): costuma ser o nome do produto. */
function ehNegrito(linhaBruta: string): boolean {
  const semEnfeite = linhaBruta
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[\uFE0F\u200D]/g, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .trim();
  return /^\*[^*]{4,}\*$/.test(semEnfeite);
}

/** Tudo em caixa alta (ex.: chamada "50TONA ACESSÍVEL" antes do nome do produto). */
function ehCaixaAlta(l: string): boolean {
  const letras = l.replace(/[^A-Za-zÀ-ÿ]/g, "");
  return letras.length >= 4 && letras === letras.toUpperCase();
}

export function extrairTitulo(texto: string): string {
  const linhas = texto
    .split(/\r?\n/)
    .map((bruta) => ({ bruta, limpa: limparTituloOferta(bruta.replace(/https?:\/\/\S+/gi, "")) }))
    .filter((l) => l.limpa.length >= 6);
  const candidatas = linhas.filter((l) => !LINHA_QUE_NAO_E_NOME.test(l.limpa));

  // Canais costumam abrir com uma chamada em caixa alta e trazer o nome do produto em negrito
  // ou na linha de baixo: "🥈50TONA ACESSÍVEL" / "*Smart TV Rig Vizzion 50" 4K*".
  const emNegrito = candidatas.find((l) => ehNegrito(l.bruta));
  const [primeira, segunda] = candidatas;
  const escolhida =
    emNegrito ||
    (primeira && segunda && ehCaixaAlta(primeira.limpa) && !ehCaixaAlta(segunda.limpa) ? segunda : primeira);
  const candidata = escolhida?.limpa || linhas[0]?.limpa || "Oferta sem titulo";

  // Remove trechos de preco colados no fim da linha
  const limpa = candidata
    .replace(/\s*(?:de\s+)?R\$\s*[\d.,]+.*$/i, "")
    .replace(/\s*cupom\s*:?.*$/i, "")
    .trim();

  const finalStr = limpa.length >= 4 ? limpa : candidata;
  // Se estiver tudo em caixa alta, normaliza capitalizacao
  if (finalStr === finalStr.toUpperCase() && finalStr.length > 10) {
    return finalStr.charAt(0).toUpperCase() + finalStr.slice(1).toLowerCase();
  }
  return finalStr.slice(0, 140);
}
