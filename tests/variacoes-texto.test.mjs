// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ABERTURAS_MSG,
  FECHOS_MSG,
  blocoCupom,
  blocoPreco,
  escolher,
  sortearOpcoesDoModelo,
} from "../src/lib/variacoes-texto.ts";

const preco = { de: "R$ 299,00", por: "R$ 179,90", pct: " (-40%)", temAntigo: true, temPreco: true };

test("Sem sorteio sai o texto de sempre (previa nao muda)", () => {
  assert.equal(blocoPreco(preco), "De ~R$ 299,00~ por *R$ 179,90* (-40%)");
  assert.equal(blocoPreco({ ...preco, temAntigo: false }), "Por *R$ 179,90*");
  assert.equal(blocoCupom("JBL15"), "🏷️ Cupom: `JBL15`");
  assert.equal(sortearOpcoesDoModelo("{Corre|Voa} *{{titulo}}*"), "Corre *{{titulo}}*");
});

test("Com sorteio o preco muda de texto mas sempre traz os valores", () => {
  const vistos = new Set();
  for (let i = 0; i < 200; i++) {
    const t = blocoPreco(preco, Math.random);
    vistos.add(t);
    assert.ok(t.includes("~R$ 299,00~") && t.includes("*R$ 179,90*") && t.includes("(-40%)"), t);
  }
  assert.ok(vistos.size >= 4, `poucas versoes: ${vistos.size}`);
});

test("Cupom e preco vazios continuam vazios (a linha some)", () => {
  assert.equal(blocoCupom("", Math.random), "");
  assert.equal(blocoPreco({ ...preco, temAntigo: false, temPreco: false }, Math.random), "");
  for (let i = 0; i < 50; i++) assert.match(blocoCupom("X10", Math.random), /`X10`/);
});

test("Opcoes {a|b|c} do modelo: sorteia uma e nao mexe nas variaveis", () => {
  const modelo = "{Corre|Voa|Aproveita}!\n*{{titulo}}*\n{{link}}";
  const vistos = new Set();
  for (let i = 0; i < 100; i++) {
    const t = sortearOpcoesDoModelo(modelo, Math.random);
    vistos.add(t.split("\n")[0]);
    assert.ok(t.endsWith("*{{titulo}}*\n{{link}}"), t);
  }
  assert.deepEqual([...vistos].sort(), ["Aproveita!", "Corre!", "Voa!"]);
});

test("Abertura e fecho: sorteio dentro da lista, sem sorteio a primeira", () => {
  assert.equal(escolher(ABERTURAS_MSG), ABERTURAS_MSG[0]);
  assert.equal(escolher(FECHOS_MSG, () => 0.9999), FECHOS_MSG.at(-1));
  assert.equal(escolher(FECHOS_MSG, () => 0), FECHOS_MSG[0]);
});
