import { NextResponse } from "next/server";
import { specOpenApi } from "@/lib/openapi";

export const dynamic = "force-dynamic";

/** Descricao da API (OpenAPI) para cadastrar as ferramentas em apps de agente. Publica: nao tem dado. */
export async function GET(req: Request) {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").trim() || new URL(req.url).origin;
  return NextResponse.json(specOpenApi(base));
}
