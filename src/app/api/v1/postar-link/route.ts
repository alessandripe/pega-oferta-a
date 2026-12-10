import { NextResponse } from "next/server";
import { autenticarApiV1, ERRO_TOKEN_V1 } from "@/lib/api-tokens";
import { postarLink, type AcaoPostar } from "@/lib/acoes-agente";
import type { AjustesPostagem } from "@/lib/postar-link";

export const dynamic = "force-dynamic";

/**
 * Postar a partir de um link (igual a aba "Postar link").
 * { "link": "https://...", "acao": "previa" | "salvar" | "postar" }
 * previa (padrao) so mostra a mensagem; salvar grava aprovada; postar grava e dispara.
 */
export async function POST(req: Request) {
  if (!autenticarApiV1(req).ok) return NextResponse.json({ erro: ERRO_TOKEN_V1 }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    link?: string;
    texto?: string;
    acao?: AcaoPostar;
    ajustes?: AjustesPostagem;
    forcar_duplicada?: boolean;
  };
  const acao = body.acao && ["previa", "salvar", "postar"].includes(body.acao) ? body.acao : "previa";
  const r = await postarLink({
    texto: body.link || body.texto || "",
    acao,
    ajustes: body.ajustes,
    forcarDuplicada: body.forcar_duplicada,
  });
  return NextResponse.json(r.corpo, { status: r.status });
}
