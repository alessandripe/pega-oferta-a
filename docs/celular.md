# Usar o painel no celular (app Android)

O painel pode ser instalado no Android como um app, com ícone na tela inicial, sem Play Store.
Ele continua rodando no seu computador: o celular só abre o painel de longe. Por isso o
computador precisa ficar **ligado e com o sistema aberto** (atalho da área de trabalho).

Para o celular alcançar o computador fora de casa, e para o Android aceitar instalar o app,
o painel precisa de um endereço com cadeado (https). Há dois jeitos gratuitos:

## Opção 1 (recomendada): Cloudflare Tunnel com o seu domínio

Você fica com um endereço fixo, por exemplo `https://painel.cumpadidapromo.com.br`, que
funciona de qualquer lugar e para qualquer pessoa que você adicionar, sem instalar nada no celular.
O túnel é gratuito. O único custo é o domínio `.com.br` (cerca de R$ 40 por ano no Registro.br).

1. Registre o domínio no Registro.br.
2. Crie uma conta grátis na Cloudflare, adicione o domínio e troque os "servidores DNS" no
   Registro.br pelos dois que a Cloudflare mostrar (leva de minutos a algumas horas).
3. No painel da Cloudflare: **Zero Trust > Networks > Tunnels > Create a tunnel** (tipo Cloudflared).
   Dê o nome `pega-oferta`, escolha **Windows** e rode no computador o comando que ela mostra
   (ele instala o túnel como serviço e liga sozinho com o Windows).
4. Em **Public Hostname**, crie: subdomínio `painel`, domínio `cumpadidapromo.com.br`,
   tipo `HTTP`, URL `localhost:3000`.
5. Na pasta do sistema, crie ou edite o arquivo `.env` e coloque:
   ```
   PEGA_HOSTS_PERMITIDOS=painel.cumpadidapromo.com.br
   ```
   Feche e abra o sistema de novo.
6. No celular, abra `https://painel.cumpadidapromo.com.br` no Chrome, entre e toque em
   **⋮ > Instalar app**.

O painel fica na internet, protegido pelo login (e-mail e senha, com trava depois de 8 senhas erradas).
Use uma senha forte.

## Opção 2: Tailscale (sem domínio)

Cria uma rede particular entre o seu computador e os celulares. Ninguém de fora enxerga o painel.
É grátis para uso pessoal (até 6 pessoas). A desvantagem é que cada pessoa precisa instalar o app
Tailscale no celular e você precisa convidá-la.

1. Instale o Tailscale no computador (tailscale.com/download) e entre com sua conta Google.
2. No site do Tailscale, em **DNS**, ative **MagicDNS** e **HTTPS Certificates**.
3. No computador, abra o Prompt de Comando e rode:
   ```
   tailscale serve --bg 3000
   ```
   Ele mostra um endereço como `https://meu-pc.algumacoisa.ts.net`.
4. No `.env` da pasta do sistema, coloque esse endereço (sem `https://`):
   ```
   PEGA_HOSTS_PERMITIDOS=meu-pc.algumacoisa.ts.net
   ```
   Feche e abra o sistema de novo.
5. Instale o Tailscale no celular, entre com a mesma conta, abra o endereço no Chrome e toque em
   **⋮ > Instalar app**.

## Quando o computador não puder ficar ligado

Aí o caminho é colocar o sistema num servidor na nuvem (VPS), de R$ 30 a 50 por mês. O app do
celular continua o mesmo, só muda o endereço.

## Adicionar outra pessoa

Em **Conta > Pessoas com acesso**, a conta dona coloca nome, e-mail e uma senha e toca em
**Dar acesso**. A pessoa entra com esses dados no PC ou no celular e pode trocar a senha depois.
Ela opera o painel normalmente, mas não adiciona ou remove pessoas e não pode resetar o sistema.
Para tirar o acesso, toque em **Remover**: a pessoa sai na hora, em todos os aparelhos.
