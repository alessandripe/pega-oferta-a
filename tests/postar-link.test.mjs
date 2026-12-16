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
