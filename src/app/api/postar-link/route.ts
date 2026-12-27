import { NextResponse } from "next/server";
import { getDb, type Marca, type Oferta } from "@/lib/db";
import { jaExisteRecente } from "@/lib/coletor";
import { dispararOferta, motivoBloqueioLink } from "@/lib/disparador";
import { previaPostagem, salvarOfertaParseada, type AjustesPostagem } from "@/lib/postar-link";

export const dynamic = "force-dynamic";

/**
 * Tela "Postar link".
 * acao "previa": le a pagina do produto e devolve a mensagem pronta (com os ajustes da pessoa).
 * acao "salvar": grava a oferta aprovada (para depois abrir o X, gerar Story etc.).
 * acao "postar": grava e ja dispara (WhatsApp/Telegram/vitrine), passando pelas mesmas travas do botao Disparar.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    texto?: string;
    ajustes?: AjustesPostagem;
    acao?: "previa" | "salvar" | "postar";
    forcar_duplicada?: boolean;
  };
  const texto = (body.texto || "").slice(0, 4000);
  if (!texto.trim()) return NextResponse.json({ erro: "Cole o link do produto." }, { status: 400 });

  const db = getDb();
  const marca = db.prepare("SELECT * FROM marcas ORDER BY criado_em ASC LIMIT 1").get() as Marca | undefined;
  if (!marca) return NextResponse.json({ erro: "Cadastre sua conta de afiliado primeiro." }, { status: 400 });

  const parseada = await previaPostagem(texto, marca, body.ajustes);
  if (!parseada.url_original) {
    return NextResponse.json(
      { erro: "Não achei um link de loja nesse texto. Cole o link do produto (ex.: mercadolivre.com.br/...)." },
      { status: 422 }
    );
  }
  const bloqueio = motivoBloqueioLink(parseada as unknown as Oferta, marca);
  const duplicada = jaExisteRecente(parseada.hash_dedup);
  const acao = body.acao || "previa";

  if (acao === "previa") return NextResponse.json({ parseada, duplicada, bloqueio });

  if (bloqueio) return NextResponse.json({ erro: bloqueio, parseada, bloqueio }, { status: 422 });
  if (duplicada && !body.forcar_duplicada) {
    return NextResponse.json(
      { erro: "Você já postou essa oferta há pouco tempo.", duplicada: true, parseada },
      { status: 409 }
    );
  }

  const id = salvarOfertaParseada(parseada, marca, texto, "aprovada");
  if (acao === "salvar") return NextResponse.json({ ok: true, oferta_id: id, parseada });

  const disparo = await dispararOferta(id, false);
  if (!disparo) return NextResponse.json({ erro: "Oferta não encontrada.", oferta_id: id, parseada }, { status: 404 });
  return NextResponse.json({ ok: disparo.ok, oferta_id: id, disparo, parseada });
}
