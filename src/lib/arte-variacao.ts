/**
 * Variacoes da arte das ofertas: modelos (layouts), paletas de cores e o sorteio de cada post.
 * Sem dependencias: a tela, o gerador da arte e os testes usam o mesmo arquivo.
 */

/** Cartao: foto num cartao branco. Vitrine: foto grande e faixa colorida. Etiqueta: preco numa etiqueta inclinada.
 * Destaque: foto grande com selo redondo do desconto. Compadre: o mascote apresenta o preco (precisa de mascote). */
export type LayoutArte = "cartao" | "vitrine" | "etiqueta" | "destaque" | "compadre";
export const LAYOUTS_ARTE: LayoutArte[] = ["cartao", "vitrine", "etiqueta", "destaque", "compadre"];

/** Story 1080x1920 (9:16) ou post do feed 1080x1350 (4:5). */
export type FormatoArte = "story" | "feed";
export const TAMANHOS: Record<FormatoArte, { largura: number; altura: number }> = {
  story: { largura: 1080, altura: 1920 },
  feed: { largura: 1080, altura: 1350 },
};

export interface Paleta {
  id: string;
  nome: string;
  /** Fundo escuro: usa o logo para fundo escuro, se tiver. */
  escuro: boolean;
  /** Poe o logo numa plaquinha clara (fundo da mesma cor do logo). */
  logoNoSelo?: boolean;
  fundo: string;
  texto: string;
  apagado: string;
  /** Preco, selo de desconto, etiqueta. */
  destaque: string;
  sobreDestaque: string;
  /** Faixa do modelo vitrine. */
  faixa: string;
  sobreFaixa: string;
  sobreFaixaApagado: string;
  precoFaixa: string;
  /** Botao da chamada ("entre no nosso grupo"). */
  chamada: string;
  sobreChamada: string;
  sobreChamadaApagado: string;
}

const LARANJA = "#F28C1B";
const VERDE = "#1E6B3A";
const CREME = "#FFF7EC";
const NOITE = "#111B21";

/** Paletas prontas com as cores da marca (laranja, verde, creme e noite). */
export const PALETAS: Paleta[] = [
  {
    id: "creme-laranja",
    nome: "Creme e laranja",
    escuro: false,
    fundo: CREME,
    texto: NOITE,
    apagado: "#6b5b4b",
    destaque: "#E57F0E",
    sobreDestaque: "#ffffff",
    faixa: LARANJA,
    sobreFaixa: NOITE,
    sobreFaixaApagado: "rgba(17,27,33,0.72)",
    precoFaixa: NOITE,
    chamada: VERDE,
    sobreChamada: "#ffffff",
    sobreChamadaApagado: "rgba(255,255,255,0.8)",
  },
  {
    id: "creme-verde",
    nome: "Creme e verde",
    escuro: false,
    fundo: CREME,
    texto: NOITE,
    apagado: "#6b5b4b",
    destaque: VERDE,
    sobreDestaque: "#ffffff",
    faixa: VERDE,
    sobreFaixa: "#ffffff",
    sobreFaixaApagado: "rgba(255,255,255,0.75)",
    precoFaixa: CREME,
    chamada: LARANJA,
    sobreChamada: NOITE,
    sobreChamadaApagado: "rgba(17,27,33,0.72)",
  },
  {
    id: "noite-laranja",
    nome: "Noite e laranja",
    escuro: true,
    fundo: NOITE,
    texto: CREME,
    apagado: "#a9b4ba",
    destaque: LARANJA,
    sobreDestaque: NOITE,
    faixa: LARANJA,
    sobreFaixa: NOITE,
    sobreFaixaApagado: "rgba(17,27,33,0.72)",
    precoFaixa: NOITE,
    chamada: LARANJA,
    sobreChamada: NOITE,
    sobreChamadaApagado: "rgba(17,27,33,0.72)",
  },
  {
    id: "laranja",
    nome: "Laranja",
    escuro: false,
    logoNoSelo: true,
    fundo: LARANJA,
    texto: NOITE,
    apagado: "rgba(17,27,33,0.72)",
    destaque: NOITE,
    sobreDestaque: CREME,
    faixa: NOITE,
    sobreFaixa: CREME,
    sobreFaixaApagado: "rgba(255,247,236,0.72)",
    precoFaixa: LARANJA,
    chamada: VERDE,
    sobreChamada: "#ffffff",
    sobreChamadaApagado: "rgba(255,255,255,0.8)",
  },
  {
    id: "verde",
    nome: "Verde",
    escuro: true,
    fundo: VERDE,
    texto: CREME,
    apagado: "rgba(255,247,236,0.75)",
    destaque: LARANJA,
    sobreDestaque: NOITE,
    faixa: LARANJA,
    sobreFaixa: NOITE,
    sobreFaixaApagado: "rgba(17,27,33,0.72)",
    precoFaixa: NOITE,
    chamada: LARANJA,
    sobreChamada: NOITE,
    sobreChamadaApagado: "rgba(17,27,33,0.72)",
  },
];
export const IDS_PALETAS = PALETAS.map((p) => p.id);
/** A paleta montada com o tema e a cor escolhidos na tela. */
export const PALETA_MINHA = "minha";

