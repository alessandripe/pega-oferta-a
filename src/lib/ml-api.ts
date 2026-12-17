import crypto from "node:crypto";
import { getDb } from "./db";
import { idsMercadoLivre } from "./titulo-link";

/**
 * API oficial do Mercado Livre (developers.mercadolivre.com.br).
 * O site do ML nao mostra o produto para servidor de datacenter (VPS) e a API publica pede token.
 * Com um app de desenvolvedor (gratis) e um "Conectar" unico, o painel le nome, foto e preco
 * pelo ID do produto (MLB...) que esta no proprio link, sem navegador.
 * Token dura 6 h e e renovado sozinho com o refresh_token (que troca a cada uso).
 */
const API = "https://api.mercadolibre.com";
const AUTORIZACAO = "https://auth.mercadolivre.com.br/authorization";

function lerCfg(chave: string): string {
  const row = getDb().prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(chave) as
    | { valor: string }
    | undefined;
  return (row?.valor || "").trim();
}

function gravarCfg(chave: string, valor: string) {
  getDb()
    .prepare(
      "INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor"
    )
    .run(chave, valor);
}

function appMl(): { clientId: string; secret: string } | null {
  const clientId = lerCfg("ml_api_client_id");
  const secret = lerCfg("ml_api_client_secret");
  return clientId && secret ? { clientId, secret } : null;
}

/** O que a tela pode ver: nunca devolve a Secret nem os tokens. */
export function statusMlApi() {
  return {
    client_id: lerCfg("ml_api_client_id"),
    app_salvo: Boolean(appMl()),
    conectado: Boolean(appMl() && lerCfg("ml_api_refresh_token")),
    erro: lerCfg("ml_api_ultimo_erro"),
  };
}

export function salvarAppMl(clientId: string, secret?: string) {
  const id = clientId.replace(/\D/g, "").slice(0, 30);
  const mudouApp = id !== lerCfg("ml_api_client_id");
  gravarCfg("ml_api_client_id", id);
  if (secret !== undefined && secret.trim()) gravarCfg("ml_api_client_secret", secret.trim().slice(0, 200));
  if (!id) gravarCfg("ml_api_client_secret", "");
  if (mudouApp || !id) desconectarMl();
}

export function desconectarMl() {
  gravarCfg("ml_api_access_token", "");
  gravarCfg("ml_api_refresh_token", "");
  gravarCfg("ml_api_expira", "0");
}

/** Endereco para onde o ML volta depois do "Autorizar" (tem que ser igual ao cadastrado no app). */
export function urlRetornoMl(origem: string): string {
  return `${origem.replace(/\/+$/, "")}/api/afiliados/ml-api/retorno`;
}

/** Link da tela "Autorizar" do ML. O state evita que outro site complete a conexao. */
export function urlAutorizacaoMl(origem: string): string | null {
  const app = appMl();
  if (!app) return null;
  const state = crypto.randomBytes(16).toString("hex");
  gravarCfg("ml_api_state", state);
  const u = new URL(AUTORIZACAO);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", app.clientId);
  u.searchParams.set("redirect_uri", urlRetornoMl(origem));
  u.searchParams.set("state", state);
  return u.toString();
}

async function pedirToken(campos: Record<string, string>): Promise<{ ok: true } | { ok: false; erro: string }> {
  try {
    const res = await fetch(`${API}/oauth/token`, {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(campos).toString(),
    });
    const d = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      message?: string;
      error?: string;
    };
    if (!res.ok || !d.access_token) {
      const erro = d.message || d.error || `ML respondeu ${res.status}`;
      gravarCfg("ml_api_ultimo_erro", erro.slice(0, 200));
      return { ok: false, erro };
    }
    gravarCfg("ml_api_access_token", d.access_token);
    if (d.refresh_token) gravarCfg("ml_api_refresh_token", d.refresh_token);
    gravarCfg("ml_api_expira", String(Date.now() + Math.max(60, Number(d.expires_in) || 21_600) * 1000));
    gravarCfg("ml_api_ultimo_erro", "");
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "Falha ao falar com o Mercado Livre." };
  }
}

/** Volta do "Autorizar": troca o code pelo token. */
export async function concluirConexaoMl(code: string, state: string, origem: string) {
  const app = appMl();
  if (!app) return { ok: false as const, erro: "Salve o Client ID e a Secret primeiro." };
  const esperado = lerCfg("ml_api_state");
  if (!esperado || !state || esperado.length !== state.length || !crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(state))) {
    return { ok: false as const, erro: "Conexão expirada. Clique em Conectar de novo." };
  }
  gravarCfg("ml_api_state", "");
  return pedirToken({
    grant_type: "authorization_code",
    client_id: app.clientId,
    client_secret: app.secret,
    code,
    redirect_uri: urlRetornoMl(origem),
  });
}

