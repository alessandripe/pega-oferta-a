import Link from "next/link";
import { getConfigOperacao, getDb, type Oferta } from "@/lib/db";
import { getDbV3, isMenorPrecoHistorico, type Cupom } from "@/lib/db-v3";
import { formatarMoeda, NOMES_LOJAS, type LojaDetectada } from "@/lib/afiliado";
import { classificarNichos, NICHOS, NICHOS_POR_ID } from "@/lib/nichos";
import { VitrineCupons } from "@/components/vitrine-cupons";
import { ArrowUpRight, Flame, Search, Tag, TrendingDown, X } from "lucide-react";

export const dynamic = "force-dynamic";

const POR_PAGINA = 60;
/** Quantas ofertas publicadas recentes entram na busca e nos filtros. */
const JANELA_BUSCA = 600;

const ORDENS = {
  recentes: "Mais recentes",
  desconto: "Maior desconto",
  "menor-preco": "Menor preço",
} as const;
type Ordem = keyof typeof ORDENS;

type Filtros = { q: string; categoria: string; loja: string; ordem: Ordem; cupom: boolean };
type Params = Record<string, string | string[] | undefined>;

function primeiro(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v || "").trim();
}

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function lerFiltros(params: Params): Filtros {
  const categoria = primeiro(params.categoria);
  const loja = primeiro(params.loja);
  const ordem = primeiro(params.ordem);
  return {
    q: primeiro(params.q).slice(0, 80),
    categoria: NICHOS_POR_ID.has(categoria) ? categoria : "",
    loja: Object.hasOwn(NOMES_LOJAS, loja) ? loja : "",
    ordem: Object.hasOwn(ORDENS, ordem) ? (ordem as Ordem) : "recentes",
    cupom: primeiro(params.cupom) === "1",
  };
}

function linkFiltro(atual: Filtros, muda: Partial<Filtros>): string {
  const f = { ...atual, ...muda };
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.categoria) p.set("categoria", f.categoria);
  if (f.loja) p.set("loja", f.loja);
  if (f.cupom) p.set("cupom", "1");
  if (f.ordem !== "recentes") p.set("ordem", f.ordem);
  const qs = p.toString();
  return qs ? `/vitrine?${qs}` : "/vitrine";
}

