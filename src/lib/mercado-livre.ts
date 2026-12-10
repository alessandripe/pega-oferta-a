/**
 * Foto do produto do Mercado Livre pelo Chrome com o login do usuario (ideia do Vittor, Ofertaço).
 * O Mercado Livre manda robo para "verificacao de conta"; com a sessao logada a pagina do produto
 * abre normal. O perfil fica em dados/mercado-livre e so e usado depois do login em Contas de Afiliado.
 * Consultas em fila, uma a cada 5s, e pausa quando o ML responde 429.
 */
import { setTimeout as aguardar } from "node:timers/promises";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium, type BrowserContext, type Page, type Route } from "playwright-core";
import { localizarNavegador } from "./navegador-local";
import { precoDasPartesML } from "./preco";
import { API_LINK_CURTO_ML, lerRespostaLinkCurtoML, pedidoLinkCurtoML } from "./ml-link-curto";

const LOGIN = "https://www.mercadolivre.com.br/afiliados/linkbuilder";
const perfil = path.resolve(process.env.PEGA_DADOS_DIR?.trim() || path.join(process.cwd(), "dados"), "mercado-livre");
const estado = globalThis as typeof globalThis & {
  pegaMercadoLivre?: BrowserContext;
  pegaMercadoLivrePagina?: Page;
  pegaMercadoLivreLogin?: ChildProcess;
  pegaMercadoLivreFila?: Promise<unknown>;
  pegaMercadoLivreAguardarAte?: number;
  pegaMercadoLivreUltimaConsulta?: number;
  pegaMercadoLivrePausas429?: number;
  pegaMercadoLivrePedeLogin?: boolean;
};

function naFila<T>(fazer: () => Promise<T>): Promise<T> {
  const anterior = estado.pegaMercadoLivreFila || Promise.resolve();
  const vez = anterior.then(fazer);
  estado.pegaMercadoLivreFila = vez.catch(() => {});
  return vez;
}

function temLogin(): boolean {
  return fs.existsSync(path.join(perfil, "Local State"));
}

export function lerEstadoMercadoLivre() {
  if (!temLogin()) return { estado: "sem_login" as const };
  if (estado.pegaMercadoLivrePedeLogin) return { estado: "verificacao" as const };
  const ate = estado.pegaMercadoLivreAguardarAte || 0;
  return ate > Date.now()
    ? { estado: "pausado" as const, ate: new Date(ate).toISOString() }
    : { estado: "pronto" as const };
}

async function liberarConsulta() {
  if (lerEstadoMercadoLivre().estado !== "pronto" || estado.pegaMercadoLivreLogin) return false;
  const espera = 5_000 - (Date.now() - (estado.pegaMercadoLivreUltimaConsulta || 0));
  if (espera > 0) await aguardar(espera);
  if (lerEstadoMercadoLivre().estado !== "pronto" || estado.pegaMercadoLivreLogin) return false;
  estado.pegaMercadoLivreUltimaConsulta = Date.now();
  return true;
}

export function esperaMercadoLivre429(retryAfter: string | null, tentativa: number, agora = Date.now()) {
  const segundos = retryAfter?.trim() || "";
  const indicada = /^\d+$/.test(segundos) ? Number(segundos) * 1_000 : Date.parse(segundos) - agora;
  return Math.max(Number.isFinite(indicada) ? indicada : 0, Math.min(15 * 60_000, 60_000 * 2 ** tentativa));
}

function pausar(retryAfter: string | null) {
  const tentativa = estado.pegaMercadoLivrePausas429 || 0;
  estado.pegaMercadoLivrePausas429 = Math.min(tentativa + 1, 4);
  estado.pegaMercadoLivreAguardarAte = Date.now() + esperaMercadoLivre429(retryAfter, tentativa);
}

