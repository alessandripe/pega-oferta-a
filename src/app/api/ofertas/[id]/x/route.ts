import { NextResponse } from "next/server";
import { getDb, type Marca, type Oferta } from "@/lib/db";
import { detectarLoja } from "@/lib/afiliado";
import { motivoBloqueioLink } from "@/lib/disparador";
import { linkCurtoMercadoLivre } from "@/lib/mercado-livre";
import { limparTituloOferta } from "@/lib/parser";
import { linkIntentX, textoPostX } from "@/lib/x-post";

export const dynamic = "force-dynamic";

/**
 * Monta o post da oferta para o X. Passa pela mesma conferencia do WhatsApp: so link oficial de
 * loja com a SUA tag. Nao posta nada sozinho: devolve o link que abre o X com o texto pronto.
 */
export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const db = getDb();
  const oferta = db.prepare("SELECT * FROM ofertas WHERE id = ?").get(id) as Oferta | undefined;
  if (!oferta) return NextResponse.json({ ok: false, erro: "Oferta nao encontrada." }, { status: 404 });
  const marca = db.prepare("SELECT * FROM marcas WHERE id = ?").get(oferta.marca_id) as Marca | undefined;

  const motivo = motivoBloqueioLink(oferta, marca);
  if (motivo) return NextResponse.json({ ok: false, erro: motivo }, { status: 422 });

  // Mercado Livre: link curto do Gerador de Links (se falhar, vai o longo)
  const curto =
    detectarLoja(oferta.url_afiliado) === "mercadolivre" ? await linkCurtoMercadoLivre(oferta.url_afiliado).catch(() => "") : "";
  const texto = textoPostX({
    ...oferta,
    url_afiliado: curto || oferta.url_afiliado,
    titulo: limparTituloOferta(oferta.titulo) || oferta.titulo,
  });
  return NextResponse.json({ ok: true, texto, url: linkIntentX(texto) });
}