/** Paleta do jeito antigo (tema claro/escuro + uma cor de destaque). Mantem a arte de quem nao liga a variacao. */
export function paletaDoModelo(tema: "claro" | "escuro", cor: string): Paleta {
  if (tema === "escuro") {
    return {
      id: PALETA_MINHA,
      nome: "Minha cor",
      escuro: true,
      fundo: "#141210",
      texto: "#f5f1ea",
      apagado: "#a8a097",
      destaque: cor,
      sobreDestaque: "#ffffff",
      faixa: "#141210",
      sobreFaixa: "#ffffff",
      sobreFaixaApagado: "rgba(255,255,255,0.7)",
      precoFaixa: cor,
      chamada: cor,
      sobreChamada: "#ffffff",
      sobreChamadaApagado: "rgba(255,255,255,0.82)",
    };
  }
  return {
    id: PALETA_MINHA,
    nome: "Minha cor",
    escuro: false,
    fundo: "#f7f5f0",
    texto: "#181614",
    apagado: "#57524b",
    destaque: cor,
    sobreDestaque: "#ffffff",
    faixa: cor,
    sobreFaixa: "#ffffff",
    sobreFaixaApagado: "rgba(255,255,255,0.7)",
    precoFaixa: "#ffffff",
    chamada: "#1c1917",
    sobreChamada: "#ffffff",
    sobreChamadaApagado: "#e7e2da",
  };
}

export interface OpcoesVariacao {
  layout: LayoutArte;
  tema: "claro" | "escuro";
  cor: string;
  variar_layout: boolean;
  variar_cores: boolean;
  /** Paletas que entram no sorteio (ids de PALETAS e/ou "minha"). */
  paletas: string[];
  /** Tem mascote? Sem mascote o modelo "compadre" nao entra. */
  tem_mascote: boolean;
}

export interface Variacao {
  layout: LayoutArte;
  paleta: Paleta;
  /** Qual mascote usar (indice), quando tem mais de um. */
  mascote: number;
}

function sortear<T>(lista: T[], aleatorio: () => number, evitar?: T): T {
  const opcoes = lista.length > 1 && evitar !== undefined ? lista.filter((x) => x !== evitar) : lista;
  return opcoes[Math.min(opcoes.length - 1, Math.floor(aleatorio() * opcoes.length))];
}

export function paletaPorId(id: string, tema: "claro" | "escuro", cor: string): Paleta {
  return PALETAS.find((p) => p.id === id) || paletaDoModelo(tema, cor);
}

/**
 * Escolhe o modelo e as cores deste post. Com a variacao ligada, sorteia e evita repetir
 * o modelo e a paleta do post anterior, para o feed nao ficar com cara de copia.
 */
export function sortearVariacao(
  o: OpcoesVariacao,
  anterior?: { layout: LayoutArte; paleta: string },
  aleatorio: () => number = Math.random,
  qtdMascotes = 1
): Variacao {
  const layouts = LAYOUTS_ARTE.filter((l) => l !== "compadre" || o.tem_mascote);
  const fixo = layouts.includes(o.layout) ? o.layout : "cartao";
  const layout = o.variar_layout ? sortear(layouts, aleatorio, anterior?.layout) : fixo;

  const ids = o.paletas.filter((id) => id === PALETA_MINHA || IDS_PALETAS.includes(id));
  const idPaleta = o.variar_cores && ids.length ? sortear(ids, aleatorio, anterior?.paleta) : PALETA_MINHA;
  const mascote = qtdMascotes > 1 ? Math.floor(aleatorio() * qtdMascotes) % qtdMascotes : 0;
  return { layout, paleta: paletaPorId(idPaleta, o.tema, o.cor), mascote };
}