async function pagina(): Promise<Page> {
  if (!estado.pegaMercadoLivre) {
    const contexto = await chromium.launchPersistentContext(perfil, {
      executablePath: localizarNavegador(process.env.PEGA_ML_BROWSER),
      headless: process.env.PEGA_ML_HEADLESS === "1",
      chromiumSandbox: true,
      timeout: 15_000,
    });
    estado.pegaMercadoLivre = contexto;
    contexto.on("close", () => {
      if (estado.pegaMercadoLivre === contexto) delete estado.pegaMercadoLivre;
    });
  }
  const contexto = estado.pegaMercadoLivre;
  const anterior = estado.pegaMercadoLivrePagina;
  if (anterior && !anterior.isClosed() && anterior.context() === contexto) return anterior;
  const ativa = contexto.pages()[0] || (await contexto.newPage());
  estado.pegaMercadoLivrePagina = ativa;
  return ativa;
}

/** Abre o Chrome do pega no Mercado Livre para a pessoa fazer login (uma vez). */
export async function abrirLoginMercadoLivre() {
  return naFila(async () => {
    if (estado.pegaMercadoLivreLogin) return "ja_aberto";
    const navegador = localizarNavegador(process.env.PEGA_ML_BROWSER);
    await estado.pegaMercadoLivre?.close();
    fs.mkdirSync(perfil, { recursive: true });
    const login = spawn(navegador, [`--user-data-dir=${perfil}`, "--new-window", LOGIN], {
      detached: true,
      stdio: "ignore",
    });
    estado.pegaMercadoLivreLogin = login;
    const liberarPerfil = () => {
      if (estado.pegaMercadoLivreLogin === login) delete estado.pegaMercadoLivreLogin;
    };
    login.once("exit", liberarPerfil);
    login.once("error", liberarPerfil);
    await new Promise<void>((resolve, reject) => {
      login.once("spawn", resolve);
      login.once("error", reject);
    });
    login.unref();
    estado.pegaMercadoLivrePedeLogin = false;
    return "aberto";
  });
}

function urlProdutoMercadoLivre(valor: string): URL | undefined {
  try {
    const u = new URL(valor);
    if (
      u.protocol !== "https:" ||
      !/^(?:www\.|produto\.)?mercadolivre\.com\.br$/i.test(u.hostname) ||
      u.username ||
      u.password ||
      u.port ||
      !/\/(?:p\/MLB\d+|up\/MLBU\d+|MLB-?\d+)(?:[-/]|$)/i.test(u.pathname)
    )
      return;
    u.hash = "";
    for (const chave of [...u.searchParams.keys()]) {
      if (/^(matt_|utm_|tracking)/i.test(chave)) u.searchParams.delete(chave);
    }
    return u;
  } catch {
    return;
  }
}

export interface DadosProdutoMercadoLivre {
  foto: string;
  titulo: string;
  preco: number;
  precoAntigo: number;
}

/** Foto do produto lida na pagina aberta no Chrome logado. "" se nao tiver login ou nao der. */
export async function extrairFotoProdutoMercadoLivre(url: string): Promise<string> {
  return (await extrairDadosProdutoMercadoLivre(url))?.foto || "";
}

const dadosMlCache = globalThis as typeof globalThis & {
  pegaMlDados?: Map<string, { ate: number; dados: DadosProdutoMercadoLivre }>;
};

/**
 * Foto, titulo, preco atual e preco "de" (riscado) da pagina do produto aberta no Chrome logado.
 * null se nao tiver login, nao for pagina de produto ou nao der.
 */
