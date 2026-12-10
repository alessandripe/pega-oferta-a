import { NextResponse } from "next/server";
import { autenticarApiV1, ERRO_TOKEN_V1 } from "@/lib/api-tokens";
import { mudarStatusOferta } from "@/lib/acoes-agente";

export const dynamic = "force-dynamic";

/** Aprovar ou descartar uma oferta: { "status": "aprovada" | "descartada" | "nova" } */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!autenticarApiV1(req).ok) return NextResponse.json({ erro: ERRO_TOKEN_V1 }, { status: 401 });
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { status?: string };
  const r = mudarStatusOferta(id, body.status || "");
  return NextResponse.json(r.corpo, { status: r.status });
}
