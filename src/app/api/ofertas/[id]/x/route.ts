import { NextResponse } from "next/server";
import { montarPostX } from "@/lib/acoes-agente";

export const dynamic = "force-dynamic";

/**
 * Monta o post da oferta para o X. Passa pela mesma conferencia do WhatsApp: so link oficial de
 * loja com a SUA tag. Nao posta nada sozinho: devolve o link que abre o X com o texto pronto.
 */
export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const r = await montarPostX(id);
  return NextResponse.json(r.corpo, { status: r.status });
}
