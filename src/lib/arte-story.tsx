/**
 * Arte de uma oferta com a foto do produto, em story (1080x1920) ou post do feed (1080x1350),
 * com o modelo que cada um configura em Outras Redes > Arte: modelo, cores, logo, mascote,
 * @ do perfil e a chamada do rodape. Com a variacao ligada, cada post sai com um modelo e
 * uma paleta diferentes (ver arte-variacao.ts).
 * Usa o next/og (satori + resvg) que ja vem no Next e a IBM Plex Mono do projeto.
 */
import fs from "node:fs";
import path from "node:path";
import type { ReactElement, ReactNode } from "react";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getDb, type Oferta } from "./db";
import { fetchSeguro } from "./rede-segura";
import {
  IDS_PALETAS,
  LAYOUTS_ARTE,
  PALETA_MINHA,
  TAMANHOS,
  sortearVariacao,
  type FormatoArte,
  type LayoutArte,
  type Paleta,
  type Variacao,
} from "./arte-variacao";

export { LAYOUTS_ARTE, type FormatoArte, type LayoutArte, type Variacao };

export type PosicaoLogo = "esquerda" | "centro" | "direita";

export interface ModeloArte {
  layout: LayoutArte;
  tema: "claro" | "escuro";
  /** Cor do preco e da etiqueta de desconto (#rrggbb). */
  cor: string;
  /** Logo em data URI (PNG, JPEG, WebP ou SVG). Vazio = sem logo. */
  logo: string;
  /** Logo para fundo escuro (opcional). Vazio = usa o logo normal. */
  logo_escuro: string;
  logo_posicao: PosicaoLogo;
  /** Altura do logo em pixels na arte de 1080x1920. */
  logo_altura: number;
  /** "@perfil" no topo, no lugar de "OFERTA". */
  arroba: string;
  chamada: string;
  subchamada: string;
  /** Ate 3 imagens do mascote (data URI). O modelo "compadre" sorteia uma. */
  mascotes: string[];
  /** Sorteia o modelo a cada post. */
  variar_layout: boolean;
  /** Sorteia as cores a cada post, entre as paletas escolhidas. */
  variar_cores: boolean;
  paletas: string[];
  /** Usa a arte (formato feed) tambem nos posts do Facebook, X, Threads, Bluesky... em vez da foto pura. */
  arte_nos_posts: boolean;
}

export const MODELO_PADRAO: ModeloArte = {
  layout: "cartao",
  tema: "claro",
  cor: "#b45309",
  logo: "",
  logo_escuro: "",
  logo_posicao: "centro",
  logo_altura: 110,
  arroba: "",
  chamada: "ENTRE NO NOSSO GRUPO",
  subchamada: "link na bio",
  mascotes: [],
  variar_layout: false,
  variar_cores: false,
  paletas: [...IDS_PALETAS],
  arte_nos_posts: false,
};

const CHAVE = "arte_story_modelo";
const IMAGEM_MAX_BYTES = 512 * 1024;
const MAX_MASCOTES = 3;
const RE_IMAGEM = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

function erroImagem(valor: string, nome: string): string {
  if (!valor) return "";
  if (!RE_IMAGEM.test(valor)) return `${nome} inválido. Envie PNG, JPG, WebP ou SVG.`;
  if (Buffer.byteLength(valor.split(",")[1] || "", "base64") > IMAGEM_MAX_BYTES) return `${nome} grande demais (máximo 512 KB).`;
  return "";
}

