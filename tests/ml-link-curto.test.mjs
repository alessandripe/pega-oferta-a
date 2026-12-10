// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ehLinkCurtoML, lerRespostaLinkCurtoML, pedidoLinkCurtoML } from "../src/lib/ml-link-curto.ts";

test("Pedido: tira o produto limpo e a etiqueta do link longo", () => {
  const p = pedidoLinkCurtoML(
    "https://www.mercadolivre.com.br/fone-x/p/MLB123456?pdp_filters=item_id&matt_word=cumpadi&matt_tool=42424242&utm_source=x#foto"
  );
  assert.deepEqual(p, {
    produto: "https://www.mercadolivre.com.br/fone-x/p/MLB123456?pdp_filters=item_id",
    tag: "cumpadi",
    tool: "42424242",
  });
});

test("Pedido: sem etiqueta completa ou fora do ML nao pede link curto", () => {
  assert.equal(pedidoLinkCurtoML("https://www.mercadolivre.com.br/x/p/MLB1?matt_word=eu"), null);
  assert.equal(pedidoLinkCurtoML("https://www.amazon.com.br/dp/B0ABC12345?matt_word=eu&matt_tool=1"), null);
  assert.equal(pedidoLinkCurtoML("https://www.mercadolivre.com.br/social/eu?matt_word=eu&matt_tool=1"), null);
  assert.equal(pedidoLinkCurtoML("nao e link"), null);
});

test("Resposta: pega o short_url do primeiro link", () => {
  const corpo = JSON.stringify({ urls: [{ origin_url: "x", short_url: "https://mercadolivre.com/sec/2AbC9xY" }] });
  assert.equal(lerRespostaLinkCurtoML(corpo, { tag: "cumpadi", tool: "42" }), "https://mercadolivre.com/sec/2AbC9xY");
  assert.equal(
    lerRespostaLinkCurtoML(JSON.stringify({ urls: [{ short_url: "https://meli.la/1a2B3c" }] }), { tag: "a", tool: "1" }),
    "https://meli.la/1a2B3c"
  );
});

test("Resposta: recusa link de outra conta, link estranho ou erro", () => {
  const outra = JSON.stringify({
    urls: [{ short_url: "https://mercadolivre.com/sec/2AbC9xY", long_url: "https://www.mercadolivre.com.br/p/MLB1?matt_word=outro&matt_tool=9" }],
  });
  assert.equal(lerRespostaLinkCurtoML(outra, { tag: "cumpadi", tool: "42" }), "");
  assert.equal(lerRespostaLinkCurtoML(JSON.stringify({ urls: [{ short_url: "https://evil.com/sec/abc" }] }), { tag: "a", tool: "1" }), "");
  assert.equal(lerRespostaLinkCurtoML('{"message":"URL not allowed in affiliates program"}', { tag: "a", tool: "1" }), "");
  assert.equal(lerRespostaLinkCurtoML("<html>", { tag: "a", tool: "1" }), "");
  assert.equal(ehLinkCurtoML("https://mercadolivre.com/sec/2AbC9xY"), true);
});

test("Resposta real do Gerador de Links (dez/2026, link de produto.mercadolivre.com.br)", () => {
  const corpo = JSON.stringify({
    status: 200,
    urls: [
      {
        id: "1tJd1aW",
        created: true,
        tag: "eu",
        short_url: "https://meli.la/1tJd1aW",
        long_url: "https://www.mercadolivre.com.br/social/eu?matt_word=eu&matt_tool=45995142&forceInApp=true&ref=abc%2Bdef",
        type_url: "SOCIAL_PROFILE_ENCRYPTED",
        origin_url: "https://produto.mercadolivre.com.br/MLB-3676440389-polo-_JM",
      },
    ],
    total_items: 1,
    total_success: 1,
    total_error: 0,
  });
  assert.equal(lerRespostaLinkCurtoML(corpo, { tag: "eu", tool: "45995142" }), "https://meli.la/1tJd1aW");
  assert.equal(lerRespostaLinkCurtoML(corpo, { tag: "eu", tool: "111" }), "");
});

test("Pedido: aceita pagina de produto com varios vendedores (/up/MLBU...)", () => {
  const p = pedidoLinkCurtoML(
    "https://www.mercadolivre.com.br/ar-condicionado-inverter-9k/up/MLBU5532438816?pdp_filters=item_id%3AMLB7812619976&matt_event_ts=1&matt_word=eu&matt_tool=45995142#polycard_client=x&matt_tool_id=1"
  );
  assert.deepEqual(p, {
    produto: "https://www.mercadolivre.com.br/ar-condicionado-inverter-9k/up/MLBU5532438816?pdp_filters=item_id%3AMLB7812619976",
    tag: "eu",
    tool: "45995142",
  });
});