export default async function VitrinePage({ searchParams }: { searchParams: Promise<Params> }) {
  const db = getDb();
  const dbV3 = getDbV3();
  const config = getConfigOperacao();

  const filtros = lerFiltros(await searchParams);
  const { q, categoria, loja, ordem, cupom } = filtros;
  const filtrando = Boolean(q || categoria || loja || cupom);

  // Ofertas publicadas mais recentes, com as categorias descobertas pelo titulo.
  const recentes = (
    db
      .prepare(
        "SELECT * FROM ofertas WHERE status = 'enviada' AND exemplo = 0 ORDER BY criado_em DESC LIMIT ?"
      )
      .all(JANELA_BUSCA) as unknown as Oferta[]
  ).map((oferta) => ({ oferta, categorias: classificarNichos(oferta.titulo) }));

  const termos = normalizar(q).split(/\s+/).filter(Boolean);
  const encontradas = recentes
    .filter(({ oferta, categorias }) => {
      if (loja && oferta.loja !== loja) return false;
      if (categoria && !categorias.includes(categoria)) return false;
      if (cupom && !oferta.cupom) return false;
      if (termos.length) {
        const titulo = normalizar(oferta.titulo);
        if (!termos.every((t) => titulo.includes(t))) return false;
      }
      return true;
    })
    .map(({ oferta }) => oferta);

  if (ordem === "desconto") {
    encontradas.sort((a, b) => (b.desconto_pct ?? 0) - (a.desconto_pct ?? 0));
  } else if (ordem === "menor-preco") {
    // Oferta sem preco ("Ver preco") vai para o fim.
    encontradas.sort((a, b) => (a.preco > 0 ? a.preco : Infinity) - (b.preco > 0 ? b.preco : Infinity));
  }
  const ofertas = encontradas.slice(0, POR_PAGINA);

  // So mostra os filtros que tem oferta por tras.
  const categoriasComOferta = NICHOS.filter((n) => recentes.some((r) => r.categorias.includes(n.id)));
  const lojasComOferta = (Object.keys(NOMES_LOJAS) as LojaDetectada[]).filter((l) =>
    recentes.some((r) => r.oferta.loja === l)
  );
  const temCupom = recentes.some((r) => r.oferta.cupom);

  const cuponsAtivos = dbV3
    .prepare("SELECT * FROM cupons WHERE status IN ('ativo', 'acabando') ORDER BY criado_em DESC LIMIT 8")
    .all() as unknown as Cupom[];

  return (
    <div className="min-h-screen bg-fundo text-tinta">
      <header className="border-b border-linha bg-superficie">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {config.logo_data_url ? (
              <img
                src={config.logo_data_url}
                alt={config.nome_vitrine}
                className="h-10 w-10 rounded-[11px] border border-linha object-cover"
              />
            ) : (
              <span className="glow-fogo flex h-10 w-10 items-center justify-center rounded-[11px] bg-acao text-acao-texto">
                <Flame className="h-5 w-5" />
              </span>
            )}
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-tinta">
                {config.nome_vitrine}
              </span>
              <span className="block font-mono text-xs text-tinta-3">
                {config.arroba_marca || "@pegaoferta"}
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="rounded-[10px] border border-linha-forte bg-superficie px-3.5 py-2 text-xs font-semibold text-tinta-2 transition hover:border-fogo hover:text-tinta"
          >
            Painel admin
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <p className="sobrelinha mb-2">OFERTAS VERIFICADAS · {config.arroba_marca || "@pegaoferta"}</p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {config.nome_vitrine}
            <span className="text-fogo">.</span>
          </h1>
          <p className="mt-1.5 text-[15px] text-tinta-2">{config.subtitulo_vitrine}</p>
        </div>

        <VitrineCupons cuponsIniciais={cuponsAtivos.map((c) => ({ ...c }))} />

        {recentes.length > 0 && (
          <div className="mb-6 space-y-3">
            <form action="/vitrine" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
              {categoria && <input type="hidden" name="categoria" value={categoria} />}
              {loja && <input type="hidden" name="loja" value={loja} />}
              {cupom && <input type="hidden" name="cupom" value="1" />}
              <label className="relative flex-1">
                <span className="sr-only">Buscar oferta</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-3" />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  maxLength={80}
                  placeholder="Buscar produto, marca, modelo..."
                  className="h-11 w-full rounded-[10px] border border-linha-forte bg-superficie pl-9 pr-3 text-sm text-tinta outline-none transition focus:border-fogo"
                />
              </label>
              <div className="flex gap-2">
                <label className="flex-1 sm:flex-none">
                  <span className="sr-only">Ordenar por</span>
                  <select
                    name="ordem"
                    defaultValue={ordem}
                    className="h-11 w-full rounded-[10px] border border-linha-forte bg-superficie px-3 text-sm text-tinta outline-none transition focus:border-fogo"
                  >
                    {(Object.keys(ORDENS) as Ordem[]).map((o) => (
                      <option key={o} value={o}>
                        {ORDENS[o]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="h-11 rounded-[10px] bg-acao px-4 text-sm font-semibold text-acao-texto transition hover:bg-acao-forte"
                >
                  Buscar
                </button>
              </div>
            </form>

            {(lojasComOferta.length > 1 || temCupom) && (
              <nav aria-label="Lojas" className="flex flex-wrap gap-1.5">
                {lojasComOferta.length > 1 && (
                  <>
                    <Chip href={linkFiltro(filtros, { loja: "" })} ativo={!loja}>
                      Todas as lojas
                    </Chip>
                    {lojasComOferta.map((l) => (
                      <Chip key={l} href={linkFiltro(filtros, { loja: loja === l ? "" : l })} ativo={loja === l}>
                        {NOMES_LOJAS[l]}
                      </Chip>
                    ))}
                  </>
                )}
                {temCupom && (
                  <Chip href={linkFiltro(filtros, { cupom: !cupom })} ativo={cupom}>
                    Com cupom
                  </Chip>
                )}
              </nav>
            )}

            {categoriasComOferta.length > 0 && (
              <nav aria-label="Categorias" className="flex flex-wrap gap-1.5">
                <Chip href={linkFiltro(filtros, { categoria: "" })} ativo={!categoria}>
                  Todas as categorias
                </Chip>
                {categoriasComOferta.map((n) => (
                  <Chip
                    key={n.id}
                    href={linkFiltro(filtros, { categoria: categoria === n.id ? "" : n.id })}
                    ativo={categoria === n.id}
                  >
                    {n.nome}
                  </Chip>
                ))}
              </nav>
            )}

            {filtrando && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinta-2">
                <span>
                  {encontradas.length > POR_PAGINA
                    ? `Mostrando ${POR_PAGINA} de ${encontradas.length} ofertas`
                    : `${encontradas.length} ${encontradas.length === 1 ? "oferta encontrada" : "ofertas encontradas"}`}
                </span>
                <Link
                  href={linkFiltro(filtros, { q: "", categoria: "", loja: "", cupom: false })}
                  className="inline-flex items-center gap-1 font-semibold text-fogo hover:underline"
                >
                  <X className="h-3.5 w-3.5" />
                  Limpar filtros
                </Link>
              </p>
            )}
          </div>
        )}

        {ofertas.length === 0 ? (
          <div className="caixa p-12 text-center">
            <Tag className="mx-auto h-8 w-8 text-fogo" />
            <p className="mt-3 text-[15px] font-semibold">
              {filtrando ? "Nenhuma oferta com esses filtros." : "Nenhuma oferta publicada ainda."}
            </p>
            {filtrando && (
              <Link href="/vitrine" className="mt-2 inline-block text-sm font-semibold text-fogo hover:underline">
                Ver todas as ofertas
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ofertas.map((o) => {
              const menorPreco = isMenorPrecoHistorico(o.hash_dedup, o.preco);
              return (
                <article
                  key={o.id}
                  className="caixa caixa-viva flex flex-col overflow-hidden"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-linha bg-rebaixo">
                    {o.imagem_url ? (
                      <img src={o.imagem_url} alt={o.titulo} className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-tinta-3">
                        <Flame className="h-8 w-8 opacity-40" />
                      </div>
                    )}
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-black/75 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                        {NOMES_LOJAS[(o.loja as LojaDetectada) || "outra"] || o.loja}
                      </span>
                      {o.desconto_pct && (
                        <span className="rounded-full bg-fogo px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                          -{o.desconto_pct}%
                        </span>
                      )}
                    </div>
                    {menorPreco && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-ok px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        <TrendingDown className="h-3 w-3" />
                        Menor preco
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h2 className="line-clamp-2 min-h-[44px] text-[15px] font-semibold leading-snug text-tinta">
                        {o.titulo}
                      </h2>

                      {o.cupom && (
                        <div className="mt-3 inline-flex items-center gap-1.5 rounded-[8px] border border-dashed border-linha-forte bg-rebaixo px-2.5 py-1 font-mono text-xs text-tinta">
                          <span className="text-tinta-3">Cupom:</span>
                          <span className="font-semibold">{o.cupom}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-end justify-between gap-2 border-t border-linha pt-4">
                      <div>
                        {o.preco_antigo && (
                          <span className="block font-mono text-xs text-tinta-3 line-through">
                            {formatarMoeda(o.preco_antigo)}
                          </span>
                        )}
                        <span className="font-display text-2xl font-bold text-tinta">
                          {o.preco > 0 ? formatarMoeda(o.preco) : "Ver preco"}
                        </span>
                      </div>

                      <a
                        href={`/ir/${o.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="glow-fogo inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-acao px-4 text-sm font-semibold text-acao-texto transition hover:bg-acao-forte"
                      >
                        <span>Pegar</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function Chip({ href, ativo, children }: { href: string; ativo: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={ativo ? "true" : undefined}
      className={
        ativo
          ? "rounded-full border border-fogo bg-fogo px-3 py-1 text-xs font-semibold text-white"
          : "rounded-full border border-linha-forte bg-superficie px-3 py-1 text-xs font-semibold text-tinta-2 transition hover:border-fogo hover:text-tinta"
      }
    >
      {children}
    </Link>
  );
}
