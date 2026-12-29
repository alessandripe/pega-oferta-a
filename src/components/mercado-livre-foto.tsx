"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Login no Mercado Livre pelo Chrome do pega: com ele a foto das ofertas vem da pagina do produto. */
export function MercadoLivreFoto() {
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [situacao, setSituacao] = useState("");

  useEffect(() => {
    const controlador = new AbortController();
    async function atualizar() {
      try {
        const resposta = await fetch("/api/afiliados/mercadolivre", { signal: controlador.signal });
        if (!resposta.ok) return;
        const status = (await resposta.json()) as { estado: string; ate?: string };
        setSituacao(
          status.estado === "sem_login"
            ? "Sem login: ofertas do Mercado Livre vindas de grupos podem sair sem foto."
            : status.estado === "verificacao"
              ? "O Mercado Livre pediu verificação. Clique no botão e conclua no navegador."
              : status.estado === "pausado" && status.ate
                ? `Mercado Livre pediu calma; consultas voltam às ${new Date(status.ate).toLocaleTimeString("pt-BR")}.`
                : "Login ok: a foto das ofertas do Mercado Livre vem da página do produto."
        );
      } catch {
        /* a proxima consulta atualiza */
      }
    }
    void atualizar();
    const timer = window.setInterval(atualizar, 15_000);
    return () => {
      controlador.abort();
      window.clearInterval(timer);
    };
  }, []);

  async function abrir() {
    setOcupado(true);
    setMensagem("");
    try {
      const res = await fetch("/api/afiliados/mercadolivre", { method: "POST" });
      const data = (await res.json()) as { erro?: string; acesso?: string };
      if (!res.ok) setMensagem(data.erro || "Não foi possível abrir o navegador.");
      else if (data.acesso === "ja_aberto") setMensagem("A janela já está aberta. Termine o login e feche a janela.");
      else setMensagem("Faça login na janela que abriu. Quando a página carregar logada, feche a janela.");
    } catch {
      setMensagem("Falha ao abrir o navegador.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="text-center">
      <h3>Foto dos produtos e link curto</h3>
      {situacao && (
        <p role="status" className="dica mt-2">
          {situacao}
        </p>
      )}
      <p className="dica mt-2">
        Com esse login, os posts do Mercado Livre saem com o link curto (meli.la/…), igual ao do Gerador de Links, já com a sua etiqueta. Entre com a MESMA conta de afiliado da tag salva. Sem login, vai o link longo, que também comissiona.
      </p>
      <p className="risco">
        Este login é opcional e <b>por sua conta e risco</b>: o pega-oferta abre as páginas dos produtos com a sua conta. O Mercado Livre <b>proíbe acesso automático sem autorização dele</b> (cláusula 13 dos termos deles) e pode suspender a conta. <Link href="/termos">Termos de uso e privacidade</Link>
      </p>
      <button type="button" disabled={ocupado} onClick={() => void abrir()} className="fn-bot">
        {ocupado ? "Abrindo" : "Entrar no Mercado Livre"}
      </button>
      {mensagem && (
        <p role="status" className="dica mt-3">
          {mensagem}
        </p>
      )}
    </section>
  );
}
