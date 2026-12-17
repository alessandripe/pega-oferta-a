import { NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/auth";
import { concluirConexaoMl } from "@/lib/ml-api";
import { origemDoPainel } from "../origem";

export const dynamic = "force-dynamic";

/** O ML manda o navegador de volta pra ca depois do "Autorizar". */
export async function GET(req: Request) {
  const origem = origemDoPainel(req);
  const voltar = (resultado: string) => NextResponse.redirect(`${origem}/marcas?ml_api=${resultado}`);
  const u = await usuarioAtual();
  if (!u || u.papel !== "dono") return voltar("sem-login");
  const params = new URL(req.url).searchParams;
  const code = params.get("code") || "";
  if (!code) return voltar("recusado");
  const r = await concluirConexaoMl(code.slice(0, 500), (params.get("state") || "").slice(0, 100), origem);
  return voltar(r.ok ? "ok" : "erro");
}
