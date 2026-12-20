// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { extrairTitulo } from "../src/lib/titulo-mensagem.ts";
import { extrairPrecos } from "../src/lib/preco.ts";

// Mensagens reais de um canal (chegam pela API v1): chamada em caixa alta, nome em negrito ou
// na linha de baixo e preco sem "R$".
const casos = [
  [
    '🥈50TONA ACESSÍVEL\n\n*Smart TV Rig Vizzion 50" 4K*\n\n~DE 2.299~ | *POR 1.949 em 10x*\n🟠CUPOM: *JSDNFIR*\n\nhttps://meli.la/2s3wUsr',
    'Smart TV Rig Vizzion 50" 4K', 1949, 2299,
  ],
  [
    "🥈MICRO-ONDAS GIGANTE DA ELECTROLUX\n\nMicro-ondas Electrolux 36L 127v\n\n🎟️Cupom: VWMELI\npor 531,00 no pix\nmeli.la/2wsm8vf",
    "Micro-ondas Electrolux 36L 127v", 531, null,
  ],
  [
    "🥈REFILZIN PRA DEIXAR SUAS ROUPAS BRILHANTES\n\n*Refil Brilhante Sabão Líquido Limpeza Total 900mL*\n\n~DE 13~ | *POR 7,99*\namzn.divulgador.link/x",
    "Refil Brilhante Sabão Líquido Limpeza Total 900mL", 7.99, 13,
  ],
  [
    "🥉QUERO VER PERDER E FICAR SEM MEIA AGORA\n\n*Kit 12 Pares Meia Soquete Cano Curto Algodão*\n\n~DE 30~ | *POR 22,89 (1,90 cada Par)*\nmeli.la/1DcCtfa",
    "Kit 12 Pares Meia Soquete Cano Curto Algodão", 22.89, 30,
  ],
  [
    "🥈MIIIIINSTURA\n\n*Lyor - Mini Mixer*\n\n*POR 10*\namzn.divulgador.link/no6wFBQs",
    "Lyor - Mini Mixer", 10, null,
  ],
  [
    "🥈SUA PELE TA PRECISANDO Q EU SEI\n\nHidratante - Creamy - Calming Cream - Gel-creme 40ml\n\npor 56,99 à vista\nmeli.la/2hJofpB",
    "Hidratante - Creamy - Calming Cream - Gel-creme 40ml", 56.99, null,
  ],
];

for (const [msg, titulo, preco, antigo] of casos) {
  test(`canal sem R$: ${titulo}`, () => {
    assert.equal(extrairTitulo(msg), titulo);
    const p = extrairPrecos(msg);
    assert.equal(p.preco, preco);
    assert.equal(p.precoAntigo, antigo);
  });
}

test("mensagem comum continua igual", () => {
  assert.equal(extrairTitulo("Fone Bluetooth JBL Tune 520BT\nDe R$ 299,90 por R$ 199,90\nhttps://amzn.to/x"), "Fone Bluetooth JBL Tune 520BT");
  assert.equal(extrairTitulo("SMART TV SAMSUNG 55 CRYSTAL\nR$ 2.499\nhttps://amzn.to/x"), "Smart tv samsung 55 crystal");
});

test("numero de medida ou parcela sem R$ nao vira preco", () => {
  assert.equal(extrairPrecos("Holofote 300w por 2 unidades").preco, 0);
  assert.equal(extrairPrecos("Kit com 3 peças").preco, 0);
});
