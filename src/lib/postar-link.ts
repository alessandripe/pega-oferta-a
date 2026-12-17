/**
 * "Postar link": a pessoa cola o link do produto (Mercado Livre, Amazon, Shopee, Magalu...),
 * confere a previa no padrao de mensagem da marca, ajusta se quiser e posta.
 * A leitura da pagina demora (Chrome do ML, desencurtar link): guarda por 10 min para a previa
 * e o "Postar" nao abrirem a pagina duas vezes.
 */
import { gerarId, getDb, type Marca } from "./db";
import { registrarPrecoHistorico } from "./db-v3";
import { formatarMensagemOferta, parsearTextoOferta, type OfertaParseada } from "./parser";
import { lerPrecoDigitado } from "./preco";
import { registrarCupomAutomatico } from "./scraper-og";
import { fotoDigitada } from "./titulo-link";

export interface AjustesPostagem {
  titulo?: string;
  preco?: number | null;
  preco_antigo?: number | null;
  cupom?: string;
  /** Link da foto colado pela pessoa (ou lido pelo atalho na pagina da loja). Vazio = fica a da pagina. */
  imagem_url?: string;
}

const estado = globalThis as typeof globalThis & {
  pegaPostarLinkCache?: Map<string, { ate: number; parseada: OfertaParseada }>;
};

const DEZ_MIN = 10 * 60_000;

async function parseadaComCache(texto: string, marca: Marca): Promise<OfertaParseada> {
  const cache = (estado.pegaPostarLinkCache ||= new Map());
  const chave = `${marca.id}|${texto.trim()}`;
  const salvo = cache.get(chave);
  if (salvo && salvo.ate > Date.now()) return salvo.parseada;
  const parseada = await parsearTextoOferta(texto, marca);
  if (cache.size > 200) cache.clear();
  // So guarda quando achou a loja: link errado ou fora do ar a pessoa tenta de novo na hora
  if (parseada.url_original) cache.set(chave, { ate: Date.now() + DEZ_MIN, parseada });
  return parseada;
}

/** Aplica o que a pessoa editou na previa (titulo, precos, cupom) e refaz a mensagem. */
export function aplicarAjustes(base: OfertaParseada, ajustes: AjustesPostagem | undefined, marca: Marca): OfertaParseada {
  const o = { ...base };
  if (ajustes) {
    if (typeof ajustes.titulo === "string" && ajustes.titulo.trim()) o.titulo = ajustes.titulo.trim().slice(0, 200);
    if ("preco" in ajustes) o.preco = lerPrecoDigitado(ajustes.preco) ?? 0;
    if ("preco_antigo" in ajustes) o.preco_antigo = lerPrecoDigitado(ajustes.preco_antigo);
    const foto = fotoDigitada(ajustes.imagem_url);
    if (foto) o.imagem_url = foto;
    if (typeof ajustes.cupom === "string") {
      o.cupom = ajustes.cupom
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, "")
        .slice(0, 30);
    }
  }
  if (!(o.preco > 0 && o.preco_antigo && o.preco_antigo > o.preco)) o.preco_antigo = null;
  o.desconto_pct = o.preco_antigo ? Math.round(((o.preco_antigo - o.preco) / o.preco_antigo) * 100) : null;
  o.preview_mensagem = formatarMensagemOferta(o, marca.template_mensagem);
  return o;
}

export async function previaPostagem(texto: string, marca: Marca, ajustes?: AjustesPostagem) {
  return aplicarAjustes(await parseadaComCache(texto, marca), ajustes, marca);
}

/** Grava a oferta (aprovada, origem manual) e devolve o id. */
export function salvarOfertaParseada(parseada: OfertaParseada, marca: Marca, textoOriginal: string, status: "nova" | "aprovada") {
  const db = getDb();
  const id = gerarId("ofr");
  db.prepare(`
    INSERT INTO ofertas (
      id, marca_id, fonte_id, titulo, loja, preco, preco_antigo, desconto_pct,
      cupom, url_original, url_afiliado, imagem_url, hash_dedup, status,
      cliques, exemplo, texto_original, criado_em, enviada_em
    ) VALUES (?, ?, 'fnt_manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, NULL)
  `).run(
    id,
    marca.id,
    parseada.titulo,
    parseada.loja,
    parseada.preco,
    parseada.preco_antigo,
    parseada.desconto_pct,
    parseada.cupom,
    parseada.url_original,
    parseada.url_afiliado,
    parseada.imagem_url,
    parseada.hash_dedup,
    status,
    textoOriginal.trim(),
    new Date().toISOString()
  );
  if (parseada.cupom) registrarCupomAutomatico(parseada.cupom, parseada.loja, parseada.titulo);
  registrarPrecoHistorico(parseada.hash_dedup, parseada.preco);
  return id;
}
