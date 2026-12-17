// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { lerPrecoDigitado, precoDasPartesML } from "../src/lib/preco.ts";

test("preco digitado na tela Postar link", () => {
  assert.equal(lerPrecoDigitado("1.299,90"), 1299.9);
  assert.equal(lerPrecoDigitado("199,9"), 199.9);
  assert.equal(lerPrecoDigitado("1299.90"), 1299.9);
  assert.equal(lerPrecoDigitado("1.299"), 1299);
  assert.equal(lerPrecoDigitado("R$ 49,99"), 49.99);
  assert.equal(lerPrecoDigitado(""), null);
  assert.equal(lerPrecoDigitado("abc"), null);
  assert.equal(lerPrecoDigitado(0), null);
  assert.equal(lerPrecoDigitado(89.5), 89.5);
});

test("preco da pagina do Mercado Livre (fracao + centavos)", () => {
  assert.equal(precoDasPartesML("1.299", "90"), 1299.9);
  assert.equal(precoDasPartesML("89", ""), 89);
  assert.equal(precoDasPartesML("2.499", "9"), 2499.9);
  assert.equal(precoDasPartesML("", "50"), 0);
});

import { ehTituloGenerico, fotoDigitada, tituloDoLink } from "../src/lib/titulo-link.ts";

test("titulo que e so o nome da loja nao vira nome do produto", () => {
  assert.equal(ehTituloGenerico("Mercado Libre"), true);
  assert.equal(ehTituloGenerico("Mercado Livre"), true);
  assert.equal(ehTituloGenerico("Mercado Livre Brasil"), true);
  assert.equal(ehTituloGenerico("Amazon.com.br"), true);
  assert.equal(ehTituloGenerico("Shopee Brasil | Ofertas incríveis. Melhores preços do mercado"), true);
  assert.equal(ehTituloGenerico(""), true);
  assert.equal(ehTituloGenerico("Perfume Manasik Lilac 100ml"), false);
  assert.equal(ehTituloGenerico("Opsis Relogio Digital"), false);
});

test("nome do produto tirado do link", () => {
  assert.equal(
    tituloDoLink(
      "https://www.mercadolivre.com.br/perfume-manasik-lilac-100ml-eau-de-parfum-feminino/p/MLB45450383?matt_word=mozylla&matt_tool=45995142"
    ),
    "Perfume Manasik Lilac 100ml Eau de Parfum Feminino"
  );
  assert.equal(
    tituloDoLink("https://produto.mercadolivre.com.br/MLB-1234567890-fone-bluetooth-jbl-tune-520bt-_JM"),
    "Fone Bluetooth Jbl Tune 520bt"
  );
  assert.equal(
    tituloDoLink("https://www.amazon.com.br/Echo-Dot-5a-geracao/dp/B09B8XVSDP?tag=x-20"),
    "Echo Dot 5a Geracao"
  );
  assert.equal(
    tituloDoLink("https://shopee.com.br/Kit-10-Cuecas-Boxer-Masculina-i.123456789.987654321?sp_atk=x"),
    "Kit 10 Cuecas Boxer Masculina"
  );
  assert.equal(tituloDoLink("https://shopee.com.br/product/123456/987654"), "");
  assert.equal(tituloDoLink("https://www.mercadolivre.com.br/p/MLB45450383"), "");
  assert.equal(tituloDoLink("https://www.amazon.com.br/dp/B09B8XVSDP"), "");
  assert.equal(tituloDoLink("nao e link"), "");
});

test("link de foto colado", () => {
  assert.equal(fotoDigitada("https://http2.mlstatic.com/D_NQ_NP_123-O.webp"), "https://http2.mlstatic.com/D_NQ_NP_123-O.webp");
  assert.equal(fotoDigitada("http://exemplo.com/a.jpg"), "");
  assert.equal(fotoDigitada("javascript:alert(1)"), "");
  assert.equal(fotoDigitada("  "), "");
  assert.equal(fotoDigitada(undefined), "");
});

import { idsMercadoLivre } from "../src/lib/titulo-link.ts";

test("IDs do Mercado Livre no link (para a API oficial)", () => {
  assert.deepEqual(
    idsMercadoLivre("https://www.mercadolivre.com.br/perfume-manasik/p/MLB45450383?matt_word=mozylla&matt_tool=45995142"),
    { produto: "MLB45450383", item: "" }
  );
  assert.deepEqual(
    idsMercadoLivre("https://www.mercadolivre.com.br/perfume/p/MLB45450383?pdp_filters=item_id:MLB111&wid=MLB4123456789"),
    { produto: "MLB45450383", item: "MLB4123456789" }
  );
  assert.deepEqual(
    idsMercadoLivre("https://produto.mercadolivre.com.br/MLB-1234567890-fone-bluetooth-_JM"),
    { produto: "", item: "MLB1234567890" }
  );
  assert.deepEqual(idsMercadoLivre("https://shopee.com.br/x-i.1.2"), { produto: "", item: "" });
});
