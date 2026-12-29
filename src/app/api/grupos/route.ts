import { canalValido, type Canal } from "@/lib/canais";
import { fotosDosGrupos } from "@/lib/conversas";
import { responderSeMudou } from "@/lib/versao";
import { NextResponse } from "next/server";
import { lerCorpo } from "@/lib/corpo";
import { anotarEscolha } from "@/lib/curadoria";
import { getConfigOperacao } from "@/lib/db";
import { NICHOS } from "@/lib/nichos";
import { avisoDoRitmo, porRodada } from "@/lib/ritmo";
import {
  adicionarGrupo,
  atualizarGrupo,
  enviarDoGrupo,
  guardarPedidas,
  esteiraDoGrupo,
  listarGrupos,
  moverNaEsteira,
  removerGrupo,
  resumoDosGrupos,
  type ModoGrupo,
} from "@/lib/grupos";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const jid = params.get("esteira");
  if (jid) return responderSeMudou(req, () => esteiraDoGrupo(jid));
  const canal = canalValido(params.get("canal"));
  return responderSeMudou(req, () => listarComResumo(canal));
}

function listarComResumo(canal?: Canal) {
  const resumo = new Map(resumoDosGrupos(canal).map((r) => [r.jid, r]));
  const fotos = fotosDosGrupos();
  const todos = listarGrupos();
  const espera = getConfigOperacao().intervalo_segundos;
  return {
    grupos: listarGrupos(canal).map((g) => ({
      ...g,
      por_rodada: porRodada(g, todos, espera),
      foto: fotos.get(g.jid) || "",
      postadas_hoje: resumo.get(g.jid)?.postadas_hoje ?? 0,
      na_fila: resumo.get(g.jid)?.na_fila ?? 0,
    })),
    nichos: NICHOS.map((n) => ({ id: n.id, nome: n.nome })),
  };
}

export async function POST(req: Request) {
  const body = await lerCorpo<{
    acao?: string;
    jid?: string;
    nome?: string;
    instancia?: string;
    oferta_id?: string;
    quantidade?: number;
    oferta_ids?: string[];
  }>(req, "acao", "jid", "nome", "instancia", "oferta_id");
  const jid = String(body.jid || "").trim();
  if (!jid) return NextResponse.json({ ok: false, erro: "Grupo sem identificador." }, { status: 400 });

  if (body.acao === "enviar") {
    const r = await enviarDoGrupo(jid, {
      ofertaId: body.oferta_id || undefined,
      quantidade: body.quantidade !== undefined ? Number(body.quantidade) : undefined,
    });
    return NextResponse.json({ ok: r.enviadas > 0, ...r });
  }
  // As que o intervalo do WhatsApp segurou saem sozinhas, uma de cada vez. Lista vazia para tudo
  if (body.acao === "enviar_depois") {
    guardarPedidas(jid, Array.isArray(body.oferta_ids) ? body.oferta_ids.map(String).filter((x) => /^[\w-]+$/.test(x)).slice(0, 200) : []);
    return NextResponse.json({ ok: true });
  }
  if ((body.acao === "descartar" || body.acao === "voltar") && body.oferta_id) {
    moverNaEsteira(jid, body.oferta_id, body.acao === "descartar" ? "descartada" : "fila");
    // Tirar de um lugar so nao diz que a oferta e ruim
    if (body.acao !== "descartar") anotarEscolha(body.oferta_id, true);
    return NextResponse.json({ ok: true });
  }

  const grupo = adicionarGrupo(jid, String(body.nome || ""), String(body.instancia || ""));
  return NextResponse.json({ ok: true, grupo });
}

export async function PATCH(req: Request) {
  const body = await lerCorpo<Record<string, unknown>>(req);
  const jid = String(body.jid || "").trim();
  const n = (k: string) => (body[k] !== undefined && body[k] !== "" ? Number(body[k]) : undefined);
  const modo = body.modo === "auto" || body.modo === "manual" ? (body.modo as ModoGrupo) : undefined;
  const por_ciclo = n("por_ciclo");
  const intervalo_envio_min = n("intervalo_envio_min");
  // Ritmo que nao cabe na espera do WhatsApp nao e salvo: a tela prometeria mais do que sai
  const todos = listarGrupos();
  const atual = todos.find((g) => g.jid === jid);
  if (atual && (modo === "auto" || por_ciclo !== undefined || intervalo_envio_min !== undefined)) {
    const ficaria = { ...atual, modo: modo ?? atual.modo, por_ciclo: Math.round(por_ciclo ?? atual.por_ciclo), intervalo_envio_min: Math.max(1, Math.round(intervalo_envio_min ?? atual.intervalo_envio_min)) };
    const erro = avisoDoRitmo(ficaria, todos, getConfigOperacao().intervalo_segundos);
    if (erro) return NextResponse.json({ ok: false, erro }, { status: 400 });
  }
  const grupo = atualizarGrupo(jid, {
    nome: typeof body.nome === "string" ? body.nome : undefined,
    instancia: typeof body.instancia === "string" ? body.instancia : undefined,
    nichos: Array.isArray(body.nichos) ? body.nichos.map(String) : undefined,
    modo,
    desconto_min: n("desconto_min"),
    por_ciclo,
    intervalo_envio_min,
    lojas: Array.isArray(body.lojas) ? (body.lojas.map(String) as never) : undefined,
    preco_min: n("preco_min"),
    preco_max: n("preco_max"),
    ativo: typeof body.ativo === "boolean" ? body.ativo : undefined,
  });
  if (!grupo) return NextResponse.json({ ok: false, erro: "Grupo nao encontrado." }, { status: 404 });
  return NextResponse.json({ ok: true, grupo });
}

export async function DELETE(req: Request) {
  const jid = new URL(req.url).searchParams.get("jid");
  if (jid) removerGrupo(jid);
  return NextResponse.json({ ok: true });
}