/** Confere e completa o modelo vindo da tela. Devolve o erro em vez de salvar algo quebrado. */
export function validarModelo(bruto: unknown): { modelo: ModeloArte } | { erro: string } {
  const b = (bruto && typeof bruto === "object" ? bruto : {}) as Partial<Record<keyof ModeloArte, unknown>>;
  const texto = (v: unknown, padrao: string, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : padrao);
  const cor = texto(b.cor, MODELO_PADRAO.cor, 7);
  if (!/^#[0-9a-f]{6}$/i.test(cor)) return { erro: "Cor inválida. Use o formato #rrggbb." };
  const logo = texto(b.logo, "", IMAGEM_MAX_BYTES * 2);
  const logoEscuro = texto(b.logo_escuro, "", IMAGEM_MAX_BYTES * 2);
  const mascotes = (Array.isArray(b.mascotes) ? b.mascotes : [])
    .filter((m): m is string => typeof m === "string" && m.length > 0)
    .slice(0, MAX_MASCOTES)
    .map((m) => m.trim());
  const erro =
    erroImagem(logo, "Logo") || erroImagem(logoEscuro, "Logo para fundo escuro") || mascotes.map((m) => erroImagem(m, "Mascote")).find(Boolean);
  if (erro) return { erro };
  const posicao = b.logo_posicao === "esquerda" || b.logo_posicao === "direita" ? b.logo_posicao : "centro";
  const altura = Math.round(Number(b.logo_altura));
  const arroba = texto(b.arroba, "", 31).replace(/^@*/, "");
  if (arroba && !/^[A-Za-z0-9._]{1,30}$/.test(arroba)) return { erro: "@ do perfil inválido." };
  const validas = [...IDS_PALETAS, PALETA_MINHA];
  const paletas = Array.isArray(b.paletas)
    ? [...new Set(b.paletas.filter((p): p is string => typeof p === "string" && validas.includes(p)))]
    : [...MODELO_PADRAO.paletas];
  const variarCores = b.variar_cores === true;
  if (variarCores && paletas.length === 0) return { erro: "Escolha pelo menos uma paleta para variar as cores." };
  return {
    modelo: {
      layout: LAYOUTS_ARTE.includes(b.layout as LayoutArte) ? (b.layout as LayoutArte) : "cartao",
      tema: b.tema === "escuro" ? "escuro" : "claro",
      cor: cor.toLowerCase(),
      logo,
      logo_escuro: logoEscuro,
      logo_posicao: posicao,
      logo_altura: Number.isFinite(altura) ? Math.min(200, Math.max(50, altura)) : MODELO_PADRAO.logo_altura,
      arroba: arroba ? `@${arroba}` : "",
      chamada: texto(b.chamada, MODELO_PADRAO.chamada, 28) || MODELO_PADRAO.chamada,
      subchamada: texto(b.subchamada, MODELO_PADRAO.subchamada, 40),
      mascotes,
      variar_layout: b.variar_layout === true,
      variar_cores: variarCores,
      paletas,
      arte_nos_posts: b.arte_nos_posts === true,
    },
  };
}

export function lerModeloArte(): ModeloArte {
  const row = getDb().prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(CHAVE) as { valor: string } | undefined;
  if (!row) return { ...MODELO_PADRAO };
  try {
    const r = validarModelo(JSON.parse(row.valor));
    return "modelo" in r ? r.modelo : { ...MODELO_PADRAO };
  } catch {
    return { ...MODELO_PADRAO };
  }
}

export function salvarModeloArte(modelo: ModeloArte) {
  getDb()
    .prepare("INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor")
    .run(CHAVE, JSON.stringify(modelo));
}

const LOJAS: Record<string, string> = {
  amazon: "Amazon",
  mercadolivre: "Mercado Livre",
  shopee: "Shopee",
  aliexpress: "AliExpress",
  magalu: "Magalu",
};

let fontes: { r: Buffer; b: Buffer } | null = null;
function fontesPlex() {
  if (!fontes) {
    const pasta = path.join(process.cwd(), "node_modules/@fontsource/ibm-plex-mono/files");
    fontes = {
      r: fs.readFileSync(path.join(pasta, "ibm-plex-mono-latin-400-normal.woff")),
      b: fs.readFileSync(path.join(pasta, "ibm-plex-mono-latin-700-normal.woff")),
    };
  }
  return fontes;
}

/** Foto do produto como PNG em data URI (o satori nao le WebP/AVIF). Vazio se nao der para baixar. */
async function fotoDoProduto(url: string): Promise<string> {
  if (!/^https:\/\//i.test(url || "")) return "";
  try {
    const res = await fetchSeguro(url, { signal: AbortSignal.timeout(12_000), headers: { Accept: "image/*" } });
    if (!res.ok || !/^image\//i.test(res.headers.get("content-type") || "")) return "";
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > 15 * 1024 * 1024) return "";
    const png = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return "";
  }
}

function reais(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v).replace(/ /g, " ");
}

const cacheImagem = new Map<string, string>();

/**
 * Imagem (logo ou mascote) pronta para a arte, no dobro da altura usada para ficar nitida.
 * SVG vira PNG antes: o renderizador da arte nao tem fontes para texto dentro do SVG (o texto sumia).
 * Imagem pequena (o mascote tem 200px) e ampliada aqui, com filtro bom, em vez de pelo renderizador.
 */
async function imagemPronta(dataUri: string, altura: number): Promise<string> {
  if (!dataUri) return "";
  const chave = `${altura}:${dataUri.length}:${dataUri.slice(-64)}`;
  const salvo = cacheImagem.get(chave);
  if (salvo) return salvo;
  try {
    const bytes = Buffer.from(dataUri.slice(dataUri.indexOf(",") + 1), "base64");
    const svg = dataUri.startsWith("data:image/svg+xml");
    const png = await sharp(bytes, { density: svg ? 300 : 72, limitInputPixels: 40_000_000 })
      .resize({ height: altura * 2, kernel: "lanczos3" })
      .png()
      .toBuffer();
    const pronto = `data:image/png;base64,${png.toString("base64")}`;
    if (cacheImagem.size > 40) cacheImagem.clear();
    cacheImagem.set(chave, pronto);
    return pronto;
  } catch {
    return dataUri.startsWith("data:image/svg+xml") ? "" : dataUri;
  }
}

type DadosArte = Pick<Oferta, "titulo" | "loja" | "preco" | "preco_antigo" | "desconto_pct" | "cupom" | "imagem_url">;

/** Ultima variacao usada em cada formato, para o proximo post nao repetir. */
const ultimaVariacao: Partial<Record<FormatoArte, { layout: LayoutArte; paleta: string }>> = {};

export function escolherVariacao(modelo: ModeloArte, formato: FormatoArte = "story"): Variacao {
  const v = sortearVariacao(
    { ...modelo, tem_mascote: modelo.mascotes.length > 0 },
    ultimaVariacao[formato],
    Math.random,
    modelo.mascotes.length
  );
  ultimaVariacao[formato] = { layout: v.layout, paleta: v.paleta.id };
  return v;
}

export interface OpcoesArte {
  modelo?: ModeloArte;
  formato?: FormatoArte;
  /** Variacao ja escolhida. Sem ela, sorteia (ou usa a fixa, se a variacao estiver desligada). */
  variacao?: Variacao;
}

/** Gera a arte em JPEG (o Instagram so aceita JPEG) e diz qual variacao saiu. */
export async function gerarArte(oferta: DadosArte, opcoes: OpcoesArte = {}): Promise<{ jpeg: Buffer; variacao: Variacao }> {
  const modelo = opcoes.modelo || lerModeloArte();
  const formato = opcoes.formato || "story";
  const variacao = opcoes.variacao || escolherVariacao(modelo, formato);
  const p: Paleta = variacao.paleta;
  let layout = variacao.layout;
  if (layout === "compadre" && !modelo.mascotes.length) layout = "destaque";

  const { largura: W, altura: H } = TAMANHOS[formato];
  const story = formato === "story";
  const k = story ? 1 : 0.8;
  const z = (n: number) => Math.round(n * k);
  // O Instagram cobre ~250px no topo (barra e perfil) e embaixo (campo de mensagem) do story
  const padTopo = story ? 250 : 64;
  const padBase = story ? 260 : 64;
  const padLado = story ? 72 : 64;

  const alturaLogo = story ? modelo.logo_altura : Math.min(90, Math.round(modelo.logo_altura * 0.75));
  const alturaMascote = story ? 400 : 290;
  const logoFundo = (escuro: boolean) => (escuro && modelo.logo_escuro ? modelo.logo_escuro : modelo.logo);
  // Na vitrine o logo fica no branco; nos outros, no fundo da paleta
  const logoUsado = layout === "vitrine" ? modelo.logo : logoFundo(p.escuro);
  const mascoteUsado = layout === "compadre" ? modelo.mascotes[variacao.mascote % modelo.mascotes.length] || "" : "";

  const [foto, logo, mascote] = await Promise.all([
    fotoDoProduto(oferta.imagem_url),
    imagemPronta(logoUsado, alturaLogo),
    imagemPronta(mascoteUsado, alturaMascote),
  ]);
  const loja = (LOJAS[oferta.loja] || oferta.loja || "").toUpperCase();
  const topo = [modelo.arroba || "OFERTA", loja].filter(Boolean).join(" · ");
  const antigo = oferta.preco_antigo && oferta.preco_antigo > oferta.preco ? oferta.preco_antigo : null;
  const alinhar = { esquerda: "flex-start", centro: "center", direita: "flex-end" }[modelo.logo_posicao];
  const precoTxt = oferta.preco > 0 ? reais(oferta.preco) : "VER PREÇO";

  // Em fundo da mesma cor do logo (ex.: laranja), o logo vai numa plaquinha creme para nao sumir
  const selado = p.logoNoSelo && layout !== "vitrine";
  const alturaImgLogo = selado ? alturaLogo - z(28) : alturaLogo;
  const logoTopo = logo ? (
    <div style={{ display: "flex", justifyContent: alinhar, height: alturaLogo, marginBottom: z(28), flexShrink: 0 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          height: alturaLogo,
          ...(selado ? { background: "#FFF7EC", borderRadius: 999, padding: `0 ${z(36)}px` } : {}),
        }}
      >
        <img src={logo} style={{ height: alturaImgLogo, maxWidth: W - 2 * padLado - 80, objectFit: "contain" }} alt="" />
      </div>
    </div>
  ) : null;
  const fotoOuLoja = foto ? (
    <img src={foto} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} alt="" />
  ) : (
    <div style={{ fontSize: z(44), color: "#857e75" }}>{LOJAS[oferta.loja] || "Oferta"}</div>
  );
  const tituloBloco = (tamanho: number, linhas: number, cor_: string, centro = false) => (
    <div
      style={{
        maxHeight: Math.ceil(tamanho * 1.25 * linhas) + 2,
        flexShrink: 0,
        overflow: "hidden",
        fontSize: tamanho,
        fontWeight: 700,
        lineHeight: 1.25,
        color: cor_,
        display: "block",
        lineClamp: linhas,
        textAlign: centro ? "center" : "left",
      }}
    >
      {oferta.titulo}
    </div>
  );
  // O satori nao desfaz o <>...</>: trata como um bloco so (em linha). Por isso os filhos vao soltos.
  const fundoArte = (fragmento: ReactElement<{ children: ReactNode }>, fundo = p.fundo, extra: Record<string, unknown> = {}) => (
    <div
      style={{
        width: W,
        height: H,
        display: "flex",
        flexDirection: "column",
        background: fundo,
        color: p.texto,
        fontFamily: "Plex",
        padding: `${padTopo}px ${padLado}px ${padBase}px`,
        ...extra,
      }}
    >
      {fragmento.props.children}
    </div>
  );
  const chamadaCaixa = (fundo: string, cor_: string, apagado: string, redonda = false) => (
    <div
      style={{
        marginTop: z(36),
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: fundo,
        color: cor_,
        borderRadius: redonda ? 999 : z(32),
        padding: redonda ? `${z(26)}px 32px` : `${z(36)}px 32px`,
      }}
    >
      <div style={{ fontSize: z(54), fontWeight: 700 }}>{modelo.chamada}</div>
      {modelo.subchamada ? <div style={{ marginTop: z(8), fontSize: z(38), color: apagado }}>{modelo.subchamada}</div> : null}
    </div>
  );

  // CARTAO: foto num cartao branco, preco e chamada embaixo
  const cartao = fundoArte(
    <>
      {logoTopo}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <div style={{ fontSize: z(38), color: p.apagado, letterSpacing: 2 }}>{topo}</div>
        {oferta.desconto_pct ? (
          <div style={{ fontSize: z(52), fontWeight: 700, color: p.sobreDestaque, background: p.destaque, padding: `${z(10)}px ${z(28)}px`, borderRadius: 16 }}>
            {`-${oferta.desconto_pct}%`}
          </div>
        ) : null}
      </div>
      <div
        style={{
          marginTop: z(36),
          flexGrow: 1,
          flexShrink: 1,
          minHeight: 300,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderRadius: z(40),
          padding: z(44),
        }}
      >
        {fotoOuLoja}
      </div>
      <div style={{ marginTop: z(36), display: "flex" }}>{tituloBloco(z(46), story ? 3 : 2, p.texto)}</div>
      <div style={{ marginTop: z(20), display: "flex", flexDirection: "column", flexShrink: 0 }}>
        {antigo ? <div style={{ fontSize: z(44), color: p.apagado, textDecoration: "line-through" }}>{`de ${reais(antigo)}`}</div> : null}
        <div style={{ fontSize: z(128), fontWeight: 700, color: p.destaque, lineHeight: 1.05, letterSpacing: -4 }}>{precoTxt}</div>
        {oferta.cupom ? <div style={{ marginTop: 8, fontSize: z(44) }}>{`cupom ${oferta.cupom}`}</div> : null}
      </div>
      {chamadaCaixa(p.chamada, p.sobreChamada, p.sobreChamadaApagado)}
    </>
  );

  // VITRINE: foto grande no branco, faixa colorida com titulo, preco e a chamada
  const vitrine = (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#ffffff", fontFamily: "Plex" }}>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexShrink: 1, padding: `${padTopo}px ${padLado}px ${z(40)}px`, minHeight: 400 }}>
        {logoTopo}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0, color: "#57524b" }}>
          <div style={{ fontSize: z(36), letterSpacing: 2 }}>{topo}</div>
          {oferta.desconto_pct ? <div style={{ fontSize: z(50), fontWeight: 700, color: p.destaque }}>{`-${oferta.desconto_pct}%`}</div> : null}
        </div>
        <div style={{ display: "flex", flexGrow: 1, alignItems: "center", justifyContent: "center", marginTop: z(24), minHeight: 250 }}>{fotoOuLoja}</div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
          background: p.faixa,
          color: p.sobreFaixa,
          padding: `${z(56)}px ${padLado}px ${padBase}px`,
          borderTopLeftRadius: z(56),
          borderTopRightRadius: z(56),
        }}
      >
        {tituloBloco(z(44), 2, p.sobreFaixa)}
        {antigo ? (
          <div style={{ marginTop: z(18), fontSize: z(42), color: p.sobreFaixaApagado, textDecoration: "line-through" }}>{`de ${reais(antigo)}`}</div>
        ) : null}
        <div style={{ fontSize: z(136), fontWeight: 700, lineHeight: 1.05, letterSpacing: -4, color: p.precoFaixa }}>{precoTxt}</div>
        {oferta.cupom ? <div style={{ marginTop: 6, fontSize: z(42) }}>{`cupom ${oferta.cupom}`}</div> : null}
        <div
          style={{
            marginTop: z(40),
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            background: "#ffffff",
            color: p.faixa,
            borderRadius: 999,
            padding: `${z(26)}px 32px`,
          }}
        >
          <div style={{ fontSize: z(50), fontWeight: 700 }}>{modelo.chamada}</div>
          {modelo.subchamada ? <div style={{ marginTop: 4, fontSize: z(34), color: "#57524b" }}>{modelo.subchamada}</div> : null}
        </div>
      </div>
    </div>
  );

  // ETIQUETA: foto num circulo e o preco numa etiqueta de loja inclinada
  const circulo = story ? 560 : 440;
  const etiqueta = fundoArte(
    <>
      {logoTopo}
      <div style={{ display: "flex", justifyContent: "center", fontSize: z(36), color: p.apagado, letterSpacing: 2, flexShrink: 0 }}>{topo}</div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: z(36), flexShrink: 0 }}>
        <div
          style={{
            width: circulo,
            height: circulo,
            borderRadius: circulo / 2,
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: z(90),
            border: `${z(12)}px solid ${p.destaque}`,
          }}
        >
          {fotoOuLoja}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: z(44), flexShrink: 0 }}>{tituloBloco(z(42), 2, p.texto, true)}</div>
      <div style={{ display: "flex", flexGrow: 1, alignItems: "center", justifyContent: "center", minHeight: z(340), flexShrink: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            background: p.destaque,
            color: p.sobreDestaque,
            borderRadius: z(28),
            padding: `${z(28)}px ${z(56)}px ${z(28)}px ${z(40)}px`,
            transform: "rotate(-4deg)",
          }}
        >
          <div style={{ width: z(40), height: z(40), borderRadius: z(20), background: p.fundo, marginRight: z(32) }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            {antigo || oferta.desconto_pct ? (
              <div style={{ fontSize: z(38), opacity: 0.85 }}>
                {[antigo ? `de ${reais(antigo)}` : "", oferta.desconto_pct ? `-${oferta.desconto_pct}%` : ""].filter(Boolean).join("  ·  ")}
              </div>
            ) : null}
            <div style={{ fontSize: z(124), fontWeight: 700, lineHeight: 1.05, letterSpacing: -4 }}>{precoTxt}</div>
            {oferta.cupom ? <div style={{ fontSize: z(38) }}>{`cupom ${oferta.cupom}`}</div> : null}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
        <div style={{ fontSize: z(54), fontWeight: 700, borderBottom: `${z(8)}px solid ${p.destaque}`, paddingBottom: 8 }}>{modelo.chamada}</div>
        {modelo.subchamada ? <div style={{ marginTop: z(14), fontSize: z(38), color: p.apagado }}>{modelo.subchamada}</div> : null}
      </div>
    </>
  );

  // DESTAQUE: foto grande com selo redondo do desconto no canto
  const selo = z(230);
  const destaque = fundoArte(
    <>
      {logoTopo}
      <div
        style={{
          position: "relative",
          flexGrow: 1,
          flexShrink: 1,
          minHeight: 300,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderRadius: z(48),
          padding: `${z(70)}px ${z(56)}px`,
        }}
      >
        {fotoOuLoja}
        <div
          style={{
            position: "absolute",
            top: -z(26),
            right: -z(18),
            width: selo,
            height: selo,
            borderRadius: selo / 2,
            background: p.destaque,
            color: p.sobreDestaque,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            transform: "rotate(10deg)",
            border: `${z(8)}px solid ${p.fundo}`,
          }}
        >
          {oferta.desconto_pct ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ fontSize: z(62), fontWeight: 700, lineHeight: 1, letterSpacing: -4 }}>{`-${oferta.desconto_pct}%`}</div>
              <div style={{ fontSize: z(34), fontWeight: 700, marginTop: 4 }}>OFF</div>
            </div>
          ) : (
            <div style={{ fontSize: z(40), fontWeight: 700 }}>OFERTA</div>
          )}
        </div>
      </div>
      <div style={{ marginTop: z(32), display: "flex", fontSize: z(34), color: p.apagado, letterSpacing: 2, flexShrink: 0 }}>{topo}</div>
      <div style={{ marginTop: z(10), display: "flex" }}>{tituloBloco(z(44), 2, p.texto)}</div>
      <div style={{ marginTop: z(16), display: "flex", alignItems: "flex-end", flexWrap: "wrap", flexShrink: 0 }}>
        <div style={{ fontSize: z(124), fontWeight: 700, color: p.destaque, lineHeight: 1.05, letterSpacing: -4, marginRight: z(24) }}>{precoTxt}</div>
        <div style={{ display: "flex", flexDirection: "column", paddingBottom: z(18) }}>
          {antigo ? <div style={{ fontSize: z(40), color: p.apagado, textDecoration: "line-through" }}>{reais(antigo)}</div> : null}
          {oferta.cupom ? <div style={{ fontSize: z(40) }}>{`cupom ${oferta.cupom}`}</div> : null}
        </div>
      </div>
      {chamadaCaixa(p.chamada, p.sobreChamada, p.sobreChamadaApagado, true)}
    </>
  );

  // COMPADRE: o mascote ao lado de um balao com o preco
  const compadre = fundoArte(
    <>
      {logoTopo}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <div style={{ fontSize: z(36), color: p.apagado, letterSpacing: 2 }}>{topo}</div>
        {oferta.desconto_pct ? (
          <div style={{ fontSize: z(48), fontWeight: 700, color: p.sobreDestaque, background: p.destaque, padding: `${z(8)}px ${z(24)}px`, borderRadius: 999 }}>
            {`-${oferta.desconto_pct}%`}
          </div>
        ) : null}
      </div>
      <div
        style={{
          marginTop: z(28),
          flexGrow: 1,
          flexShrink: 1,
          minHeight: 260,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderRadius: z(40),
          padding: z(44),
        }}
      >
        {fotoOuLoja}
      </div>
      <div style={{ marginTop: z(28), display: "flex" }}>{tituloBloco(z(42), 2, p.texto)}</div>
      <div style={{ marginTop: z(12), display: "flex", alignItems: "center", flexShrink: 0 }}>
        {mascote ? <img src={mascote} style={{ height: alturaMascote, flexShrink: 0, objectFit: "contain" }} alt="" /> : null}
        <div style={{ position: "relative", display: "flex", flexGrow: 1, marginLeft: z(28) }}>
          <div
            style={{
              position: "absolute",
              left: -z(18),
              top: "50%",
              width: z(48),
              height: z(48),
              marginTop: -z(24),
              background: p.destaque,
              transform: "rotate(45deg)",
            }}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flexGrow: 1,
              background: p.destaque,
              color: p.sobreDestaque,
              borderRadius: z(36),
              padding: `${z(28)}px ${z(36)}px`,
            }}
          >
            <div style={{ fontSize: z(36), fontWeight: 700 }}>{antigo ? `de ${reais(antigo)} por` : "Só hoje, cumpadi:"}</div>
            <div style={{ fontSize: z(104), fontWeight: 700, lineHeight: 1.05, letterSpacing: -4 }}>{precoTxt}</div>
            {oferta.cupom ? <div style={{ fontSize: z(36) }}>{`cupom ${oferta.cupom}`}</div> : null}
          </div>
        </div>
      </div>
      {chamadaCaixa(p.chamada, p.sobreChamada, p.sobreChamadaApagado)}
    </>
  );

  const artes: Record<LayoutArte, ReactNode> = { cartao, vitrine, etiqueta, destaque, compadre };
  const fundoJpeg = layout === "vitrine" ? "#ffffff" : p.fundo;

  const { r, b } = fontesPlex();
  const png = Buffer.from(
    await new ImageResponse(artes[layout] as ReactElement, {
      width: W,
      height: H,
      fonts: [
        { name: "Plex", data: r, weight: 400 },
        { name: "Plex", data: b, weight: 700 },
      ],
    }).arrayBuffer()
  );
  const jpeg = await sharp(png).flatten({ background: fundoJpeg }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  return { jpeg, variacao: { ...variacao, layout } };
}

/** Arte do story em JPEG, pronta para o Instagram. */
export async function gerarArteStory(oferta: DadosArte, modelo: ModeloArte = lerModeloArte()): Promise<Buffer> {
  return (await gerarArte(oferta, { modelo, formato: "story" })).jpeg;
}
