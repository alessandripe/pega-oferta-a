"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Search } from "lucide-react";
import { AvatarLogo } from "@/components/ui/avatar-logo";
import { ESTILOS_LOJA } from "@/lib/cupom-arte";

interface OfertaNaVitrine {
  id: string;
  titulo: string;
  loja: string;
  nomeLoja: string;
  foto: string;
  preco: string;
  antes: string;
  desconto: number;
  cupom: string;
  menor: boolean;
  acabou: boolean;
  /** Preco em numero, para ordenar (0 = sem preco). */
  valor: number;
  categorias: string[];
}
interface CupomNaVitrine {
  id: string;
  codigo: string;
  loja: string;
  descricao: string;
  status: string;
}

const ORDENS = { recentes: "Mais recentes", desconto: "Maior desconto", "menor-preco": "Menor preço" } as const;
type Ordem = keyof typeof ORDENS;
export interface FiltrosVitrine {
  q: string;
  categoria: string;
  loja: string;
  ordem: string;
  cupom: boolean;
}

const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const pegarEm = (o: OfertaNaVitrine) => (o.loja === "outra" ? "Pegar na loja" : `Pegar ${["mercadolivre", "aliexpress"].includes(o.loja) ? "no" : "na"} ${o.nomeLoja}`);

/** Tocou, copiou. Quem achar vencido avisa. */
function Bilhete({ cupom }: { cupom: CupomNaVitrine }) {
  const [copiou, setCopiou] = useState(false);
  const [avisou, setAvisou] = useState(false);
  const l = ESTILOS_LOJA[cupom.loja] || ESTILOS_LOJA.outra;
  return (
    <li>
      <button
        type="button"
        className="cp"
        style={{ "--cp": l.cartao ?? l.bg, "--cp-letra": l.fg } as CSSProperties}
        onClick={async () => {
          await navigator.clipboard?.writeText(cupom.codigo).catch(() => {});
          setCopiou(true);
          window.setTimeout(() => setCopiou(false), 1500);
        }}
      >
        <span className="cp-loja">{l.logoUrl ? <img src={l.logoUrl} alt={l.nome} /> : l.nome}</span>
        <span className="cp-meio">
          <b>{cupom.codigo}</b>
          <span>{cupom.descricao}</span>
          <em aria-live="polite">{copiou ? "Copiado!" : cupom.status === "acabando" ? "Acabando. Toque para copiar" : "Toque para copiar"}</em>
        </span>
      </button>
      <button
        type="button"
        className="vt-venceu"
        disabled={avisou}
        onClick={() => {
          setAvisou(true);
          fetch(`/api/cupons/${cupom.id}/reportar`, { method: "POST" }).catch(() => {});
        }}
      >
        {avisou ? "Valeu por avisar" : "Não funcionou?"}
      </button>
    </li>
  );
}

function Produto({ o }: { o: OfertaNaVitrine }) {
  const [semFoto, setSemFoto] = useState(!o.foto);
  return (
    <li className={o.acabou ? "is-acabou" : ""}>
      <a href={`/ir/${o.id}`} target="_blank" rel="noreferrer">
        <span className="vt-foto">
          {semFoto ? <AvatarLogo size={84} /> : <img src={o.foto} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setSemFoto(true)} />}
          {o.acabou ? <b>Acabou</b> : o.menor && <b className="is-menor">Menor preço</b>}
        </span>
        <strong>{o.titulo}</strong>
        {o.cupom && (
          <span className="vt-cupom">
            Cupom <b>{o.cupom}</b>
          </span>
        )}
        <span className="vt-preco">
          <span className="etiqueta">
            <strong>{o.preco || "Ver na loja"}</strong>
            {o.desconto > 0 && <em>-{o.desconto}%</em>}
          </span>
          {o.antes && <s>{o.antes}</s>}
        </span>
        <span className="vt-pegar">{pegarEm(o)}</span>
      </a>
    </li>
  );
}

