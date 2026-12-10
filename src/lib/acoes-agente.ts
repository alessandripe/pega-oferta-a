/**
 * Acoes que um agente de IA (OpenBot, Claude, n8n...) pode fazer no sistema.
 * Sao as mesmas da tela: a aba "Postar link", o botao do X e o Disparar usam estas funcoes,
 * entao o agente passa pelas mesmas travas (link oficial com a sua tag, modo teste, limites).
 */
import { getDb, type Marca, type Oferta } from "./db";
import { sqlOfertas, type FiltroOfertas } from "./filtro-ofertas";
import { detectarLoja } from "./afiliado";
import { jaExisteRecente } from "./coletor";
import { dispararOferta, dispararOfertaEmGrupos, emModoTeste, motivoBloqueioLink } from "./disparador";
import { getConfigAutomacao } from "./db-v4";
import { linkCurtoMercadoLivre } from "./mercado-livre";
import { limparTituloOferta } from "./parser";
import { previaPostagem, salvarOfertaParseada, type AjustesPostagem } from "./postar-link";
import { cabecalhosWhatsapp } from "./segredo-interno";
import { linkIntentX, textoPostX } from "./x-post";

const WA_URL = (process.env.WHATSAPP_URL || "http://127.0.0.1:4320").replace(/\/+$/, "");

/** Resultado de uma acao: o corpo da resposta e o codigo HTTP. */
export interface Resposta {
  status: number;
  corpo: Record<string, unknown>;
}

// ---------------------------------------------------------------- Postar link

export type AcaoPostar = "previa" | "salvar" | "postar";

/**
 * "Postar link": le a pagina do produto e monta a mensagem com a sua tag.
 * previa = so mostra; salvar = grava aprovada (para X, Story...); postar = grava e dispara.
 */
export async function postarLink(opcoes: {
  texto: string;
  acao?: AcaoPostar;
  ajustes?: AjustesPostagem;
  forcarDuplicada?: boolean;
}): Promise<Resposta> {
  const texto = (opcoes.texto || "").slice(0, 4000);
  if (!texto.trim()) return { status: 400, corpo: { erro: "Cole o link do produto." } };

  const db = getDb();
  const marca = db.prepare("SELECT * FROM marcas ORDER BY criado_em ASC LIMIT 1").get() as Marca | undefined;
  if (!marca) return { status: 400, corpo: { erro: "Cadastre sua conta de afiliado primeiro." } };

  const parseada = await previaPostagem(texto, marca, opcoes.ajustes);
  if (!parseada.url_original) {
    return {
      status: 422,
      corpo: { erro: "Não achei um link de loja nesse texto. Cole o link do produto (ex.: mercadolivre.com.br/...)." },
    };
  }
  const bloqueio = motivoBloqueioLink(parseada as unknown as Oferta, marca);
  const duplicada = jaExisteRecente(parseada.hash_dedup);
  const acao = opcoes.acao || "previa";

  if (acao === "previa") return { status: 200, corpo: { parseada, duplicada, bloqueio } };

  if (bloqueio) return { status: 422, corpo: { erro: bloqueio, parseada, bloqueio } };
  if (duplicada && !opcoes.forcarDuplicada) {
    return { status: 409, corpo: { erro: "Você já postou essa oferta há pouco tempo.", duplicada: true, parseada } };
  }

  const id = salvarOfertaParseada(parseada, marca, texto, "aprovada");
  if (acao === "salvar") return { status: 200, corpo: { ok: true, oferta_id: id, parseada } };

  const disparo = await dispararOferta(id, false);
  return { status: 200, corpo: { ok: disparo.ok, oferta_id: id, disparo, parseada } };
}

// ---------------------------------------------------------------- X (Twitter)

/**
 * Monta o post da oferta para o X. Passa pela mesma conferencia do WhatsApp: so link oficial de
 * loja com a SUA tag. Nao posta nada sozinho: devolve o link que abre o X com o texto pronto.
 */
export async function montarPostX(ofertaId: string): Promise<Resposta> {
  const db = getDb();
  const oferta = db.prepare("SELECT * FROM ofertas WHERE id = ?").get(ofertaId) as Oferta | undefined;
  if (!oferta) return { status: 404, corpo: { ok: false, erro: "Oferta nao encontrada." } };
  const marca = db.prepare("SELECT * FROM marcas WHERE id = ?").get(oferta.marca_id) as Marca | undefined;

  const motivo = motivoBloqueioLink(oferta, marca);
  if (motivo) return { status: 422, corpo: { ok: false, erro: motivo } };

  // Mercado Livre: link curto do Gerador de Links (se falhar, vai o longo)
  const curto =
    detectarLoja(oferta.url_afiliado) === "mercadolivre"
      ? await linkCurtoMercadoLivre(oferta.url_afiliado).catch(() => "")
      : "";
  const texto = textoPostX({
    ...oferta,
    url_afiliado: curto || oferta.url_afiliado,
    titulo: limparTituloOferta(oferta.titulo) || oferta.titulo,
  });
  return { status: 200, corpo: { ok: true, texto, url: linkIntentX(texto) } };
}

// ---------------------------------------------------------------- Listar ofertas

export { filtroDaUrl, type FiltroOfertas, type OrdemOfertas, type StatusOferta } from "./filtro-ofertas";

