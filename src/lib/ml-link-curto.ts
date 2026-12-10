/**
 * Link curto do Mercado Livre (mercadolivre.com/sec/... ou meli.la/...), o mesmo do Gerador de Links
 * do ML Afiliados. Aqui ficam so as partes sem rede (montar o pedido e ler a resposta), para dar teste.
 * Quem chama a API e o Chrome logado, em mercado-livre.ts.
 */

/** Endpoint que o proprio Gerador de Links usa (precisa da sessao do afiliado e do csrf da pagina). */
export const API_LINK_CURTO_ML = "/affiliate-program/api/v2/affiliates/createLink";

const LINK_CURTO_ML = /^https:\/\/(?:meli\.la|(?:www\.)?mercadolivre\.com\/sec)\/[A-Za-z0-9_-]{3,40}$/;

/** O endereco e um link curto de afiliado do ML? */
export function ehLinkCurtoML(url: string | null | undefined): boolean {
  return LINK_CURTO_ML.test((url || "").trim());
}

/**
 * Do link longo de afiliado (com matt_word e matt_tool) tira o produto limpo e a etiqueta.
 * null se nao for produto do ML ou se faltar a etiqueta.
 */
export function pedidoLinkCurtoML(urlAfiliado: string): { produto: string; tag: string; tool: string } | null {
  let u: URL;
  try {
    u = new URL(urlAfiliado);
  } catch {
    return null;
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    !/^(?:www\.|produto\.)?mercadolivre\.com\.br$/i.test(u.hostname) ||
    !/\/(?:p\/MLB\d+|up\/MLBU\d+|MLB-?\d+)(?:[-/]|$)/i.test(u.pathname)
  )
    return null;
  const tag = (u.searchParams.get("matt_word") || "").trim();
  const tool = (u.searchParams.get("matt_tool") || "").trim();
  if (!tag || !/^\d+$/.test(tool)) return null;
  u.hash = "";
  for (const chave of [...u.searchParams.keys()]) {
    if (/^(matt_|utm_|tracking|forceInApp)/i.test(chave)) u.searchParams.delete(chave);
  }
  return { produto: u.toString(), tag, tool };
}

/**
 * Le a resposta do createLink e devolve o link curto, ou "" se nao veio um valido.
 * Se a resposta mostrar o link longo com OUTRA etiqueta/conta, recusa (o Chrome pode estar
 * logado numa conta diferente da salva no painel, e ai a comissao iria para outra pessoa).
 */
export function lerRespostaLinkCurtoML(corpo: string, esperado: { tag: string; tool: string }): string {
  let dados: unknown;
  try {
    dados = JSON.parse(corpo);
  } catch {
    return "";
  }
  const item = (dados as { urls?: Array<Record<string, unknown>> })?.urls?.[0];
  const texto = JSON.stringify(item ?? dados);
  const word = texto.match(/matt_word=([^&"\\]+)/)?.[1];
  const tool = texto.match(/matt_tool=(\d+)/)?.[1];
  if (word && decodeURIComponent(word) !== esperado.tag) return "";
  if (tool && tool !== esperado.tool) return "";
  const candidato =
    (typeof item?.short_url === "string" && item.short_url) ||
    (typeof (dados as { short_url?: unknown })?.short_url === "string" && (dados as { short_url: string }).short_url) ||
    texto.match(/https:\/\/(?:meli\.la|(?:www\.)?mercadolivre\.com\/sec)\/[A-Za-z0-9_-]+/)?.[0] ||
    "";
  return ehLinkCurtoML(candidato) ? candidato.trim() : "";
}