/** A fachada da loja: toldo, letreiro, cupons no balcao e os produtos com etiqueta. */
export function Vitrine({
  nome,
  frase,
  arroba,
  logo,
  dono,
  cupons,
  ofertas,
  categorias = [],
  inicial,
}: {
  nome: string;
  frase: string;
  arroba: string;
  logo: string;
  dono: boolean;
  cupons: CupomNaVitrine[];
  ofertas: OfertaNaVitrine[];
  categorias?: Array<{ id: string; nome: string }>;
  inicial?: Partial<FiltrosVitrine>;
}) {
  const [busca, setBusca] = useState(inicial?.q || "");
  const [loja, setLoja] = useState(inicial?.loja || "");
  const [categoria, setCategoria] = useState(inicial?.categoria || "");
  const [soCupom, setSoCupom] = useState(Boolean(inicial?.cupom));
  const [ordem, setOrdem] = useState<Ordem>(inicial?.ordem && Object.hasOwn(ORDENS, inicial.ordem) ? (inicial.ordem as Ordem) : "recentes");
  const [quantas, setQuantas] = useState(24);
  const lojas = useMemo(() => [...new Map(ofertas.map((o) => [o.loja, o.nomeLoja]))], [ofertas]);
  // So mostra a categoria que tem oferta por tras.
  const categoriasComOferta = useMemo(() => categorias.filter((c) => ofertas.some((o) => o.categorias.includes(c.id))), [categorias, ofertas]);
  const temCupom = useMemo(() => ofertas.some((o) => o.cupom), [ofertas]);
  const achadas = useMemo(() => {
    const termos = simples(busca).split(/\s+/).filter(Boolean);
    const lista = ofertas.filter((o) => {
      const nomeDela = simples(o.titulo);
      return (!loja || o.loja === loja) && (!categoria || o.categorias.includes(categoria)) && (!soCupom || Boolean(o.cupom)) && termos.every((t) => nomeDela.includes(t));
    });
    if (ordem === "desconto") lista.sort((a, b) => b.desconto - a.desconto);
    // Oferta sem preco vai para o fim.
    else if (ordem === "menor-preco") lista.sort((a, b) => (a.valor > 0 ? a.valor : Infinity) - (b.valor > 0 ? b.valor : Infinity));
    return lista;
  }, [ofertas, busca, loja, categoria, soCupom, ordem]);
  const filtrando = Boolean(busca || loja || categoria || soCupom);

  // Guarda os filtros no endereco, para dar para compartilhar a busca.
  useEffect(() => {
    const p = new URLSearchParams();
    if (busca) p.set("q", busca);
    if (categoria) p.set("categoria", categoria);
    if (loja) p.set("loja", loja);
    if (soCupom) p.set("cupom", "1");
    if (ordem !== "recentes") p.set("ordem", ordem);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [busca, categoria, loja, soCupom, ordem]);

  function limpar() {
    setBusca("");
    setLoja("");
    setCategoria("");
    setSoCupom(false);
  }

  return (
    <div className="vt">
      <div className="vt-toldo" aria-hidden />
      {dono && (
        <Link href="/" className="fn-bot vt-painel">
          Voltar ao painel
        </Link>
      )}
      <header>
        {logo ? <img src={logo} alt="" className="vt-logo" /> : <AvatarLogo size={104} />}
        <h1>{nome}</h1>
        {frase && <p>{frase}</p>}
        {arroba && <b>{arroba}</b>}
      </header>

      <main>
        {cupons.length > 0 && (
          <section aria-label="Cupons">
            <ul className="vt-cupons">
              {cupons.map((c) => (
                <Bilhete key={c.id} cupom={c} />
              ))}
            </ul>
          </section>
        )}

        {ofertas.length > 0 && (
          <div className="vt-achar">
            <label className="fn-busca">
              <Search className="h-5 w-5" aria-hidden />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar oferta" aria-label="Procurar oferta" type="search" />
            </label>
            {lojas.length > 1 && (
              <div role="group" aria-label="Loja">
                {[["", "Todas"], ...lojas].map(([id, n]) => (
                  <button key={id} type="button" aria-pressed={loja === id} onClick={() => setLoja(id)}>
                    {n}
                  </button>
                ))}
              </div>
            )}
            {categoriasComOferta.length > 0 && (
              <div role="group" aria-label="Categoria">
                {[{ id: "", nome: "Todas as categorias" }, ...categoriasComOferta].map((c) => (
                  <button key={c.id} type="button" aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>
                    {c.nome}
                  </button>
                ))}
              </div>
            )}
            <div>
              {temCupom && (
                <button type="button" aria-pressed={soCupom} onClick={() => setSoCupom(!soCupom)}>
                  Com cupom
                </button>
              )}
              <label className="vt-ordem">
                <span className="sr-only">Ordenar por</span>
                <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
                  {(Object.keys(ORDENS) as Ordem[]).map((o) => (
                    <option key={o} value={o}>
                      {ORDENS[o]}
                    </option>
                  ))}
                </select>
              </label>
              {filtrando && (
                <button type="button" onClick={limpar}>
                  Limpar filtros
                </button>
              )}
            </div>
            {filtrando && <small className="vt-contagem">{achadas.length === 1 ? "1 oferta encontrada" : `${achadas.length} ofertas encontradas`}</small>}
          </div>
        )}

        {achadas.length > 0 ? (
          <ul className="vt-produtos">
            {achadas.slice(0, quantas).map((o) => (
              <Produto key={o.id} o={o} />
            ))}
          </ul>
        ) : (
          <div className="vazio chapa">
            <strong>{ofertas.length ? (filtrando ? "Nenhuma oferta com esses filtros" : "Nada com esse nome") : "A primeira oferta já vem"}</strong>
          </div>
        )}
        {achadas.length > quantas && (
          <button type="button" className="fn-bot vt-mais" onClick={() => setQuantas(quantas + 24)}>
            Ver mais ofertas
          </button>
        )}
      </main>
    </div>
  );
}
