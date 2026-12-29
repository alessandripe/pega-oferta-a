// Quantas ofertas cabem numa rodada do WhatsApp. A espera entre envios protege o numero e vale para todos os grupos juntos:
// pedir mais do que cabe viraria um envio atras do outro, o dia inteiro.

/** Telegram e redes nao tem essa espera. */
const ehWhatsapp = (jid: string) => !/^(telegram|buffer):/.test(jid);

export interface Ritmo {
  jid: string;
  modo: string;
  ativo: boolean;
  por_ciclo: number;
  intervalo_envio_min: number;
}

/** O relogio dos envios bate a cada 20s: a espera de 45s, na pratica, da 60s. */
export const RELOGIO_DOS_ENVIOS = 20;

/** Segundos de verdade entre um envio e outro. 0 = sem espera. */
export const passoDoZap = (espera: number) => (espera > 0 ? (Math.floor(espera / RELOGIO_DOS_ENVIOS) + 1) * RELOGIO_DOS_ENVIOS : 0);

const cabem = (minutos: number, passo: number, ocupado = 0) => (passo ? Math.max(1, Math.floor((minutos * 60 * (1 - ocupado)) / passo + 1e-6)) : Infinity);

/** Quantas cabem na rodada deste grupo, contando o que os outros automaticos ja usam. */
function espaco(g: Ritmo, todos: Ritmo[], espera: number) {
  const passo = passoDoZap(espera);
  const sozinho = cabem(g.intervalo_envio_min, passo);
  if (g.modo !== "auto" || !passo) return { sozinho, junto: sozinho };
  const ocupado = todos
    .filter((o) => o.jid !== g.jid && o.ativo && o.modo === "auto" && ehWhatsapp(o.jid))
    .reduce((t, o) => t + ((o.por_ciclo <= cabem(o.intervalo_envio_min, passo) ? o.por_ciclo : 1) * passo) / (o.intervalo_envio_min * 60), 0);
  return { sozinho, junto: cabem(g.intervalo_envio_min, passo, ocupado) };
}

/** O que impede "tantas ofertas a cada tantos minutos", ou "". Uma por vez sempre vale. */
export function avisoDoRitmo(g: Ritmo, todos: Ritmo[], espera: number): string {
  if (!ehWhatsapp(g.jid) || g.por_ciclo <= 1) return "";
  const { sozinho, junto } = espaco(g, todos, espera);
  if (g.por_ciclo <= junto) return "";
  const m = g.intervalo_envio_min;
  const tempo = m === 1 ? "1 minuto" : `${m} minutos`;
  const quantas = junto === 1 ? "cabe só 1 oferta" : `cabem só ${junto} ofertas`;
  return `${g.por_ciclo <= sozinho ? "Com os outros grupos ligados, em" : "Em"} ${tempo} ${quantas}. Aumente os minutos ou diminua as ofertas por vez.`;
}

/** Quantas saem por rodada. O que nao cabe sai de uma em uma, ate a pessoa ajustar. */
export const porRodada = (g: Ritmo, todos: Ritmo[], espera: number) => (avisoDoRitmo(g, todos, espera) ? 1 : g.por_ciclo);
