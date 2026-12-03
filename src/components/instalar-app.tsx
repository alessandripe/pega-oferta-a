"use client";

import { useEffect, useState } from "react";
import { Check, Smartphone } from "lucide-react";

interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Cartao "Instalar no celular": usa o pedido de instalacao do Chrome quando existe, senao explica o caminho. */
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [instalado, setInstalado] = useState(false);
  const [seguro, setSeguro] = useState(true);

  useEffect(() => {
    setSeguro(window.isSecureContext);
    setInstalado(window.matchMedia("(display-mode: standalone)").matches);
    const aoPedir = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    const aoInstalar = () => {
      setInstalado(true);
      setEvento(null);
    };
    window.addEventListener("beforeinstallprompt", aoPedir);
    window.addEventListener("appinstalled", aoInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoPedir);
      window.removeEventListener("appinstalled", aoInstalar);
    };
  }, []);

  async function instalar() {
    if (!evento) return;
    await evento.prompt();
    const escolha = await evento.userChoice;
    if (escolha.outcome === "accepted") setInstalado(true);
    setEvento(null);
  }

  return (
    <section className="space-y-3 rounded-[18px] bg-superficie p-6 shadow-[var(--sombra-card)]">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-rebaixo text-tinta">
          <Smartphone className="h-4 w-4" />
        </span>
        <div>
          <h2 className="font-display text-lg font-bold text-tinta">App no celular</h2>
          <p className="text-xs text-tinta-3">
            O painel vira um app com ícone na tela inicial do Android, sem Play Store.
          </p>
        </div>
      </div>

      {instalado ? (
        <p className="flex items-center gap-2 text-sm font-medium text-ok">
          <Check className="h-4 w-4" /> Você está usando o app instalado.
        </p>
      ) : evento ? (
        <button type="button" onClick={instalar} className="btn-primario">
          <Smartphone className="h-4 w-4" /> Instalar app
        </button>
      ) : (
        <ol className="list-decimal space-y-1 pl-5 text-sm text-tinta-2">
          <li>No celular, abra o endereço do painel no Chrome e entre com seu e-mail e senha.</li>
          <li>
            Toque nos três pontinhos <b>⋮</b> e depois em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).
          </li>
          <li>Pronto: o ícone aparece junto com seus outros apps.</li>
        </ol>
      )}

      {!seguro && (
        <p className="rounded-[12px] bg-alerta-suave px-3.5 py-2.5 text-xs text-tinta-2">
          Este endereço não usa cadeado (https). O Android só instala como app de verdade em endereço com https,
          como o do túnel. Veja o passo a passo em docs/celular.md.
        </p>
      )}
    </section>
  );
}