/** Oferta em formato curto e facil para a IA ler. */
export interface OfertaResumo {
  id: string;
  titulo: string;
  loja: string;
  preco: number;
  preco_antigo: number | null;
  desconto_pct: number | null;
  cupom: string;
  link: string;
  imagem: string;
  status: string;
  cliques: number;
  criada_em: string;
  enviada_em: string | null;
  pode_postar: boolean;
  motivo_bloqueio: string | null;
}

export function listarOfertas(f: FiltroOfertas): OfertaResumo[] {
  const db = getDb();
  const { sql, args } = sqlOfertas(f);
  const linhas = db.prepare(sql).all(...args) as unknown as Oferta[];
  const marcas = new Map<string, Marca | undefined>();
  return linhas.map((o) => {
    if (!marcas.has(o.marca_id)) {
      marcas.set(o.marca_id, db.prepare("SELECT * FROM marcas WHERE id = ?").get(o.marca_id) as Marca | undefined);
    }
    const motivo = motivoBloqueioLink(o, marcas.get(o.marca_id));
    return {
      id: o.id,
      titulo: limparTituloOferta(o.titulo) || o.titulo,
      loja: o.loja,
      preco: o.preco,
      preco_antigo: o.preco_antigo,
      desconto_pct: o.desconto_pct,
      cupom: o.cupom || "",
      link: o.url_afiliado,
      imagem: o.imagem_url || "",
      status: o.status,
      cliques: o.cliques,
      criada_em: o.criado_em,
      enviada_em: o.enviada_em,
      pode_postar: !motivo,
      motivo_bloqueio: motivo,
    };
  });
}

// ---------------------------------------------------------------- Mudar status

/** Aprovar (vai para a fila) ou descartar uma oferta. */
export function mudarStatusOferta(ofertaId: string, status: string): Resposta {
  if (!["nova", "aprovada", "descartada"].includes(status)) {
    return { status: 400, corpo: { erro: "Status invalido. Use aprovada, descartada ou nova." } };
  }
  const db = getDb();
  const r = db.prepare("UPDATE ofertas SET status = ? WHERE id = ?").run(status, ofertaId);
  if (r.changes === 0) return { status: 404, corpo: { erro: "Oferta nao encontrada." } };
  return { status: 200, corpo: { ok: true, oferta_id: ofertaId, status } };
}

// ---------------------------------------------------------------- Disparar

/** Dispara uma oferta: nos grupos escolhidos (WhatsApp) ou nos destinos de sempre. */
export async function dispararOfertaAgente(opcoes: {
  ofertaId: string;
  grupos?: string[];
  instancia?: string;
  ignorarTravas?: boolean;
}): Promise<Resposta> {
  if (!opcoes.ofertaId) return { status: 400, corpo: { erro: "Informe oferta_id." } };
  if (Array.isArray(opcoes.grupos) && opcoes.grupos.length > 0) {
    const r = await dispararOfertaEmGrupos(opcoes.ofertaId, opcoes.grupos, {
      instancia: opcoes.instancia,
      ignorarTravas: Boolean(opcoes.ignorarTravas),
    });
    if (!r) return { status: 404, corpo: { erro: "Oferta nao encontrada." } };
    return { status: 200, corpo: r as unknown as Record<string, unknown> };
  }
  const r = await dispararOferta(opcoes.ofertaId, Boolean(opcoes.ignorarTravas));
  return { status: r.ok ? 200 : 422, corpo: r as unknown as Record<string, unknown> };
}

// ---------------------------------------------------------------- Status e grupos

export async function statusSistema(): Promise<Record<string, unknown>> {
  const db = getDb();
  const conta = (sql: string) => (db.prepare(sql).get() as { total: number }).total;
  let whatsapp: Record<string, unknown> = { online: false, instancias: [] };
  try {
    const r = await fetch(`${WA_URL}/status`, { cache: "no-store", headers: cabecalhosWhatsapp() });
    if (r.ok) whatsapp = { online: true, ...(await r.json()) };
  } catch {
    /* offline */
  }
  return {
    ok: true,
    modo_teste: emModoTeste(),
    ofertas_total: conta("SELECT COUNT(*) as total FROM ofertas"),
    ofertas_novas: conta("SELECT COUNT(*) as total FROM ofertas WHERE status = 'nova'"),
    ofertas_aprovadas: conta("SELECT COUNT(*) as total FROM ofertas WHERE status = 'aprovada'"),
    piloto: getConfigAutomacao(),
    whatsapp,
  };
}

export async function listarGrupos(): Promise<Resposta> {
  try {
    const [stRes, grRes] = await Promise.all([
      fetch(`${WA_URL}/status`, { cache: "no-store", headers: cabecalhosWhatsapp() }),
      fetch(`${WA_URL}/grupos?instancia=todas`, { cache: "no-store", headers: cabecalhosWhatsapp() }),
    ]);
    const st = stRes.ok ? await stRes.json() : { instancias: [] };
    const gr = grRes.ok ? await grRes.json() : { grupos: [] };
    return { status: 200, corpo: { instancias: st.instancias || [], grupos: gr.grupos || [] } };
  } catch {
    return { status: 503, corpo: { erro: "Servico WhatsApp offline.", instancias: [], grupos: [] } };
  }
}
