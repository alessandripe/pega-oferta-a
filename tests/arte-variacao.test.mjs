// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { LAYOUTS_ARTE, PALETAS, PALETA_MINHA, sortearVariacao } from "../src/lib/arte-variacao.ts";

const base = { layout: "vitrine", tema: "claro", cor: "#b45309", variar_layout: false, variar_cores: false, paletas: PALETAS.map((p) => p.id), tem_mascote: true };

test("sem variacao: sempre o modelo e a cor escolhidos (arte antiga igual)", () => {
  for (let i = 0; i < 20; i++) {
    const v = sortearVariacao(base);
    assert.equal(v.layout, "vitrine");
    assert.equal(v.paleta.id, PALETA_MINHA);
    assert.equal(v.paleta.destaque, "#b45309");
  }
});

test("com variacao: nao repete o modelo nem a paleta do post anterior", () => {
  const o = { ...base, variar_layout: true, variar_cores: true };
  let anterior;
  for (let i = 0; i < 200; i++) {
    const v = sortearVariacao(o, anterior);
    if (anterior) {
      assert.notEqual(v.layout, anterior.layout);
      assert.notEqual(v.paleta.id, anterior.paleta);
    }
    anterior = { layout: v.layout, paleta: v.paleta.id };
  }
});

test("com variacao: usa todos os modelos e todas as paletas marcadas", () => {
  const o = { ...base, variar_layout: true, variar_cores: true };
  const layouts = new Set();
  const paletas = new Set();
  for (let i = 0; i < 500; i++) {
    const v = sortearVariacao(o);
    layouts.add(v.layout);
    paletas.add(v.paleta.id);
  }
  assert.deepEqual([...layouts].sort(), [...LAYOUTS_ARTE].sort());
  assert.equal(paletas.size, PALETAS.length);
});

test("sem mascote o modelo compadre nao entra no sorteio", () => {
  const o = { ...base, variar_layout: true, tem_mascote: false };
  for (let i = 0; i < 300; i++) assert.notEqual(sortearVariacao(o).layout, "compadre");
});

test("so sorteia entre as paletas marcadas", () => {
  const o = { ...base, variar_cores: true, paletas: ["verde", PALETA_MINHA] };
  for (let i = 0; i < 100; i++) assert.ok(["verde", PALETA_MINHA].includes(sortearVariacao(o).paleta.id));
});
