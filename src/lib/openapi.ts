/**
 * Descricao da API para agentes (OpenAPI 3.1). Serve para apps que cadastram ferramentas a partir
 * de um arquivo OpenAPI (GPTs, n8n, Make, Dify...). Fica em /api/v1/openapi.json e nao exige chave:
 * so descreve as rotas, nao tem dado nenhum.
 */

const erro = { $ref: "#/components/responses/Erro" };

export function specOpenApi(baseUrl: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Cumpadi da Promo - API do sistema de ofertas",
      version: "1.0.0",
      description:
        "Ferramentas para um agente de IA usar o sistema de ofertas: listar ofertas, postar a partir de um link, montar post do X e disparar nos grupos. Toda chamada leva a chave em Authorization: Bearer po_live_... (crie em Conexoes > API do Sistema & Tokens).",
    },
    servers: [{ url: baseUrl.replace(/\/+$/, "") }],
    security: [{ chave: [] }],
    paths: {
      "/api/v1/status": {
        get: {
          operationId: "verStatus",
          summary: "Status do sistema (WhatsApp, modo teste, ofertas pendentes)",
          responses: { "200": { description: "Status", content: { "application/json": { schema: { type: "object" } } } }, "401": erro },
        },
      },
      "/api/v1/ofertas": {
        get: {
          operationId: "listarOfertas",
          summary: "Lista ofertas com link de afiliado (novas ou melhores)",
          description: "Use ordem=melhores para maior desconto. So poste as que tiverem pode_postar = true.",
          parameters: [
            { name: "ordem", in: "query", schema: { type: "string", enum: ["novas", "melhores"], default: "novas" } },
            { name: "status", in: "query", schema: { type: "string", enum: ["nova", "aprovada", "enviada", "descartada", "todas"], default: "nova" } },
            { name: "loja", in: "query", schema: { type: "string" }, description: "mercadolivre, amazon, shopee, magalu..." },
            { name: "busca", in: "query", schema: { type: "string" }, description: "Palavra no titulo" },
            { name: "horas", in: "query", schema: { type: "number" }, description: "So das ultimas N horas" },
            { name: "limite", in: "query", schema: { type: "integer", minimum: 1, maximum: 50, default: 10 } },
          ],
          responses: {
            "200": {
              description: "Ofertas",
              content: {
                "application/json": {
                  schema: { type: "object", properties: { ofertas: { type: "array", items: { $ref: "#/components/schemas/Oferta" } } } },
                },
              },
            },
            "401": erro,
          },
        },
      },
      "/api/v1/postar-link": {
        post: {
          operationId: "postarLink",
          summary: "Postar a partir do link de um produto (igual a aba Postar link)",
          description: "acao previa (padrao) so mostra a mensagem; salvar grava como aprovada; postar grava e envia para WhatsApp, Telegram e vitrine. Faca a previa antes.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["link"],
                  properties: {
                    link: { type: "string", description: "Link do produto" },
                    acao: { type: "string", enum: ["previa", "salvar", "postar"], default: "previa" },
                    ajustes: {
                      type: "object",
                      properties: {
                        titulo: { type: "string" },
                        preco: { type: "number" },
                        preco_antigo: { type: "number" },
                        cupom: { type: "string" },
                      },
                    },
                    forcar_duplicada: { type: "boolean", default: false },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Previa, oferta salva ou enviada" }, "401": erro, "409": erro, "422": erro },
        },
      },
      "/api/v1/ofertas/{id}": {
        patch: {
          operationId: "mudarStatusOferta",
          summary: "Aprovar ou descartar uma oferta",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object", required: ["status"], properties: { status: { type: "string", enum: ["aprovada", "descartada", "nova"] } } },
              },
            },
          },
          responses: { "200": { description: "Status trocado" }, "401": erro, "404": erro },
        },
      },
      "/api/v1/ofertas/{id}/x": {
        post: {
          operationId: "postParaX",
          summary: "Texto do post do X e link que abre o X com ele pronto (gratis, sem API do X)",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": {
              description: "Post pronto",
              content: {
                "application/json": {
                  schema: { type: "object", properties: { texto: { type: "string" }, url: { type: "string", description: "Abra e clique em Postar" } } },
                },
              },
            },
            "401": erro,
            "404": erro,
            "422": erro,
          },
        },
      },
      "/api/v1/disparar": {
        post: {
          operationId: "dispararOferta",
          summary: "Enviar uma oferta agora (WhatsApp, Telegram, vitrine)",
          description: "Respeita o modo teste e as travas. Sem destinos, usa os de sempre; com destinos (ids de grupos), envia so para eles.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["oferta_id"],
                  properties: {
                    oferta_id: { type: "string" },
                    destinos: { type: "array", items: { type: "string" } },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Resultado do envio" }, "401": erro, "404": erro, "422": erro },
        },
      },
      "/api/v1/grupos": {
        get: {
          operationId: "listarGrupos",
          summary: "Numeros de WhatsApp conectados e seus grupos",
          responses: { "200": { description: "Grupos" }, "401": erro, "503": erro },
        },
      },
    },
    components: {
      securitySchemes: { chave: { type: "http", scheme: "bearer", description: "Chave po_live_... do painel" } },
      responses: {
        Erro: {
          description: "Erro (a mensagem explica o motivo)",
          content: { "application/json": { schema: { type: "object", properties: { erro: { type: "string" } } } } },
        },
      },
      schemas: {
        Oferta: {
          type: "object",
          properties: {
            id: { type: "string" },
            titulo: { type: "string" },
            loja: { type: "string" },
            preco: { type: "number" },
            preco_antigo: { type: ["number", "null"] },
            desconto_pct: { type: ["number", "null"] },
            cupom: { type: "string" },
            link: { type: "string", description: "Link com a tag de afiliado" },
            imagem: { type: "string" },
            status: { type: "string" },
            cliques: { type: "integer" },
            criada_em: { type: "string" },
            enviada_em: { type: ["string", "null"] },
            pode_postar: { type: "boolean" },
            motivo_bloqueio: { type: ["string", "null"] },
          },
        },
      },
    },
  };
}