const renovando = globalThis as typeof globalThis & { pegaMlApiRenovando?: Promise<unknown> | null };

/** Token valido (renova se faltar menos de 5 min). "" se nao estiver conectado. */
async function tokenMl(): Promise<string> {
  const app = appMl();
  const refresh = lerCfg("ml_api_refresh_token");
  if (!app || !refresh) return "";
  if (Number(lerCfg("ml_api_expira")) - Date.now() > 5 * 60_000) return lerCfg("ml_api_access_token");
  // Um pedido de renovacao por vez: o refresh_token so vale uma vez
  renovando.pegaMlApiRenovando ||= pedirToken({
    grant_type: "refresh_token",
    client_id: app.clientId,
    client_secret: app.secret,
    refresh_token: refresh,
  }).finally(() => {
    renovando.pegaMlApiRenovando = null;
  });
  await renovando.pegaMlApiRenovando;
  return Number(lerCfg("ml_api_expira")) > Date.now() ? lerCfg("ml_api_access_token") : "";
}

async function getMl<T>(caminho: string, token: string): Promise<T | null> {
  try {
    const res = await fetch(`${API}${caminho}`, {
      signal: AbortSignal.timeout(8_000),
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function fotoMl(u: string | undefined): string {
  const f = (u || "").replace(/^http:\/\//i, "https://");
  return /^https:\/\/[a-z0-9.-]*mlstatic\.com\//i.test(f) ? f : "";
}

function precoOk(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : 0;
}

interface ItemMl {
  title?: string;
  price?: number;
  original_price?: number | null;
  secure_thumbnail?: string;
  thumbnail?: string;
  pictures?: Array<{ secure_url?: string; url?: string }>;
}

/** Nome, foto e preco pela API oficial. null se nao estiver conectado ou nao achar. */
export async function dadosProdutoMlApi(
  url: string
): Promise<DadosMl | null> {
  const { produto, item } = idsMercadoLivre(url);
  if (!produto && !item) return null;
  const chave = `${produto}|${item}`;
  const cache = (cacheMl.pegaMlApiCache ||= new Map());
  const salvo = cache.get(chave);
  if (salvo && salvo.ate > Date.now()) return salvo.dados;
  const token = await tokenMl();
  if (!token) return null;
  const dados = await lerProdutoMl(produto, item, token);
  if (cache.size > 500) cache.clear();
  if (dados) cache.set(chave, { ate: Date.now() + 10 * 60_000, dados });
  return dados;
}

type DadosMl = { foto: string; titulo: string; preco: number; precoAntigo: number };
const cacheMl = globalThis as typeof globalThis & { pegaMlApiCache?: Map<string, { ate: number; dados: DadosMl }> };

async function lerProdutoMl(produto: string, item: string, token: string): Promise<DadosMl | null> {

  let titulo = "";
  let foto = "";
  let preco = 0;
  let precoAntigo = 0;

  if (produto) {
    const p = await getMl<{
      name?: string;
      pictures?: Array<{ url?: string }>;
      buy_box_winner?: { price?: number; original_price?: number | null } | null;
    }>(`/products/${produto}`, token);
    if (p) {
      titulo = p.name || "";
      foto = fotoMl(p.pictures?.[0]?.url);
      preco = precoOk(p.buy_box_winner?.price);
      precoAntigo = precoOk(p.buy_box_winner?.original_price);
    }
    if (!preco && !item) {
      const lista = await getMl<{ results?: Array<{ price?: number; original_price?: number | null }> }>(
        `/products/${produto}/items?limit=1`,
        token
      );
      const r = lista?.results?.[0];
      if (r) {
        preco = precoOk(r.price);
        precoAntigo = precoOk(r.original_price);
      }
    }
  }

  if (item && (!titulo || !foto || !preco)) {
    const i = await getMl<ItemMl>(`/items/${item}`, token);
    if (i) {
      titulo ||= i.title || "";
      foto ||= fotoMl(i.pictures?.[0]?.secure_url || i.pictures?.[0]?.url || i.secure_thumbnail || i.thumbnail);
      if (!preco) {
        preco = precoOk(i.price);
        precoAntigo = precoOk(i.original_price);
      }
    }
  }

  if (!titulo && !foto && !preco) return null;
  return {
    foto,
    titulo: titulo.replace(/\s+/g, " ").trim().slice(0, 200),
    preco,
    precoAntigo: precoAntigo > preco ? precoAntigo : 0,
  };
}
