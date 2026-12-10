// Filtros da lista de ofertas para agentes (sem banco: testavel sozinho).

export type OrdemOfertas = "novas" | "melhores";
const STATUS_VALIDOS = ["nova", "aprovada", "enviada", "descartada"] as const;
export type StatusOferta = (typeof STATUS_VALIDOS)[number];

export interface FiltroOfertas {
  ordem?: OrdemOfertas;
  status?: StatusOferta | "todas";
  loja?: string;
  limite?: number;
  ultimasHoras?: number;
  busca?: string;
}

/** Le os filtros de uma URL (?ordem=melhores&status=nova&limite=10&loja=mercadolivre&horas=24&busca=fone). */
export function filtroDaUrl(params: URLSearchParams): FiltroOfertas {
  const status = params.get("status") || undefined;
  return {
    ordem: params.get("ordem") === "melhores" ? "melhores" : "novas",
    status: status === "todas" || (STATUS_VALIDOS as readonly string[]).includes(status || "")
      ? (status as StatusOferta | "todas")
      : undefined,
    loja: params.get("loja") || undefined,
    limite: params.has("limite") ? Number(params.get("limite")) : undefined,
    ultimasHoras: params.has("horas") ? Number(params.get("horas")) : undefined,
    busca: params.get("busca") || undefined,
  };
}

/** Monta o SQL da busca. Separado para ser testado sem banco. */
export function sqlOfertas(f: FiltroOfertas): { sql: string; args: (string | number)[] } {
  const onde: string[] = [];
  const args: (string | number)[] = [];
  const status = f.status ?? "nova";
  if (status !== "todas") {
    onde.push("status = ?");
    args.push(status);
  } else {
    onde.push("status != 'descartada'");
  }
  if (f.loja?.trim()) {
    onde.push("LOWER(loja) LIKE ?");
    args.push(`%${f.loja.trim().toLowerCase()}%`);
  }
  if (f.busca?.trim()) {
    onde.push("LOWER(titulo) LIKE ?");
    args.push(`%${f.busca.trim().toLowerCase()}%`);
  }
  const horas = Number(f.ultimasHoras);
  if (Number.isFinite(horas) && horas > 0) {
    onde.push("criado_em >= ?");
    args.push(new Date(Date.now() - Math.min(horas, 24 * 90) * 3_600_000).toISOString());
  }
  const ordem =
    f.ordem === "melhores"
      ? "COALESCE(desconto_pct, 0) DESC, cliques DESC, criado_em DESC"
      : "criado_em DESC";
  const lim = Number(f.limite);
  const limite = Number.isFinite(lim) && lim > 0 ? Math.min(Math.floor(lim), 50) : 10;
  args.push(limite);
  return {
    sql: `SELECT * FROM ofertas WHERE ${onde.join(" AND ")} ORDER BY ${ordem} LIMIT ?`,
    args,
  };
}
