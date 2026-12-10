# Ligar o OpenBot ao Cumpadi da Promo

Com isto, um agente do OpenBot (o app de agentes de IA em [openbot.run](https://openbot.run)) consegue usar o
sistema sozinho: ver as melhores ofertas, postar a partir de um link, montar o post do X e mandar
para os grupos. Ele passa pelas mesmas travas do painel: só link oficial de loja com a **sua** tag,
modo teste, limite por dia e horário de envio.

## O que o agente consegue fazer

| Ferramenta | O que faz |
| --- | --- |
| `ver_status` | Diz se o WhatsApp está conectado, se o modo teste está ligado e quantas ofertas estão esperando. |
| `listar_ofertas` | Lista as ofertas **novas** ou as **melhores** (maior desconto), já com o link de afiliado. Dá para filtrar por loja, palavra e últimas horas. |
| `postar_link` | Igual à aba **Postar link**: recebe o link do produto e monta a mensagem. `previa` só mostra, `salvar` guarda como aprovada, `postar` já manda. |
| `post_para_x` | Monta o post do X (até 280 caracteres) e devolve um link que abre o X com o texto pronto. **Grátis**, sem a API paga do X. |
| `aprovar_ou_descartar` | Aprova (vai para a fila do piloto automático) ou descarta uma oferta. |
| `disparar_oferta` | Manda uma oferta agora para os grupos (WhatsApp, Telegram, vitrine). |
| `listar_grupos` | Mostra os grupos do WhatsApp, para mandar só em alguns. |

## Antes de começar: o sistema precisa estar ligado

O agente só consegue usar o sistema quando ele está **ligado e com o endereço acessível**.

- **OpenBot no mesmo computador do sistema** (o seu PC): funciona com `http://localhost:3000`, mas só
  enquanto o PC estiver ligado e o `npm run tudo` aberto.
- **OpenBot em outro lugar** (VPS, celular, outro PC): o painel precisa de um endereço público,
  como um Cloudflare Tunnel, o Tailscale ou a VPS. Coloque esse endereço no arquivo `.env` em
  `NEXT_PUBLIC_APP_URL` (ou em `PEGA_HOSTS_PERMITIDOS`) e reinicie, senão o sistema recusa o acesso.

Para o agente trabalhar **24 horas**, o sistema também precisa ficar ligado 24 horas. Enquanto a VPS
não sai, o jeito é deixar o PC ligado. Quando a VPS estiver pronta, é só trocar o endereço.

## Passo 1: gerar a chave no painel

1. Abra o painel e vá em **Conexões**.
2. Na parte **API do Sistema & Tokens**, escreva o nome `OpenBot` e clique em **Gerar token de API**.
3. Vai aparecer a chave (começa com `po_live_`) e, embaixo, o **Endereço para colar no OpenBot**.
   Clique em **Copiar endereço**. Ele é parecido com:

   ```
   http://localhost:3000/api/v1/mcp?chave=po_live_xxxxxxxx
   ```

   Se o OpenBot não roda no seu PC, troque o `http://localhost:3000` pelo endereço público do painel.

> A chave aparece inteira uma vez só. Se perder, gere outra e apague a antiga em **Revogar**.
> O endereço contém a chave: não mande para ninguém.

## Passo 2: cadastrar no OpenBot

1. No OpenBot, abra **Marketplace → Apps** e clique em **Adicionar personalizado** (*Add custom*).
2. Em tipo/transporte, escolha **Streamable HTTP**.
3. Nome: `Cumpadi da Promo`.
4. URL: cole o endereço que você copiou no passo 1.
5. Salve. Não precisa fazer login (*Sign in*): a chave já vai no endereço.
   Se o OpenBot tiver um campo de **cabeçalho** (*header*), você pode usar o endereço sem
   `?chave=...` e colocar `Authorization` = `Bearer po_live_xxxxxxxx`.
6. O app aparece em **Meus Apps** (*My Apps*). Ative ele no agente que vai cuidar das ofertas.

Para testar, peça ao agente: **"Veja o status do Cumpadi da Promo."** Ele deve responder se o
WhatsApp está conectado e se o modo teste está ligado.

## Passo 3: dizer ao agente como trabalhar

Cole isto nas instruções do agente (ou mande como primeira mensagem) e ajuste do seu jeito:

```
Você cuida das ofertas do Cumpadi da Promo usando o app "Cumpadi da Promo".
- Comece sempre com ver_status. Se o modo teste estiver ligado, avise que nada sai de verdade.
- Para achar ofertas, use listar_ofertas com ordem "melhores". Só poste ofertas com pode_postar = true.
- Para um link que eu mandar, use postar_link com acao "previa", me mostre a mensagem e só use
  acao "postar" quando eu disser que pode.
- Nunca invente ou edite links: use sempre o link que o sistema devolve, ele já tem a minha tag.
- Para o X, use post_para_x e me mande o link "url" para eu clicar em Postar.
- No máximo 10 ofertas por dia nos grupos.
```

## Exemplos de pedidos

- "Quais são as 5 melhores ofertas de hoje do Mercado Livre?"
- "Posta essa: https://mercadolivre.com.br/..." (o agente mostra a prévia e pede o ok)
- "Aprova as 3 melhores ofertas de air fryer."
- "Monta o post do X da oferta de fone que você achou."
- "Manda essa oferta só no grupo Cumpadi Casa."

## Deixar no automático (rotina)

O OpenBot tem **Rotinas**: o agente faz uma tarefa sozinho no horário que você escolher. Exemplo:

> Todo dia às 9h, 13h e 19h: veja as 3 melhores ofertas novas das últimas 6 horas, descarte as que
> não forem boas e aprove as outras.

As aprovadas vão para a fila e o **Piloto Automático** (em Esteira & Fila) manda no ritmo dele.
Comece com o **modo teste ligado** e confira por uns dias antes de desligar.

## E o X?

O sistema não paga a API do X. A ferramenta `post_para_x` devolve um link que abre o X com o post
pronto, e falta só clicar em **Postar**. Você pode:

- receber o link do agente (no app, WhatsApp ou Telegram do OpenBot) e clicar você mesmo; ou
- deixar o agente abrir o link no **navegador dele** (o OpenBot tem um navegador próprio) com o
  X logado e clicar em Postar. Isso é automação no X: vá com calma (poucos posts por dia), porque
  o X pode limitar contas que postam muito rápido.

## Plano B: sem o conector MCP

Se o seu OpenBot não aceitar o app personalizado, o agente ainda pode usar a API direto (os agentes do
OpenBot rodam Claude Code, Codex etc., que sabem fazer chamadas na internet). Mande para o agente:

```
A API do Cumpadi da Promo está em http://localhost:3000 (troque se for outro endereço).
Mande o cabeçalho Authorization: Bearer po_live_xxxxxxxx em toda chamada.
A descrição completa das rotas está em http://localhost:3000/api/v1/openapi.json
```

O mesmo arquivo `openapi.json` serve para n8n, Make, GPTs do ChatGPT e outros apps que aceitam OpenAPI.

## Deu problema?

| Mensagem | O que fazer |
| --- | --- |
| `Token de API invalido ou ausente` | A chave está errada ou foi revogada. Gere outra e cadastre de novo. |
| `Endereco nao permitido` | O endereço público não está no `.env`. Coloque em `NEXT_PUBLIC_APP_URL` ou `PEGA_HOSTS_PERMITIDOS` e reinicie. |
| O agente diz que não conseguiu conectar | O sistema está desligado, o PC dormiu ou o endereço está errado. |
| `simulado` nos envios | O modo teste está ligado: nada saiu de verdade. Desligue em Esteira & Fila. |
| `Fora da janela de envio` | Passou do horário de envio configurado. É a trava funcionando. |

## Licença do OpenBot

O OpenBot é grátis para uso pessoal. Para uso comercial (e um canal de afiliado é um negócio), o
site deles pede a licença comercial. Vale conferir em [openbot.run](https://openbot.run).

## Para quem programa

- Conector MCP (Streamable HTTP, sem estado): `POST /api/v1/mcp`. Chave em `Authorization: Bearer`,
  `x-api-key` ou `?chave=` (só nesta rota). O `GET` responde 405 (sem canal de eventos).
- Rotas REST novas: `GET /api/v1/ofertas?ordem=melhores&status=nova&loja=&busca=&horas=&limite=`,
  `POST /api/v1/postar-link`, `POST /api/v1/ofertas/{id}/x`, `PATCH /api/v1/ofertas/{id}`.
- `GET /api/v1/openapi.json` é público (só descreve as rotas).
- As ferramentas chamam as mesmas funções da tela (`src/lib/acoes-agente.ts`).
