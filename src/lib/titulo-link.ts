/**
 * Nome do produto quando a pagina da loja nao entrega (ex.: o Mercado Livre manda uma pagina de
 * verificacao para servidores de datacenter, cujo titulo e so "Mercado Libre").
 * Sem dependencias: testado em tests/postar-link.test.mjs.
 */

/** Titulo que e so o nome da loja ou de uma pagina de bloqueio: nao serve como nome do produto. */
export function ehTituloGenerico(titulo: string): boolean {
  const t = (titulo || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return true;
  return /^(mercado (livre|libre)( brasil)?( com br)?|mercadolivre( com br)?|mercadolibre|amazon( com)?( br| com br)?|shopee( brasil)?( .*)?|magalu|magazine luiza|aliexpress|loja|pagina nao encontrada|ops( .*)?|access denied|acesso negado|just a moment.*|attention required.*|verificacao.*|captcha|robot check|um momento.*)$/i.test(
    t
  );
}

const PALAVRAS_MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e", "com", "para", "em", "a", "o", "p", "c"]);

function slugParaTitulo(slug: string): string {
  let s = slug;
  try {
    s = decodeURIComponent(slug);
  } catch {
    /* fica como veio */
  }
  const palavras = s
    .replace(/[-_+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  if (palavras.length < 2) return "";
  return palavras
    .map((p, i) => {
      const min = p.toLowerCase();
      if (i > 0 && PALAVRAS_MINUSCULAS.has(min)) return min;
      // Medidas e codigos (100ml, 128gb, 4k) ficam como estao
      if (/\d/.test(p)) return min;
      return min.charAt(0).toUpperCase() + min.slice(1);
    })
    .join(" ")
    .slice(0, 140);
}

/**
 * Nome do produto tirado do proprio link, quando ele tem o nome escrito:
 * - Mercado Livre: mercadolivre.com.br/<nome>/p/MLB123 ou produto.mercadolivre.com.br/MLB-123-<nome>-_JM
 * - Magalu: magazineluiza.com.br/<nome>/p/<codigo>/...
 * - Amazon: amazon.com.br/<nome>/dp/<ASIN>
 * "" quando o link nao tem o nome.
 */
export function tituloDoLink(url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "";
  }
  const host = u.hostname.toLowerCase();
  const partes = u.pathname.split("/").filter(Boolean);

  if (/mercadoli[vb]re\.com/.test(host)) {
    const anuncio = u.pathname.match(/\/ML[A-Z]-?\d+-(.+?)(?:-_J[MI])?(?:$|[/?#])/i);
    if (anuncio) return slugParaTitulo(anuncio[1]);
    const iP = partes.indexOf("p");
    if (iP > 0 && /^ML[A-Z]\d+/i.test(partes[iP + 1] || "")) return slugParaTitulo(partes[iP - 1]);
    return "";
  }
  if (/(^|\.)shopee\.com\.br$/.test(host)) {
    const m = u.pathname.match(/^\/(.+)-i\.\d+\.\d+/);
    return m ? slugParaTitulo(m[1]) : "";
  }
  if (/magazineluiza\.com\.br|magazinevoce\.com\.br|magalu\.com/.test(host)) {
    const iP = partes.indexOf("p");
    if (iP > 0) return slugParaTitulo(partes[iP - 1]);
    return "";
  }
  if (/amazon\./.test(host)) {
    const iDp = partes.indexOf("dp");
    if (iDp > 0) return slugParaTitulo(partes[iDp - 1]);
    return "";
  }
  return "";
}

/** Link de foto que a pessoa colou (ou que o atalho leu da pagina): so https, sem espacos. */
export function fotoDigitada(valor: unknown): string {
  if (typeof valor !== "string") return "";
  const v = valor.trim();
  if (!v || v.length > 1000 || /\s/.test(v)) return "";
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

/** IDs do link: produto de catalogo (/p/MLB123) e/ou anuncio (MLB-123, item_id=MLB123, wid=MLB123). */
export function idsMercadoLivre(url: string): { produto: string; item: string } {
  let caminho = "";
  let busca = "";
  try {
    const u = new URL(url);
    if (!/mercadoli[vb]re\.com/i.test(u.hostname)) return { produto: "", item: "" };
    caminho = u.pathname;
    busca = u.search;
  } catch {
    return { produto: "", item: "" };
  }
  const produto = caminho.match(/\/p\/(MLB\d{5,15})/i)?.[1]?.toUpperCase() || "";
  const itemBusca = busca.match(/[?&](?:item_id|wid)=(MLB-?\d{5,15})/i)?.[1] || "";
  const itemCaminho = produto ? "" : caminho.match(/\b(MLB-?\d{6,15})\b/i)?.[1] || "";
  const item = (itemBusca || itemCaminho).replace("-", "").toUpperCase();
  return { produto, item };
}
