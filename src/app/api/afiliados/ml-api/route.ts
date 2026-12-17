import { NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/auth";
import { desconectarMl, salvarAppMl, statusMlApi, urlAutorizacaoMl, urlRetornoMl } from "@/lib/ml-api";
import { origemDoPainel } from "./origem";

export const dynamic = "force-dynamic";

async function soDono() {
  const u = await usuarioAtual();
  if (!u) return NextResponse.json({ erro: "Entre no painel." }, { status: 401 });
  if (u.papel !== "dono") return NextResponse.json({ erro: "Só o dono da conta mexe nisso." }, { status: 403 });
  return null;
}

/** Status da API do ML e o endereco de retorno para cadastrar no app do ML. */
export async function GET(req: Request) {
  if (!(await usuarioAtual())) return NextResponse.json({ erro: "Entre no painel." }, { status: 401 });
  return NextResponse.json({ ...statusMlApi(), url_retorno: urlRetornoMl(origemDoPainel(req)) });
}

/** Salva Client ID e Secret do app. */
export async function PATCH(req: Request) {
  const negado = await soDono();
  if (negado) return negado;
  const body = (await req.json().catch(() => ({}))) as { client_id?: string; secret?: string };
  salvarAppMl(body.client_id || "", body.secret);
  return NextResponse.json({ ...statusMlApi(), url_retorno: urlRetornoMl(origemDoPainel(req)) });
}

/** acao "conectar": devolve o link da tela Autorizar do ML. acao "desconectar": apaga os tokens. */
export async function POST(req: Request) {
  const negado = await soDono();
  if (negado) return negado;
  const body = (await req.json().catch(() => ({}))) as { acao?: string };
  if (body.acao === "desconectar") {
    desconectarMl();
    return NextResponse.json(statusMlApi());
  }
  const url = urlAutorizacaoMl(origemDoPainel(req));
  if (!url) return NextResponse.json({ erro: "Salve o Client ID e a Secret primeiro." }, { status: 400 });
  return NextResponse.json({ url });
}
