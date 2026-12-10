// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { FERRAMENTAS, responderMcp } from "../src/lib/mcp.ts";
import { chaveDaUrlMcp } from "../src/lib/chave-url.ts";
import { filtroDaUrl, sqlOfertas } from "../src/lib/filtro-ofertas.ts";
import { specOpenApi } from "../src/lib/openapi.ts";

const executores = {
  ver_status: async () => ({ dados: { ok: true, modo_teste: true } }),
  post_para_x: async (a) =>
    a.oferta_id === "ofr_1"
      ? { dados: { texto: "oi", url: "https://x.com/intent/post?text=oi" }, dica: "Abra o link" }
      : { dados: { erro: "Oferta nao encontrada." }, erro: true },
  listar_grupos: async () => {
    throw new Error("WhatsApp offline");
  },
};

test("mcp: initialize devolve a versao pedida e as ferramentas", async () => {
  const r = await responderMcp(
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } },
    executores
  );
  assert.equal(r.result.protocolVersion, "2025-03-26");
  assert.ok(r.result.capabilities.tools);
  assert.equal(r.result.serverInfo.name, "cumpadi-da-promo");

  const v = await responderMcp({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999" } }, executores);
  assert.equal(v.result.protocolVersion, "2025-06-18");
});

test("mcp: notificacao nao tem resposta", async () => {
  assert.equal(await responderMcp({ jsonrpc: "2.0", method: "notifications/initialized" }, executores), null);
});

test("mcp: tools/list so mostra ferramentas que tem executor", async () => {
  const r = await responderMcp({ jsonrpc: "2.0", id: 3, method: "tools/list" }, executores);
  assert.deepEqual(r.result.tools.map((t) => t.name).sort(), ["listar_grupos", "post_para_x", "ver_status"]);
  for (const f of FERRAMENTAS) {
    assert.equal(f.inputSchema.type, "object", f.name);
    assert.ok(f.description.length > 20, f.name);
  }
});

test("mcp: tools/call devolve texto, dados e erro", async () => {
  const ok = await responderMcp(
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "post_para_x", arguments: { oferta_id: "ofr_1" } } },
    executores
  );
  assert.equal(ok.result.isError, false);
  assert.match(ok.result.content[0].text, /^Abra o link/);
  assert.equal(ok.result.structuredContent.url, "https://x.com/intent/post?text=oi");

  const ruim = await responderMcp(
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "post_para_x", arguments: { oferta_id: "x" } } },
    executores
  );
  assert.equal(ruim.result.isError, true);

  const excecao = await responderMcp(
    { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "listar_grupos" } },
    executores
  );
  assert.equal(excecao.result.isError, true);
  assert.match(excecao.result.content[0].text, /WhatsApp offline/);

  const desconhecida = await responderMcp(
    { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "apagar_tudo" } },
    executores
  );
  assert.equal(desconhecida.error.code, -32602);
});

test("mcp: metodo desconhecido e pedido invalido", async () => {
  assert.equal((await responderMcp({ jsonrpc: "2.0", id: 8, method: "foo" }, executores)).error.code, -32601);
  assert.equal((await responderMcp({ id: 9, method: "ping" }, executores)).error.code, -32600);
  assert.deepEqual((await responderMcp({ jsonrpc: "2.0", id: 10, method: "ping" }, executores)).result, {});
});

test("chave na URL: so vale no conector MCP", () => {
  assert.equal(chaveDaUrlMcp("http://localhost:3000/api/v1/mcp?chave=po_live_abc"), "po_live_abc");
  assert.equal(chaveDaUrlMcp(new URL("https://promo.exemplo.com/api/v1/mcp/?chave=po_live_abc")), "po_live_abc");
  assert.equal(chaveDaUrlMcp("http://localhost:3000/api/v1/ofertas?chave=po_live_abc"), "");
  assert.equal(chaveDaUrlMcp("http://localhost:3000/api/v1/mcp"), "");
  assert.equal(chaveDaUrlMcp(undefined), "");
});

test("filtro de ofertas: padrao, melhores e limites", () => {
  const padrao = sqlOfertas({});
  assert.match(padrao.sql, /status = \?/);
  assert.match(padrao.sql, /ORDER BY criado_em DESC/);
  assert.deepEqual(padrao.args, ["nova", 10]);

  const f = filtroDaUrl(new URLSearchParams("ordem=melhores&status=todas&loja=Mercado&busca=Fone&limite=999&horas=24"));
  const m = sqlOfertas(f);
  assert.match(m.sql, /COALESCE\(desconto_pct, 0\) DESC/);
  assert.match(m.sql, /status != 'descartada'/);
  assert.equal(m.args[0], "%mercado%");
  assert.equal(m.args[1], "%fone%");
  assert.equal(m.args.at(-1), 50);

  // status estranho cai no padrao (nova), nunca vai pro SQL
  assert.equal(filtroDaUrl(new URLSearchParams("status=x' OR 1=1")).status, undefined);
});

test("openapi: descreve as rotas do agente com o endereco do sistema", () => {
  const s = specOpenApi("https://promo.exemplo.com/");
  assert.equal(s.servers[0].url, "https://promo.exemplo.com");
  for (const rota of ["/api/v1/ofertas", "/api/v1/postar-link", "/api/v1/ofertas/{id}/x", "/api/v1/disparar"]) {
    assert.ok(s.paths[rota], rota);
  }
});
