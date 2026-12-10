/**
 * Conector MCP (Model Context Protocol) do sistema, para agentes de IA (OpenBot, Claude, Cursor...).
 * Transporte "Streamable HTTP" sem estado: cada POST traz uma mensagem JSON-RPC e a resposta
 * volta em JSON. Nao depende de biblioteca: o protocolo aqui e pequeno.
 *
 * Este arquivo so conhece o protocolo e a lista de ferramentas. Quem executa cada ferramenta
 * e passado de fora (ver src/app/api/v1/mcp/route.ts), o que deixa testar sem banco.
 */

export const VERSOES_MCP = ["2025-06-18", "2025-03-26", "2024-11-05"];
export const NOME_SERVIDOR = "cumpadi-da-promo";

export interface Ferramenta {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
}

/** Resultado de uma ferramenta: dados para a IA e se deu erro. */
export interface ResultadoFerramenta {
  dados: unknown;
  erro?: boolean;
  /** Frase curta que vai antes dos dados (ex.: o que fazer com o link do X). */
  dica?: string;
}

export type Executor = (args: Record<string, unknown>) => Promise<ResultadoFerramenta>;

export const FERRAMENTAS: Ferramenta[] = [
  {
    name: "ver_status",
    title: "Ver status do sistema",
    description:
      "Mostra se o sistema esta funcionando: WhatsApp conectado, modo teste ligado ou nao (no modo teste nada sai de verdade), quantas ofertas novas e aprovadas existem e como esta o piloto automatico. Use antes de postar.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "listar_ofertas",
    title: "Listar ofertas",
    description:
      "Lista as ofertas que o sistema coletou, ja com o link de afiliado. Use ordem 'melhores' para as de maior desconto e 'novas' para as que chegaram por ultimo. Cada oferta traz 'pode_postar' (link oficial de loja com a tag do dono); so poste as que tiverem pode_postar = true.",
    inputSchema: {
      type: "object",
      properties: {
        ordem: { type: "string", enum: ["novas", "melhores"], description: "novas (padrao) ou melhores (maior desconto)" },
        status: {
          type: "string",
          enum: ["nova", "aprovada", "enviada", "descartada", "todas"],
          description: "nova (padrao) = ainda nao revisada; aprovada = na fila; enviada = ja postada",
        },
        loja: { type: "string", description: "Filtra pela loja, ex.: mercadolivre, amazon, shopee, magalu" },
        busca: { type: "string", description: "Palavra no titulo, ex.: air fryer" },
        ultimas_horas: { type: "number", description: "So as que chegaram nas ultimas N horas" },
        limite: { type: "number", description: "Quantas trazer (1 a 50, padrao 10)" },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "postar_link",
    title: "Postar a partir de um link",
    description:
      "Igual a aba 'Postar link': recebe o link de um produto (Mercado Livre, Amazon, Shopee, Magalu, AliExpress), troca pela tag de afiliado e monta a mensagem. acao 'previa' (padrao) so mostra a mensagem, sem gravar nada. 'salvar' grava a oferta como aprovada (bom para depois gerar o post do X). 'postar' grava e envia na hora para os grupos do WhatsApp, Telegram e vitrine. Sempre faca a previa antes de postar.",
    inputSchema: {
      type: "object",
      properties: {
        link: { type: "string", description: "Link do produto (pode ser link curto ou texto com o link)" },
        acao: { type: "string", enum: ["previa", "salvar", "postar"], description: "previa (padrao), salvar ou postar" },
        titulo: { type: "string", description: "Opcional: troca o titulo da oferta" },
        preco: { type: "number", description: "Opcional: corrige o preco (em reais)" },
        preco_antigo: { type: "number", description: "Opcional: preco 'de' (em reais)" },
        cupom: { type: "string", description: "Opcional: cupom de desconto" },
        forcar_repetida: { type: "boolean", description: "Posta mesmo se a oferta ja foi postada ha pouco" },
      },
      required: ["link"],
      additionalProperties: false,
    },
    annotations: { destructiveHint: false, openWorldHint: true },
  },
  {
    name: "post_para_x",
    title: "Montar post para o X (Twitter)",
    description:
      "Monta o texto de uma oferta para o X (ate 280 caracteres, com o link de afiliado) e devolve um link 'url' que abre o X com o post pronto. Nao publica sozinho e nao usa a API paga do X: alguem (ou o navegador do agente, ja logado no X) precisa abrir o link e clicar em Postar.",
    inputSchema: {
      type: "object",
      properties: { oferta_id: { type: "string", description: "id da oferta (vem de listar_ofertas ou postar_link)" } },
      required: ["oferta_id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "aprovar_ou_descartar",
    title: "Aprovar ou descartar oferta",
    description:
      "Muda o status de uma oferta. 'aprovada' coloca na fila (o piloto automatico envia no horario dele, se estiver ligado). 'descartada' tira da lista. 'nova' volta para revisao.",
    inputSchema: {
      type: "object",
      properties: {
        oferta_id: { type: "string" },
        status: { type: "string", enum: ["aprovada", "descartada", "nova"] },
      },
      required: ["oferta_id", "status"],
      additionalProperties: false,
    },
    annotations: { idempotentHint: true },
  },
  {
    name: "disparar_oferta",
    title: "Disparar oferta agora",
    description:
      "Envia uma oferta que ja esta no sistema para os grupos agora (WhatsApp, Telegram, vitrine), respeitando o modo teste e as travas (limite por dia, horario). Sem 'grupos', usa os destinos de sempre. Com 'grupos' (ids de listar_grupos), envia so para eles.",
    inputSchema: {
      type: "object",
      properties: {
        oferta_id: { type: "string" },
        grupos: { type: "array", items: { type: "string" }, description: "Opcional: ids dos grupos do WhatsApp" },
      },
      required: ["oferta_id"],
      additionalProperties: false,
    },
    annotations: { destructiveHint: false, openWorldHint: true },
  },
  {
    name: "listar_grupos",
    title: "Listar grupos do WhatsApp",
    description: "Lista os numeros de WhatsApp conectados e os grupos em que eles estao (id e nome), para usar em disparar_oferta.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
];

export const INSTRUCOES_SERVIDOR =
  "Sistema de ofertas do Cumpadi da Promo (afiliado Mercado Livre, Amazon, Shopee, Magalu). " +
  "Fluxo sugerido: ver_status -> listar_ofertas (ordem melhores) -> postar_link com acao previa -> postar ou disparar_oferta. " +
  "No X, use post_para_x e abra o link devolvido. Nunca invente link: use sempre o link que o sistema devolve, que ja tem a tag de afiliado.";

interface MensagemRpc {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function resposta(id: MensagemRpc["id"], result: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function falha(id: MensagemRpc["id"], code: number, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function textoDoResultado(r: ResultadoFerramenta): string {
  const dados = typeof r.dados === "string" ? r.dados : JSON.stringify(r.dados, null, 2);
  return r.dica ? `${r.dica}\n\n${dados}` : dados;
}

/**
 * Responde uma mensagem JSON-RPC. Devolve null para notificacoes (sem id), que nao tem resposta.
 */
export async function responderMcp(
  msg: MensagemRpc,
  executores: Record<string, Executor>
): Promise<Record<string, unknown> | null> {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return falha(msg?.id, -32600, "Pedido invalido.");
  }
  const ehNotificacao = msg.id === undefined || msg.id === null;
  if (ehNotificacao) return null;

  switch (msg.method) {
    case "initialize": {
      const pedida = String(msg.params?.protocolVersion || "");
      return resposta(msg.id, {
        protocolVersion: VERSOES_MCP.includes(pedida) ? pedida : VERSOES_MCP[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: NOME_SERVIDOR, title: "Cumpadi da Promo", version: "1.0.0" },
        instructions: INSTRUCOES_SERVIDOR,
      });
    }
    case "ping":
      return resposta(msg.id, {});
    case "tools/list":
      return resposta(msg.id, { tools: FERRAMENTAS.filter((f) => executores[f.name]) });
    case "tools/call": {
      const nome = String(msg.params?.name || "");
      const executor = executores[nome];
      if (!executor) return falha(msg.id, -32602, `Ferramenta desconhecida: ${nome}`);
      const args = (msg.params?.arguments && typeof msg.params.arguments === "object"
        ? msg.params.arguments
        : {}) as Record<string, unknown>;
      try {
        const r = await executor(args);
        return resposta(msg.id, {
          content: [{ type: "text", text: textoDoResultado(r) }],
          ...(r.dados && typeof r.dados === "object" && !Array.isArray(r.dados)
            ? { structuredContent: r.dados }
            : {}),
          isError: Boolean(r.erro),
        });
      } catch (err) {
        return resposta(msg.id, {
          content: [{ type: "text", text: `Erro: ${err instanceof Error ? err.message : "falha inesperada"}` }],
          isError: true,
        });
      }
    }
    case "resources/list":
      return resposta(msg.id, { resources: [] });
    case "prompts/list":
      return resposta(msg.id, { prompts: [] });
    default:
      return falha(msg.id, -32601, `Metodo nao suportado: ${msg.method}`);
  }
}
