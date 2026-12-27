"use client";

import { useEffect, useRef, useState } from "react";
import { Dices, Download, X } from "lucide-react";

interface OfertaCard {
  id: string;
  titulo: string;
}

type Formato = "story" | "feed";

/**
 * Arte da oferta com a foto do produto, pronta para postar no Instagram (story ou feed) ou no status.
 * Sai no modelo salvo em Outras Redes > Arte dos posts; com a variacao ligada, "Outra variação" sorteia de novo.
 */
export function GeradorCardModal({ oferta, onClose }: { oferta: OfertaCard; onClose: () => void; arrobaInicial?: string; logoInicial?: string }) {
  const [formato, setFormato] = useState<Formato>("story");
  const [sorteio, setSorteio] = useState(0);
  const [url, setUrl] = useState("");
  const [gerando, setGerando] = useState(true);
  const [erro, setErro] = useState("");
  const urlAtual = useRef("");

  useEffect(() => {
    let cancelado = false;
    setGerando(true);
    setErro("");
    fetch(`/api/ofertas/${encodeURIComponent(oferta.id)}/arte?formato=${formato}&n=${sorteio}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { erro?: string }).erro || "Falha ao gerar a arte.");
        const novo = URL.createObjectURL(await r.blob());
        if (cancelado) return URL.revokeObjectURL(novo);
        if (urlAtual.current) URL.revokeObjectURL(urlAtual.current);
        urlAtual.current = novo;
        setUrl(novo);
      })
      .catch((e: Error) => !cancelado && setErro(e.message))
      .finally(() => !cancelado && setGerando(false));
    return () => {
      cancelado = true;
    };
  }, [oferta.id, formato, sorteio]);

  useEffect(() => () => {
    if (urlAtual.current) URL.revokeObjectURL(urlAtual.current);
  }, []);

  function baixar() {
    if (!url) return;
    const link = document.createElement("a");
    link.download = `${formato}-${oferta.id}.jpg`;
    link.href = url;
    link.click();
  }

  const botaoFormato = (f: Formato, nome: string) => (
    <button
      type="button"
      onClick={() => setFormato(f)}
      className={`h-10 rounded-[10px] border text-xs font-semibold ${
        formato === f ? "border-acao bg-acao text-acao-texto" : "border-linha bg-superficie text-tinta-2"
      }`}
    >
      {nome}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div className="caixa hachura grid w-full max-w-3xl grid-cols-1 gap-6 p-6 md:grid-cols-12" onClick={(e) => e.stopPropagation()}>
        <div className="flex min-h-[300px] items-center justify-center md:col-span-6">
          {url ? (
            <img
              src={url}
              alt={`Arte da oferta ${oferta.titulo}`}
              className={`max-h-[460px] w-auto rounded-[16px] border border-linha shadow-[var(--sombra-alta)] transition-opacity ${gerando ? "opacity-60" : ""}`}
            />
          ) : (
            <span className="text-sm text-tinta-3">{erro || "Gerando a arte..."}</span>
          )}
        </div>

        <div className="flex flex-col justify-between md:col-span-6">
          <div>
            <div className="flex items-center justify-between">
              <p className="sobrelinha">ARTE COM A FOTO DO PRODUTO</p>
              <button
                type="button"
                onClick={onClose}
                className="grid h-8 w-8 place-items-center rounded-lg border border-linha text-tinta-3 hover:text-tinta"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-tinta">Criativo pronto sem abrir o Canva.</h2>
            <p className="mt-1 text-sm text-tinta-2">
              Sai com o logo, as cores e a chamada de Outras Redes → Arte dos posts. Com a variação ligada lá, cada arte sai diferente.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-tinta-3">Formato</label>
                <div className="grid grid-cols-2 gap-2">
                  {botaoFormato("story", "Story / status 9:16")}
                  {botaoFormato("feed", "Feed 4:5")}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSorteio((n) => n + 1)}
                disabled={gerando}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-linha-forte text-xs font-semibold text-tinta hover:border-fogo disabled:opacity-60"
              >
                <Dices className="h-4 w-4" /> Outra variação
              </button>
              {erro && url ? <p className="text-xs text-red-600">{erro}</p> : null}
            </div>
          </div>

          <button
            type="button"
            onClick={baixar}
            disabled={!url || gerando}
            className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-acao px-4 text-sm font-semibold text-acao-texto hover:bg-acao-forte disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>{formato === "story" ? "Baixar JPG 1080×1920" : "Baixar JPG 1080×1350"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
