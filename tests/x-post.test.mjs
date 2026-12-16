// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { tamanhoNoX, textoPostX } from "../src/lib/x-post.ts";

const base = {
  titulo: "Fone de Ouvido Bluetooth JBL Tune 520BT",
  preco: 199.9,
  preco_antigo: 349.9,
  desconto_pct: 43,
  cupom: "CUMPADI10",
  url_afiliado: "https://meli.la/abc123",
};

function sorteioFixo(seq) {
  let i = 0;
  return () => seq[i++ % seq.length];
}

test("X: sai texto diferente conforme o sorteio", () => {
  const textos = new Set();
  for (let a = 0; a < 10; a++) textos.add(textoPostX(base, sorteioFixo([a / 10, 0.5, 0.3, 0.6])));
  assert.ok(textos.size >= 8, `poucas variacoes: ${textos.size}`);
});

test("X: toda versao tem titulo, precos, desconto, cupom e link, e cabe em 280", () => {
  for (let i = 0; i < 300; i++) {
    const t = textoPostX(base);
    assert.ok(t.includes("JBL Tune 520BT"), t);
    assert.ok(t.includes("R$ 199,90") || t.includes("R$ 199,90"), t);
    assert.ok(t.includes("349,90"), t);
    assert.ok(t.includes("-43%"), t);
    assert.ok(t.includes("CUMPADI10"), t);
    assert.ok(t.trim().endsWith("https://meli.la/abc123"), t);
    assert.ok(tamanhoNoX(t) <= 280, t);
  }
});

test("X: sem preco antigo nem cupom nao aparece 'De' nem 'cupom'", () => {
  const o = { ...base, preco_antigo: null, desconto_pct: null, cupom: "" };
  for (let i = 0; i < 100; i++) {
    const t = textoPostX(o);
    assert.ok(!/cupom/i.test(t), t);
    assert.ok(t.includes("199,90"), t);
    assert.ok(!t.includes("undefined") && !t.includes("{"), t);
  }
});

test("X: titulo enorme e cortado com reticencias e o link continua no fim", () => {
  const o = { ...base, titulo: "Kit Super Completo ".repeat(30) };
  for (let i = 0; i < 100; i++) {
    const t = textoPostX(o);
    assert.ok(tamanhoNoX(t) <= 280, `${tamanhoNoX(t)}: ${t}`);
    assert.ok(t.includes("…"), t);
    assert.ok(t.trim().endsWith("https://meli.la/abc123"), t);
    assert.ok(t.includes("CUMPADI10"), t);
  }
});
