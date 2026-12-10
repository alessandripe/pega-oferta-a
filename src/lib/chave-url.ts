/** Rota do conector MCP: a unica que aceita a chave no endereco (?chave=po_live_...). */
export const ROTA_MCP = "/api/v1/mcp";

/**
 * Chave que veio no endereco do conector MCP. Alguns apps de agente (ex.: OpenBot > Apps >
 * Adicionar personalizado) so deixam colar a URL, sem cabecalho. Em qualquer outra rota, ignora.
 */
export function chaveDaUrlMcp(url?: string | URL): string {
  if (!url) return "";
  try {
    const u = typeof url === "string" ? new URL(url, "http://localhost") : url;
    if (u.pathname.replace(/\/+$/, "") !== ROTA_MCP) return "";
    return (u.searchParams.get("chave") || "").trim();
  } catch {
    return "";
  }
}