export async function extrairDadosProdutoMercadoLivre(url: string): Promise<DadosProdutoMercadoLivre | null> {
  const produto = urlProdutoMercadoLivre(url);
  if (!produto || !temLogin()) return null;
  const cache = (dadosMlCache.pegaMlDados ||= new Map());
  const salvo = cache.get(produto.href);
  if (salvo && salvo.ate > Date.now()) return salvo.dados;
  return naFila(async () => {
    if (!(await liberarConsulta())) return null;
    // So deixa a aba falar com o proprio Mercado Livre e so navegar para pagina de produto
    const filtrar = async (rota: Route) => {
      const pedido = rota.request();
      const u = new URL(pedido.url());
      if (u.protocol !== "https:" || !/(^|\.)(mercadolivre\.com\.br|mlstatic\.com)$/i.test(u.hostname)) {
        await rota.abort();
        return;
      }
      if (pedido.isNavigationRequest() && !urlProdutoMercadoLivre(u.href)) {
        if (/\/captcha\//i.test(u.pathname) || /^\/login(?:\/|$)/i.test(u.pathname) || /account-verification/i.test(u.pathname)) {
          estado.pegaMercadoLivrePedeLogin = true;
        }
        await rota.abort();
        return;
      }
      await rota.continue();
    };
    let aba: Page | undefined;
    try {
      aba = await pagina();
      await aba.route("**/*", filtrar);
      const resposta = await aba.goto(produto.href, { waitUntil: "domcontentloaded", timeout: 15_000 });
      if (resposta?.status() === 429) {
        pausar(await resposta.headerValue("retry-after"));
        return null;
      }
      if (resposta?.status() === 401 || resposta?.status() === 403 || /\/captcha\//i.test(aba.url())) {
        estado.pegaMercadoLivrePedeLogin = true;
        return null;
      }
      if (!resposta?.ok() || !urlProdutoMercadoLivre(aba.url())) return null;
      estado.pegaMercadoLivrePausas429 = 0;
      const lido = await aba.evaluate(() => {
        const texto = (sel: string) => document.querySelector(sel)?.textContent?.trim() || "";
        const partes = (raiz: Element | null | undefined) => ({
          fracao: raiz?.querySelector(".andes-money-amount__fraction")?.textContent || "",
          centavos: raiz?.querySelector(".andes-money-amount__cents")?.textContent || "",
        });
        // Preco atual: o bloco principal de preco da pagina do produto
        const blocoAtual =
          document.querySelector(".ui-pdp-price__second-line .andes-money-amount") ||
          document.querySelector('[data-testid="price-part"] .andes-money-amount');
        const blocoAntigo =
          document.querySelector(".ui-pdp-price__original-value") ||
          document.querySelector("s.andes-money-amount--previous");
        return {
          foto:
            document.querySelector<HTMLMetaElement>('meta[property="og:image:secure_url"], meta[property="og:image"]')?.content ||
            document.querySelector<HTMLImageElement>("img.ui-pdp-gallery__figure__image")?.currentSrc ||
            document.querySelector<HTMLImageElement>("img.ui-pdp-gallery__figure__image")?.src ||
            "",
          titulo: texto("h1.ui-pdp-title") || document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content || "",
          precoMeta: document.querySelector<HTMLMetaElement>('meta[itemprop="price"]')?.content || "",
          atual: partes(blocoAtual),
          antigo: partes(blocoAntigo),
        };
      });
      const metaNum = Number(lido.precoMeta);
      const preco =
        Number.isFinite(metaNum) && metaNum > 0 ? metaNum : precoDasPartesML(lido.atual.fracao, lido.atual.centavos);
      const antigo = precoDasPartesML(lido.antigo.fracao, lido.antigo.centavos);
      const dados: DadosProdutoMercadoLivre = {
        foto: /^https:\/\/[a-z0-9.-]*mlstatic\.com\//i.test(lido.foto) ? lido.foto : "",
        titulo: lido.titulo.replace(/\s*\|\s*Mercado Livre.*$/i, "").replace(/\s+/g, " ").trim().slice(0, 200),
        preco: preco > 0 && preco < 1_000_000 ? Math.round(preco * 100) / 100 : 0,
        precoAntigo: antigo > preco && antigo < 1_500_000 ? Math.round(antigo * 100) / 100 : 0,
      };
      if (cache.size > 500) cache.clear();
      cache.set(produto.href, { ate: Date.now() + 10 * 60_000, dados });
      return dados;
    } catch {
      return null;
    } finally {
      await aba?.unroute("**/*", filtrar).catch(() => {});
    }
  });
}

// ---------- Link curto do Gerador de Links (mercadolivre.com/sec/...) ----------

const linksCurtos = globalThis as typeof globalThis & {
  pegaMlCurtos?: Map<string, string>;
  pegaMlAbaLinks?: Page;
  pegaMlAbaLinksDesde?: number;
  pegaMlUltimoCurto?: number;
};

