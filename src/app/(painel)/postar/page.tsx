"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { AlertTriangle, Bookmark, Check, Copy, Link2, RefreshCw, Save, Send } from "lucide-react";

interface Previa {
  titulo: string;
  loja: string;
  preco: number;
  preco_antigo: number | null;
  desconto_pct: number | null;
  cupom: string;
  url_afiliado: string;
  imagem_url: string;
  convertido: boolean;
  preview_mensagem: string;
}

interface Campos {
  titulo: string;
  preco: string;
  preco_antigo: string;
  cupom: string;
  /** Link da foto (opcional): colado pela pessoa ou lido pelo atalho na pagina da loja. */
  foto: string;
}

const CAMPOS_VAZIOS: Campos = { titulo: "", preco: "", preco_antigo: "", cupom: "", foto: "" };

type Aviso = {
  tipo: "ok" | "alerta" | "erro";
  texto: string;
  /** Mostra "Postar mesmo assim" (repetida ou trava de horario/intervalo). */
  forcar?: "duplicada" | "travas";
};

const LOJAS: Record<string, string> = {
  amazon: "Amazon",
  mercadolivre: "Mercado Livre",
  shopee: "Shopee",
  aliexpress: "AliExpress",
  magalu: "Magalu",
  awin: "Awin",
  outra: "Loja",
};

function precoParaCampo(v: number | null | undefined) {
  return v && v > 0 ? v.toFixed(2).replace(".", ",") : "";
}

function temLink(texto: string) {
  return /https?:\/\/\S+|\b[a-z0-9-]+\.(?:com|com\.br|la|ee|to|co)\/\S+/i.test(texto);
}

