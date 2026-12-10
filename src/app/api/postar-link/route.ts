import { NextResponse } from "next/server";
import { postarLink } from "@/lib/acoes-agente";
import type { AjustesPostagem } from "@/lib/postar-link";

export const dynamic = "force-dynamic";

/**
 * Tela "Postar link".
 * acao "previa": le a pagina do produto e devolve a mensagem pronta (com os ajustes da pessoa).
 * acao "salvar": grava a oferta aprovada (para depois abrir o X, gerar Story etc.).
 * acao "postar": grava e ja dispara (WhatsApp/Telegram/vitrine), passando pelas mesmas travas do botao Disparar.
 * A mesma funcao atende a /api/v1/postar-link e a ferramenta do agente (MCP).
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    texto?: string;
    ajustes?: AjustesPostagem;
    acao?: "previa" | "salvar" | "postar";
    forcar_duplicada?: boolean;
  };
  const r = await postarLink({
    texto: body.texto || "",
    acao: body.acao,
    ajustes: body.ajustes,
    forcarDuplicada: body.forcar_duplicada,
  });
  return NextResponse.json(r.corpo, { status: r.status });
}