/** Aba so do Gerador de Links: fica aberta para reaproveitar o csrf (recarrega a cada 20 min). */
async function abaGeradorDeLinks(): Promise<Page | null> {
  await pagina();
  const contexto = estado.pegaMercadoLivre!;
  let aba = linksCurtos.pegaMlAbaLinks;
  const velha = Date.now() - (linksCurtos.pegaMlAbaLinksDesde || 0) > 20 * 60_000;
  if (aba && !aba.isClosed() && aba.context() === contexto && !velha && /\/afiliados\/linkbuilder/.test(aba.url())) return aba;
  if (!aba || aba.isClosed() || aba.context() !== contexto) {
    aba = await contexto.newPage();
    // So fala com o proprio Mercado Livre
    await aba.route("**/*", async (rota) => {
      const u = new URL(rota.request().url());
      if (u.protocol === "https:" && /(^|\.)(mercadolivre\.com\.br|mercadolivre\.com|mlstatic\.com|meli\.la)$/i.test(u.hostname)) {
        await rota.continue();
      } else {
        await rota.abort();
      }
    });
    linksCurtos.pegaMlAbaLinks = aba;
  }
  const resposta = await aba.goto(LOGIN, { waitUntil: "domcontentloaded", timeout: 15_000 });
  if (resposta?.status() === 429) {
    pausar(await resposta.headerValue("retry-after"));
    return null;
  }
  if (!/\/afiliados\/linkbuilder/.test(aba.url())) {
    // Mandou para o login ou verificacao: a sessao do ML expirou
    if (/\/login|captcha|account-verification/i.test(aba.url())) estado.pegaMercadoLivrePedeLogin = true;
    return null;
  }
  linksCurtos.pegaMlAbaLinksDesde = Date.now();
  return aba;
}

/**
 * Link curto do ML (o mesmo do Gerador de Links do ML Afiliados) para o link longo de afiliado.
 * Usa o Chrome logado em Contas de Afiliado. Devolve "" se nao tiver login ou se falhar: quem chama
 * continua com o link longo, que credita do mesmo jeito.
 */
export async function linkCurtoMercadoLivre(urlAfiliado: string): Promise<string> {
  if (process.env.PEGA_ML_LINK_CURTO === "0") return "";
  const pedido = pedidoLinkCurtoML(urlAfiliado);
  if (!pedido || !temLogin()) return "";
  const cache = (linksCurtos.pegaMlCurtos ||= new Map());
  const chave = `${pedido.produto}|${pedido.tag}|${pedido.tool}`;
  const salvo = cache.get(chave);
  if (salvo) return salvo;
  const tentativa = naFila(async () => {
    if (lerEstadoMercadoLivre().estado !== "pronto" || estado.pegaMercadoLivreLogin) return "";
    const espera = 1_500 - (Date.now() - (linksCurtos.pegaMlUltimoCurto || 0));
    if (espera > 0) await aguardar(espera);
    linksCurtos.pegaMlUltimoCurto = Date.now();
    try {
      let aba = await abaGeradorDeLinks();
      if (!aba) return "";
      const chamar = (p: Page) =>
        p.evaluate(
          async ({ api, urls, tag }) => {
            const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || "";
            const r = await fetch(api, {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json", Accept: "application/json", "x-csrf-token": csrf },
              body: JSON.stringify({ urls, tag }),
            });
            return { status: r.status, corpo: (await r.text()).slice(0, 20_000), retry: r.headers.get("retry-after") };
          },
          { api: API_LINK_CURTO_ML, urls: [pedido.produto], tag: pedido.tag }
        );
      let r = await chamar(aba);
      if (r.status === 401 || r.status === 403) {
        // csrf vencido: recarrega a pagina uma vez e tenta de novo
        linksCurtos.pegaMlAbaLinksDesde = 0;
        aba = await abaGeradorDeLinks();
        if (!aba) return "";
        r = await chamar(aba);
      }
      if (r.status === 429) {
        pausar(r.retry);
        return "";
      }
      if (r.status < 200 || r.status >= 300) return "";
      const curto = lerRespostaLinkCurtoML(r.corpo, pedido);
      if (curto) {
        if (cache.size > 5000) cache.clear();
        cache.set(chave, curto);
      }
      return curto;
    } catch {
      return "";
    }
  });
  // Nao segura o envio: se o ML demorar, segue com o link longo
  return Promise.race([tentativa, aguardar(25_000, "")]);
}
