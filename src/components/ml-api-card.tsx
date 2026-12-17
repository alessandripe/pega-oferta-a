"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Link2, Loader2 } from "lucide-react";

interface Status {
  client_id: string;
  app_salvo: boolean;
  conectado: boolean;
  erro: string;
  url_retorno: string;
}

const RESULTADOS: Record<string, { ok: boolean; texto: string }> = {
  ok: { ok: true, texto: "Conectado! Agora o Postar link puxa nome, foto e preço do Mercado Livre só com o link." },
  recusado: { ok: false, texto: "Você não autorizou no Mercado Livre. Clique em Conectar de novo." },
  erro: { ok: false, texto: "O Mercado Livre recusou a conexão. Confira o Client ID, a Secret e o endereço de retorno." },
  "sem-login": { ok: false, texto: "Entre no painel com a conta dona e clique em Conectar de novo." },
};

/**
 * App de desenvolvedor do Mercado Livre: com ele o servidor le nome, foto e preco pela API oficial
 * (o site do ML nao abre o produto para a VPS).
 */
export function MlApiCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [clientId, setClientId] = useState("");
  const [secret, setSecret] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    fetch("/api/afiliados/ml-api")
      .then((r) => r.json())
      .then((d: Status) => {
        setStatus(d);
        setClientId(d.client_id || "");
      })
      .catch(() => {});
    const params = new URLSearchParams(window.location.search);
    const r = params.get("ml_api");
    if (r && RESULTADOS[r]) {
      setMsg(RESULTADOS[r]);
      params.delete("ml_api");
      const resto = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (resto ? `?${resto}` : ""));
    }
  }, []);

  async function salvarEConectar() {
    setOcupado(true);
    setMsg(null);
    try {
      const r = await fetch("/api/afiliados/ml-api", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId, secret }),
      });
      const d = (await r.json()) as Status & { erro?: string };
      if (!r.ok) {
        setMsg({ ok: false, texto: d.erro || "Não deu para salvar." });
        return;
      }
      setStatus(d);
      setSecret("");
      if (!d.app_salvo) {
        setMsg({ ok: true, texto: "API do Mercado Livre desligada." });
        return;
      }
      const c = await fetch("/api/afiliados/ml-api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "conectar" }),
      });
      const dc = (await c.json()) as { url?: string; erro?: string };
      if (dc.url) window.location.href = dc.url;
      else setMsg({ ok: false, texto: dc.erro || "Não deu para abrir o Mercado Livre." });
    } finally {
      setOcupado(false);
    }
  }

  async function copiarRetorno() {
    if (!status?.url_retorno) return;
    await navigator.clipboard.writeText(status.url_retorno).catch(() => {});
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2500);
  }

  const conectado = Boolean(status?.conectado);

  return (
    <div className="mt-3 rounded-[12px] border border-linha bg-fundo/70 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold text-tinta">
          <KeyRound className="h-3.5 w-3.5" /> API oficial do Mercado Livre (foto e preço só com o link)
        </p>
        <span className={`selo ${conectado ? "selo-ok" : "selo-alerta"}`}>{conectado ? "conectada" : "desligada"}</span>
      </div>
      <ol className="mb-2.5 list-decimal space-y-1 pl-4 text-[11.5px] leading-snug text-tinta-3">
        <li>
          Entre em <strong>developers.mercadolivre.com.br</strong> com a sua conta do ML e crie um aplicativo (é grátis).
        </li>
        <li>
          No campo <strong>URI de redirect</strong> do aplicativo, cole este endereço:
          <span className="mt-1 flex items-center gap-1.5">
            <code className="break-all rounded bg-rebaixo px-1.5 py-0.5 font-mono text-[11px] text-tinta">
              {status?.url_retorno || "..."}
            </code>
            <button
              type="button"
              onClick={copiarRetorno}
              className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[7px] border border-linha-forte px-1.5 text-[11px] font-semibold text-tinta"
            >
              {copiado ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </span>
        </li>
        <li>Copie o Client ID e a Client Secret do aplicativo para cá e clique em Salvar e conectar.</li>
      </ol>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          placeholder="Client ID (só números)"
          inputMode="numeric"
          className="campo font-mono text-xs"
        />
        <input
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={status?.app_salvo ? "Secret salva (deixe vazio pra manter)" : "Client Secret"}
          className="campo font-mono text-xs"
          autoComplete="off"
        />
      </div>
      <button
        type="button"
        onClick={salvarEConectar}
        disabled={ocupado}
        className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-acao px-3 text-xs font-semibold text-acao-texto hover:bg-acao-forte disabled:opacity-60"
      >
        {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
        <span>{conectado ? "Salvar e reconectar" : "Salvar e conectar"}</span>
      </button>
      {msg && <p className={`mt-2 text-[11.5px] font-semibold ${msg.ok ? "text-ok" : "text-erro"}`}>{msg.texto}</p>}
      {!msg && status?.erro && !conectado && (
        <p className="mt-2 text-[11.5px] font-semibold text-erro">Última resposta do ML: {status.erro}</p>
      )}
    </div>
  );
}
