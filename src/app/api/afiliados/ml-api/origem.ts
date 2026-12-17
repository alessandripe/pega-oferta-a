/** Endereco publico do painel (o mesmo que a pessoa usa no navegador), para o retorno do ML. */
export function origemDoPainel(req: Request): string {
  const doEnv = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "").trim();
  if (/^https?:\/\//i.test(doEnv)) return new URL(doEnv).origin;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const proto = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim() || new URL(req.url).protocol.replace(":", "");
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}
