import { NextResponse } from "next/server";
import { autenticarApiV1, ERRO_TOKEN_V1 } from "@/lib/api-tokens";
import { montarPostX } from "@/lib/acoes-agente";

export const dynamic = "force-dynamic";

/** Texto do post para o X e o link que abre o X com ele pronto (gratis, sem API do X). */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!autenticarApiV1(req).ok) return NextResponse.json({ erro: ERRO_TOKEN_V1 }, { status: 401 });
  const { id } = await context.params;
  const r = await montarPostX(id);
  return NextResponse.json(r.corpo, { status: r.status });
}
