import { lerCorpo } from "@/lib/corpo";
import { getDb, type Oferta } from "@/lib/db";
import { gerarArte, lerModeloArte, validarModelo } from "@/lib/arte-story";

export const dynamic = "force-dynamic";

const EXEMPLO = {
  titulo: "Fone de Ouvido Bluetooth com Cancelamento de Ruído",
  loja: "amazon",
  preco: 99.9,
  preco_antigo: 199.9,
  desconto_pct: 50,
  cupom: "",
  imagem_url: "",
};

/**
 * Previa da arte com o modelo da tela (salvo ou nao), numa oferta real da fila.
 * Com a variacao ligada, cada pedido sorteia de novo. O cabecalho X-Variacao diz o que saiu.
 */
export async function POST(req: Request) {
  const body = await lerCorpo<{ modelo?: unknown; oferta_id?: string; formato?: string }>(req, "oferta_id");
  const r = body.modelo === undefined ? { modelo: lerModeloArte() } : validarModelo(body.modelo);
  if ("erro" in r) return Response.json({ erro: r.erro }, { status: 400 });
  const formato = body.formato === "feed" ? "feed" : "story";

  const db = getDb();
  const oferta = (
    body.oferta_id
      ? db.prepare("SELECT * FROM ofertas WHERE id = ?").get(body.oferta_id)
      : db
          .prepare(
            "SELECT * FROM ofertas WHERE length(imagem_url) > 0 AND preco > 0 AND status != 'descartada' ORDER BY criado_em DESC LIMIT 1"
          )
          .get()
  ) as Oferta | undefined;

  try {
    const { jpeg, variacao } = await gerarArte(oferta || EXEMPLO, { modelo: r.modelo, formato });
    return new Response(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "no-store",
        "X-Variacao": `${variacao.layout};${variacao.paleta.id}`,
      },
    });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao gerar a arte." }, { status: 500 });
  }
}
