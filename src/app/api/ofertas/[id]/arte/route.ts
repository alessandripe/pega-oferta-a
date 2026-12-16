import { getDb, type Oferta } from "@/lib/db";
import { gerarArte } from "@/lib/arte-story";

export const dynamic = "force-dynamic";

/**
 * Arte da oferta com a foto do produto, no modelo salvo em Outras Redes > Arte.
 * ?formato=story (1080x1920) ou feed (1080x1350). Com a variacao ligada, cada pedido sorteia outra.
 */
export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const formato = new URL(req.url).searchParams.get("formato") === "feed" ? "feed" : "story";
  const oferta = getDb().prepare("SELECT * FROM ofertas WHERE id = ?").get(id) as Oferta | undefined;
  if (!oferta) return Response.json({ erro: "Oferta não encontrada." }, { status: 404 });
  try {
    const { jpeg, variacao } = await gerarArte(oferta, { formato });
    return new Response(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "no-store",
        "Content-Disposition": `inline; filename="${formato}-${id.replace(/[^\w-]/g, "")}.jpg"`,
        "X-Variacao": `${variacao.layout};${variacao.paleta.id}`,
      },
    });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao gerar a arte." }, { status: 500 });
  }
}