/** Deixa *negrito* e ~riscado~ do WhatsApp parecidos com o que aparece no grupo. */
function MensagemWhats({ texto }: { texto: string }) {
  const partes = texto.split(/(\*[^*\n]+\*|~[^~\n]+~|`[^`\n]+`)/g);
  return (
    <>
      {partes.map((p, i) => {
        if (/^\*[^*]+\*$/.test(p)) return <strong key={i}>{p.slice(1, -1)}</strong>;
        if (/^~[^~]+~$/.test(p)) return <s key={i}>{p.slice(1, -1)}</s>;
        if (/^`[^`]+`$/.test(p)) return <code key={i} className="font-mono">{p.slice(1, -1)}</code>;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

export default function PostarLinkPage() {
  const [texto, setTexto] = useState("");
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [campos, setCampos] = useState<Campos>(CAMPOS_VAZIOS);
  const [editou, setEditou] = useState(false);
  const [bloqueio, setBloqueio] = useState<string | null>(null);
  const [duplicada, setDuplicada] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [enviando, setEnviando] = useState<null | "postar" | "x" | "salvar">(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [ofertaId, setOfertaId] = useState<string | null>(null);
  const [copiadoFavorito, setCopiadoFavorito] = useState(false);
  const pedidoAtual = useRef(0);
  const favoritoRef = useRef<HTMLAnchorElement>(null);
  /** Dados que o atalho leu na pagina da loja: vao junto na primeira leitura do link. */
  const preenchidoAtalho = useRef(false);

  const ajustes = useCallback(
    () =>
      editou
        ? {
            titulo: campos.titulo,
            preco: campos.preco,
            preco_antigo: campos.preco_antigo,
            cupom: campos.cupom,
            imagem_url: campos.foto,
          }
        : undefined,
    [editou, campos]
  );

  const carregarPrevia = useCallback(
    async (txt: string, comAjustes?: ReturnType<typeof ajustes>, preencherVazios = false) => {
      if (!txt.trim()) return;
      const meu = ++pedidoAtual.current;
      setLendo(true);
      try {
        const res = await fetch("/api/postar-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texto: txt, ajustes: comAjustes, acao: "previa" }),
        });
        const d = (await res.json().catch(() => ({}))) as {
          parseada?: Previa;
          duplicada?: boolean;
          bloqueio?: string | null;
          erro?: string;
        };
        if (meu !== pedidoAtual.current) return;
        if (!res.ok || !d.parseada) {
          setPrevia(null);
          setAviso({ tipo: "erro", texto: d.erro || "Não consegui ler esse link. Confira e tente de novo." });
          return;
        }
        setPrevia(d.parseada);
        setBloqueio(d.bloqueio || null);
        setDuplicada(Boolean(d.duplicada));
        const doServidor: Campos = {
          titulo: d.parseada.titulo === "Oferta sem titulo" ? "" : d.parseada.titulo,
          preco: precoParaCampo(d.parseada.preco),
          preco_antigo: precoParaCampo(d.parseada.preco_antigo),
          cupom: d.parseada.cupom || "",
          foto: "",
        };
        if (!comAjustes) {
          setCampos(doServidor);
        } else if (preencherVazios) {
          // Veio do atalho: completa o que o atalho nao trouxe com o que o servidor achou
          setCampos((c) => ({
            titulo: c.titulo || doServidor.titulo,
            preco: c.preco || doServidor.preco,
            preco_antigo: c.preco_antigo || doServidor.preco_antigo,
            cupom: c.cupom || doServidor.cupom,
            foto: c.foto,
          }));
        }
      } catch {
        if (meu === pedidoAtual.current) setAviso({ tipo: "erro", texto: "Sem conexão com o painel." });
      } finally {
        if (meu === pedidoAtual.current) setLendo(false);
      }
    },
    []
  );

  // Link novo: le a pagina sozinho (sem precisar clicar)
  const ajustesAtuais = useRef(ajustes);
  ajustesAtuais.current = ajustes;
  useEffect(() => {
    if (!temLink(texto)) return;
    const t = window.setTimeout(() => {
      if (preenchidoAtalho.current) {
        preenchidoAtalho.current = false;
        carregarPrevia(texto, ajustesAtuais.current(), true);
      } else {
        carregarPrevia(texto);
      }
    }, 500);
    return () => window.clearTimeout(t);
  }, [texto, carregarPrevia]);

  // Mexeu no titulo/preco/cupom: refaz a mensagem (a pagina ja esta guardada no servidor, e rapido)
  useEffect(() => {
    if (!editou || !texto.trim() || preenchidoAtalho.current) return;
    const t = window.setTimeout(() => carregarPrevia(texto, ajustes()), 400);
    return () => window.clearTimeout(t);
  }, [campos, editou, texto, carregarPrevia, ajustes]);

  // Favorito "Postar no Cumpadi": abre esta tela com o link da pagina que esta aberta
  const codigoFavorito = useCallback(() => {
    const painel = typeof window === "undefined" ? "" : window.location.origin;
    // Le nome, foto e preco na propria pagina (no navegador da pessoa, onde a loja abre normal)
    return (
      "javascript:(function(){var q=function(s){var e=document.querySelector(s);return e?String(e.content||e.textContent||'').trim().slice(0,600):''};" +
      "var p=new URLSearchParams();p.set('colar',location.href);" +
      "p.set('titulo',q('h1')||q('meta[property=\\'og:title\\']'));" +
      "p.set('foto',q('meta[property=\\'og:image\\']'));" +
      "p.set('preco',q('meta[itemprop=\\'price\\']'));" +
      `window.open('${painel}/postar?'+p.toString(),'_blank');})();`
    );
  }, []);

  useEffect(() => {
    // O React nao deixa por "javascript:" no href direto; o favorito precisa disso para funcionar
    favoritoRef.current?.setAttribute("href", codigoFavorito());
    const params = new URLSearchParams(window.location.search);
    const colar = params.get("colar");
    if (colar) {
      const titulo = (params.get("titulo") || "").replace(/\s+/g, " ").trim().slice(0, 200);
      const foto = (params.get("foto") || "").trim();
      const precoLido = Number((params.get("preco") || "").replace(",", "."));
      if (titulo || /^https:\/\//i.test(foto) || precoLido > 0) {
        setCampos({
          ...CAMPOS_VAZIOS,
          titulo,
          foto: /^https:\/\//i.test(foto) ? foto : "",
          preco: precoLido > 0 ? precoParaCampo(precoLido) : "",
        });
        setEditou(true);
        preenchidoAtalho.current = true;
      }
      setTexto(colar.slice(0, 4000));
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [codigoFavorito]);

  function trocarTexto(v: string) {
    setTexto(v);
    setEditou(false);
    setOfertaId(null);
    setAviso(null);
    if (!v.trim()) {
      setPrevia(null);
      setBloqueio(null);
      setDuplicada(false);
    }
  }

  function mudarCampo(nome: keyof Campos, valor: string) {
    setCampos((c) => ({ ...c, [nome]: valor }));
    setEditou(true);
    setOfertaId(null);
  }

  function limpar() {
    pedidoAtual.current++;
    setTexto("");
    setPrevia(null);
    setCampos(CAMPOS_VAZIOS);
    setEditou(false);
    setBloqueio(null);
    setDuplicada(false);
    setAviso(null);
    setOfertaId(null);
    setLendo(false);
  }

  /** Grava (ou posta) pelo servidor. Devolve o id da oferta, ou null se nao deu. */
  async function gravar(acao: "salvar" | "postar", forcarDuplicada = false): Promise<string | null> {
    const res = await fetch("/api/postar-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto, ajustes: ajustes(), acao, forcar_duplicada: forcarDuplicada }),
    });
    const d = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      oferta_id?: string;
      erro?: string;
      duplicada?: boolean;
      disparo?: { ok: boolean; status: string; detalhe: string };
    };
    if (res.status === 409 && d.duplicada) {
      setAviso({ tipo: "alerta", texto: "Você já postou essa oferta há pouco tempo.", forcar: "duplicada" });
      return null;
    }
    if (!d.oferta_id) {
      setAviso({ tipo: "erro", texto: d.erro || "Não deu para salvar a oferta." });
      return null;
    }
    setOfertaId(d.oferta_id);
    setDuplicada(true);
    if (acao === "postar" && d.disparo) mostrarResultadoDisparo(d.disparo);
    return d.oferta_id;
  }

  function mostrarResultadoDisparo(r: { ok: boolean; status: string; detalhe: string }) {
    if (r.ok) {
      setAviso({ tipo: "ok", texto: `Postado! ${r.detalhe}` });
    } else if (r.status === "bloqueado") {
      setAviso({ tipo: "alerta", texto: `Segurei o envio: ${r.detalhe}`, forcar: "travas" });
    } else {
      setAviso({ tipo: "erro", texto: r.detalhe || "Não deu para postar." });
    }
  }

  async function postar(forcarDuplicada = false) {
    setEnviando("postar");
    setAviso(null);
    try {
      if (ofertaId && !forcarDuplicada) {
        // Ja foi salva (ex.: clicou no X antes): so dispara
        const res = await fetch(`/api/ofertas/${ofertaId}/disparar`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        mostrarResultadoDisparo((await res.json().catch(() => ({ ok: false, status: "erro", detalhe: "" }))) as never);
      } else {
        await gravar("postar", forcarDuplicada);
      }
    } finally {
      setEnviando(null);
    }
  }

  async function postarMesmoAssim() {
    if (aviso?.forcar === "duplicada") return postar(true);
    if (!ofertaId) return;
    setEnviando("postar");
    try {
      const res = await fetch(`/api/ofertas/${ofertaId}/disparar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ignorar_travas: true }),
      });
      mostrarResultadoDisparo((await res.json().catch(() => ({ ok: false, status: "erro", detalhe: "" }))) as never);
    } finally {
      setEnviando(null);
    }
  }

  async function postarNoX() {
    setAviso(null);
    // Abre a aba ja no clique (senao o navegador bloqueia como pop-up) e so depois manda pro X
    const aba = window.open("about:blank", "_blank");
    setEnviando("x");
    try {
      const id = ofertaId || (await gravar("salvar"));
      if (!id) {
        aba?.close();
        return;
      }
      const res = await fetch(`/api/ofertas/${id}/x`, { method: "POST" });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; erro?: string };
      if (!d.ok || !d.url) {
        aba?.close();
        setAviso({ tipo: "erro", texto: d.erro || "Não deu para montar o post do X." });
        return;
      }
      if (aba) aba.location.href = d.url;
      else window.location.href = d.url;
      setAviso({ tipo: "ok", texto: "Abri o X com o post pronto. É só conferir e clicar em Postar lá." });
    } catch {
      aba?.close();
      setAviso({ tipo: "erro", texto: "Não deu para montar o post do X." });
    } finally {
      setEnviando(null);
    }
  }

  async function soSalvar() {
    setEnviando("salvar");
    setAviso(null);
    try {
      const id = await gravar("salvar");
      if (id) setAviso({ tipo: "ok", texto: "Salvei em Ofertas (aprovada). Você posta de lá quando quiser." });
    } finally {
      setEnviando(null);
    }
  }

  async function copiarFavorito() {
    await navigator.clipboard.writeText(codigoFavorito()).catch(() => {});
    setCopiadoFavorito(true);
    window.setTimeout(() => setCopiadoFavorito(false), 2500);
  }

  const podePostar = Boolean(previa) && !bloqueio && !lendo && !enviando;
  const ehMl = previa?.loja === "mercadolivre";

  return (
    <div>
      <PageHeader
        sobrelinha="POSTAR · 1 LINK"
        titulo="Postar link."
        subtitulo="Cole o link do produto (Mercado Livre, Amazon, Shopee, Magalu ou AliExpress). Eu puxo foto, nome e preço, coloco sua tag e monto a mensagem no seu padrão. Confira e clique em Postar."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Coluna 1: link e ajustes */}
        <section className="caixa space-y-5 p-5">
          <div>
            <label htmlFor="link-produto" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-tinta-3">
              Link do produto
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-tinta-3" />
                <textarea
                  id="link-produto"
                  rows={2}
                  autoFocus
                  value={texto}
                  onChange={(e) => trocarTexto(e.target.value)}
                  placeholder="Cole aqui o link (ex.: https://www.mercadolivre.com.br/...)"
                  className="campo resize-none !pl-9"
                />
              </div>
              {texto && (
                <button
                  type="button"
                  onClick={limpar}
                  className="h-10 shrink-0 rounded-[10px] border border-linha-forte px-3 text-xs font-semibold text-tinta-2 hover:text-tinta"
                >
                  Limpar
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-tinta-3">
              Pode colar também a mensagem inteira de um grupo: eu acho o link e o preço nela.
            </p>
          </div>

          {(previa || lendo) && (
            <div className="space-y-3 border-t border-linha pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-tinta-3">Confira e ajuste se quiser</p>
              <div>
                <label htmlFor="pl-titulo" className="mb-1 block text-xs font-semibold text-tinta-2">
                  Nome do produto
                </label>
                <input
                  id="pl-titulo"
                  value={campos.titulo}
                  onChange={(e) => mudarCampo("titulo", e.target.value)}
                  placeholder={lendo ? "Lendo a página..." : "Nome do produto"}
                  className="campo"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pl-preco" className="mb-1 block text-xs font-semibold text-tinta-2">
                    Preço agora (R$)
                  </label>
                  <input
                    id="pl-preco"
                    inputMode="decimal"
                    value={campos.preco}
                    onChange={(e) => mudarCampo("preco", e.target.value)}
                    placeholder="ex.: 199,90"
                    className="campo font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="pl-antigo" className="mb-1 block text-xs font-semibold text-tinta-2">
                    Preço antes (R$, opcional)
                  </label>
                  <input
                    id="pl-antigo"
                    inputMode="decimal"
                    value={campos.preco_antigo}
                    onChange={(e) => mudarCampo("preco_antigo", e.target.value)}
                    placeholder="ex.: 299,90"
                    className="campo font-mono"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="pl-cupom" className="mb-1 block text-xs font-semibold text-tinta-2">
                  Cupom (opcional)
                </label>
                <input
                  id="pl-cupom"
                  value={campos.cupom}
                  onChange={(e) => mudarCampo("cupom", e.target.value)}
                  placeholder="ex.: MELI20"
                  className="campo font-mono uppercase"
                />
              </div>
              <div>
                <label htmlFor="pl-foto" className="mb-1 block text-xs font-semibold text-tinta-2">
                  Foto (opcional)
                </label>
                <input
                  id="pl-foto"
                  inputMode="url"
                  value={campos.foto}
                  onChange={(e) => mudarCampo("foto", e.target.value)}
                  placeholder={
                    previa?.imagem_url && !campos.foto
                      ? "Já peguei a foto da página. Cole outro link só se quiser trocar."
                      : "Botão direito na foto > Copiar endereço da imagem, e cole aqui"
                  }
                  className="campo text-xs"
                />
              </div>
              {previa && !lendo && previa.preco <= 0 && (
                <p className="text-xs text-alerta">
                  Não achei o preço na página. Digite o preço acima para ele aparecer no post.
                </p>
              )}
              {previa && !lendo && ehMl && (!previa.imagem_url || previa.preco <= 0) && (
                <p className="text-xs leading-relaxed text-tinta-2">
                  O Mercado Livre não deixa o servidor abrir a página do produto. Para foto e preço virem sozinhos só
                  com o link, conecte a <strong>API oficial do Mercado Livre</strong> em{" "}
                  <a href="/marcas?loja=mercadolivre" className="font-semibold text-fogo underline">
                    Contas de Afiliado
                  </a>
                  . No computador, o atalho <strong>Postar no Cumpadi</strong> (aqui embaixo) também resolve.
                </p>
              )}
              {previa && !lendo && previa.loja === "shopee" && (!previa.imagem_url || previa.preco <= 0) && (
                <p className="text-xs leading-relaxed text-tinta-2">
                  A Shopee não mostra o produto para o servidor. Para nome, foto e preço virem sozinhos, salve o AppID e a
                  Secret da <strong>API oficial da Shopee</strong> em{" "}
                  <a href="/marcas?loja=shopee" className="font-semibold text-fogo underline">
                    Contas de Afiliado
                  </a>{" "}
                  (você pede em affiliate.shopee.com.br, menu Open API).
                </p>
              )}
            </div>
          )}

          <div className="rounded-[12px] border border-dashed border-linha-forte bg-rebaixo/50 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-tinta">
              <Bookmark className="h-4 w-4 text-fogo" />
              Atalho: postar direto da página da loja
            </p>
            <p className="mt-1 text-xs leading-relaxed text-tinta-2">
              Arraste o botão abaixo para a barra de favoritos do Chrome. Depois, na página de qualquer produto, é só
              clicar nele que esta tela abre com o link, o nome, a foto e o preço já preenchidos. Se você já tinha o
              atalho antigo, arraste de novo para trocar pelo novo.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a
                ref={favoritoRef}
                href="#"
                onClick={(e) => e.preventDefault()}
                className="glow-fogo inline-flex h-9 cursor-grab items-center gap-1.5 rounded-[9px] bg-acao px-3 text-xs font-semibold text-acao-texto"
                title="Arraste para a barra de favoritos"
              >
                <Send className="h-3.5 w-3.5" />
                Postar no Cumpadi
              </a>
              <button
                type="button"
                onClick={copiarFavorito}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-linha-forte px-3 text-xs font-semibold text-tinta hover:border-fogo"
              >
                {copiadoFavorito ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiadoFavorito ? "Copiado!" : "Copiar código do atalho"}
              </button>
            </div>
          </div>
        </section>

        {/* Coluna 2: previa e botoes */}
        <section className="space-y-4">
          <div className="caixa overflow-hidden">
            <div className="flex items-center justify-between border-b border-linha px-5 py-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-tinta-3">Prévia do post</p>
              {lendo && (
                <span className="inline-flex items-center gap-1.5 text-xs text-tinta-3">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Lendo o link...
                </span>
              )}
            </div>
            {!previa ? (
              <div className="hachura grid min-h-[280px] place-items-center p-8 text-center text-sm text-tinta-3">
                {lendo ? "Abrindo a página do produto..." : "Cole um link ao lado e a prévia aparece aqui."}
              </div>
            ) : (
              <div className={`p-4 transition ${lendo ? "opacity-60" : ""}`}>
                <div className="mx-auto max-w-[420px] rounded-[14px] border border-linha bg-ok-suave p-2 text-tinta shadow-sm">
                  {previa.imagem_url ? (
                    <img
                      src={previa.imagem_url}
                      alt={previa.titulo}
                      className="mb-2 aspect-square w-full rounded-[10px] bg-white object-contain"
                    />
                  ) : (
                    <div className="mb-2 grid h-20 w-full place-items-center rounded-[10px] bg-black/5 text-xs">
                      Sem foto
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words px-1 pb-1 text-[13.5px] leading-relaxed">
                    <MensagemWhats texto={previa.preview_mensagem} />
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  <span className="selo selo-info">{LOJAS[previa.loja] || previa.loja}</span>
                  <span className={`selo ${previa.convertido ? "selo-ok" : "selo-alerta"}`}>
                    {previa.convertido ? "Sua tag aplicada" : "Sem tag nesta loja"}
                  </span>
                  {previa.imagem_url && <span className="selo selo-ok">Foto ok</span>}
                  {ehMl && <span className="selo selo-info">No envio vira link curto meli.la</span>}
                </div>
              </div>
            )}
          </div>

          {bloqueio && (
            <div className="flex gap-2 rounded-[12px] border border-erro/40 bg-erro-suave px-4 py-3 text-sm text-erro">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{bloqueio}</span>
            </div>
          )}
          {duplicada && !ofertaId && !aviso && previa && (
            <div className="flex gap-2 rounded-[12px] border border-linha bg-alerta-suave px-4 py-3 text-sm text-alerta">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Atenção: essa oferta já foi postada há pouco tempo.</span>
            </div>
          )}

          {aviso && (
            <div
              className={`rounded-[12px] border px-4 py-3 text-sm font-medium ${
                aviso.tipo === "ok"
                  ? "border-linha bg-ok-suave text-ok"
                  : aviso.tipo === "alerta"
                    ? "border-linha bg-alerta-suave text-alerta"
                    : "border-erro/40 bg-erro-suave text-erro"
              }`}
            >
              <p>{aviso.texto}</p>
              {aviso.forcar && (
                <button
                  type="button"
                  onClick={postarMesmoAssim}
                  disabled={Boolean(enviando)}
                  className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-acao px-3 text-xs font-semibold text-acao-texto disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  Postar mesmo assim
                </button>
              )}
              {aviso.tipo === "ok" && (
                <button
                  type="button"
                  onClick={limpar}
                  className="mt-2 ml-2 inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-linha-forte bg-superficie px-3 text-xs font-semibold text-tinta"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Colar outro link
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => postar(false)}
              disabled={!podePostar}
              className="glow-fogo inline-flex h-12 flex-[2] items-center justify-center gap-2 rounded-[12px] bg-acao px-5 text-sm font-bold text-acao-texto transition hover:bg-acao-forte disabled:opacity-50"
              title="Manda para os seus grupos do WhatsApp, Telegram e aparece na vitrine"
            >
              <Send className="h-4 w-4" />
              {enviando === "postar" ? "Postando..." : "Postar agora"}
            </button>
            <button
              type="button"
              onClick={postarNoX}
              disabled={!podePostar}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[12px] border border-linha-forte bg-superficie px-4 text-sm font-semibold text-tinta hover:border-fogo disabled:opacity-50"
              title="Abre o X com o post pronto"
            >
              <span aria-hidden className="text-base font-bold leading-none">
                𝕏
              </span>
              {enviando === "x" ? "Abrindo..." : "Postar no X"}
            </button>
            <button
              type="button"
              onClick={soSalvar}
              disabled={!podePostar || Boolean(ofertaId)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] border border-linha-forte bg-superficie px-4 text-sm font-semibold text-tinta-2 hover:text-tinta disabled:opacity-50"
              title="Só guarda em Ofertas, sem postar"
            >
              <Save className="h-4 w-4" />
              Só salvar
            </button>
          </div>
          <p className="text-xs text-tinta-3">
            &ldquo;Postar agora&rdquo; manda para os destinos que você já configurou (WhatsApp, Telegram) e coloca na
            vitrine, com as mesmas travas de segurança do botão Disparar.
          </p>
        </section>
      </div>
    </div>
  );
}
