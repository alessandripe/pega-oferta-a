import { NextResponse } from "next/server";
import { autenticarApiV1, ERRO_TOKEN_V1 } from "@/lib/api-tokens";
import {
  dispararOfertaAgente,
  listarGrupos,
  listarOfertas,
  montarPostX,
  mudarStatusOferta,
  postarLink,
  statusSistema,
  type AcaoPostar,
  type Resposta,
  type StatusOferta,
} from "@/lib/acoes-agente";
import { responderMcp, type Executor, type ResultadoFerramenta } from "@/lib/mcp";

export const dynamic = "force-dynamic";

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const deResposta = (r: Resposta, dica?: string): ResultadoFerramenta => ({
  dados: r.corpo,
  erro: r.status >= 400,
  dica: r.status < 400 ? dica : undefined,
});

const EXECUTORES: Record<string, Executor> = {
  ver_status: async () => ({ dados: await statusSistema() }),

  listar_ofertas: async (a) => {
    const ofertas = listarOfertas({
      ordem: a.ordem === "melhores" ? "melhores" : "novas",
      status: (texto(a.status) || undefined) as StatusOferta | "todas" | undefined,
      loja: texto(a.loja) || undefined,
      busca: texto(a.busca) || undefined,
      ultimasHoras: numero(a.ultimas_horas),
      limite: numero(a.limite),
    });
    return { dados: { total: ofertas.length, ofertas } };
  },

  postar_link: async (a) => {
    const acao = (["previa", "salvar", "postar"].includes(texto(a.acao)) ? texto(a.acao) : "previa") as AcaoPostar;
    const ajustes = {
      ...(texto(a.titulo) ? { titulo: texto(a.titulo) } : {}),
      ...(numero(a.preco) !== undefined ? { preco: numero(a.preco) } : {}),
      ...(numero(a.preco_antigo) !== undefined ? { preco_antigo: numero(a.preco_antigo) } : {}),
      ...(texto(a.cupom) ? { cupom: texto(a.cupom) } : {}),
    };
    const r = await postarLink({
      texto: texto(a.link),
      acao,
      ajustes: Object.keys(ajustes).length ? ajustes : undefined,
      forcarDuplicada: a.forcar_repetida === true,
    });
    const dica =
      acao === "previa"
        ? "Previa pronta (nada foi gravado nem enviado). A mensagem esta em parseada.mensagem."
        : acao === "salvar"
          ? "Oferta salva como aprovada. Use o oferta_id em post_para_x ou disparar_oferta."
          : "Pedido de envio feito. Veja disparo.status (simulado = modo teste ligado, nada saiu de verdade).";
    return deResposta(r, dica);
  },

  post_para_x: async (a) =>
    deResposta(
      await montarPostX(texto(a.oferta_id)),
      "Abra o link em 'url' (com o X logado) e clique em Postar. O texto esta em 'texto'."
    ),

  aprovar_ou_descartar: async (a) => deResposta(mudarStatusOferta(texto(a.oferta_id), texto(a.status))),

  disparar_oferta: async (a) =>
    deResposta(
      await dispararOfertaAgente({
        ofertaId: texto(a.oferta_id),
        grupos: Array.isArray(a.grupos) ? a.grupos.map(String) : undefined,
      })
    ),

  listar_grupos: async () => deResposta(await listarGrupos()),
};

/**
 * Conector MCP para agentes de IA. Endereco: /api/v1/mcp
 * Chave: Authorization: Bearer po_live_... ou, se o app so aceitar URL, /api/v1/mcp?chave=po_live_...
 */
export async function POST(req: Request) {
  if (!autenticarApiV1(req).ok) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: ERRO_TOKEN_V1 } },
      { status: 401 }
    );
  }
  const corpo = await req.json().catch(() => undefined);
  if (corpo === undefined) {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON invalido." } }, { status: 400 });
  }

  if (Array.isArray(corpo)) {
    const respostas = (await Promise.all(corpo.map((m) => responderMcp(m, EXECUTORES)))).filter(Boolean);
    return respostas.length ? NextResponse.json(respostas) : new NextResponse(null, { status: 202 });
  }
  const r = await responderMcp(corpo, EXECUTORES);
  return r ? NextResponse.json(r) : new NextResponse(null, { status: 202 });
}

/** Sem estado: nao abre canal de eventos (o cliente MCP entende o 405). */
export async function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
