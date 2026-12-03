# Dolphin C2APT Framework

<p align="center">
  <img src="assets/dolphin-logo.png" alt="Logo Dolphin C2APT Framework — golfinho com nós conectados" width="180">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@dolphin-lofy-framework/c2-apt-framework"><img src="https://img.shields.io/npm/v/%40dolphin-lofy-framework%2Fc2-apt-framework?logo=npm&logoColor=white" alt="Versão publicada no npm"></a>
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522.12.0-339933?logo=node.js&logoColor=white" alt="Requer Node.js 22.12.0 ou superior">
  <img src="https://img.shields.io/badge/TypeScript-6.0.3-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Discord.js-14.27.0-5865F2?logo=discord&logoColor=white" alt="Discord.js 14">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="Licença MIT">
</p>

**Um framework TypeScript para criar bots oficiais e autorizados do Discord.** O Dolphin fornece uma base para conectar o cliente, registrar handlers e organizar módulos. Você define os comandos, as respostas e as regras do seu bot.

> **Versão publicada:** `@dolphin-lofy-framework/c2-apt-framework@1.1.1` no npm. Este repositório documenta a mesma linha de código. O pacote principal requer Node.js `>=22.12.0` e usa `discord.js@14.27.0`.

## O que é — e o que não é

O Dolphin é uma biblioteca que sua aplicação importa. Ele ajuda a iniciar e encerrar o cliente Discord e encaminha eventos para comandos e handlers que você registrou. Sua aplicação decide o que cada comando faz, quais permissões usar e como integrar seus próprios dados e serviços.

O framework **não é um bot pronto**. Instalar o pacote não cria comandos `/ping`, `/ajuda` ou qualquer outro comando automaticamente. Um comando só existe quando o desenvolvedor o define e, se necessário, registra no Discord. O Dolphin também não hospeda seu bot.

O projeto é destinado a aplicações de bot oficiais e autorizadas do Discord. Não oferece suporte a selfbots, tokens de usuário ou automação de contas pessoais.

## Recursos

- Fachada `Dolphin` para ciclo de vida do cliente Discord e encaminhamento de eventos.
- Registro pela aplicação de comandos slash, menus de contexto de usuário/mensagem e comandos prefixados opcionais.
- Roteamento de botões, menus de seleção e modais por handlers e `customId` definidos pelo desenvolvedor.
- Builders para embeds, botões, action rows, modais e Components V2.
- APIs iniciais de moderação e tickets, com verificações locais de permissões e hierarquia.
- API de comércio com provedor de checkout injetável e verificação HMAC de webhooks; nenhum gateway de pagamento vem integrado.
- Interfaces de adapters SQL para SQLite, MySQL e PostgreSQL, além de cache em memória e integração Redis por interface fornecida pela aplicação.
- Gerenciador de plugins e utilitários reutilizáveis.

Esses recursos são bibliotecas e pontos de integração, não serviços hospedados ou configurações prontas para o seu servidor.

## Instalação

A versão `1.1.1` está publicada no registro npm. Instale-a diretamente no projeto do seu bot — não é necessário baixar nem extrair um `.tgz`:

```bash
npm install @dolphin-lofy-framework/c2-apt-framework@1.1.1
```

Para instalar a versão `latest` publicada:

```bash
npm install @dolphin-lofy-framework/c2-apt-framework
```

Confira a página do [pacote no npm](https://www.npmjs.com/package/@dolphin-lofy-framework/c2-apt-framework).

## Primeiro comando definido pela aplicação

O exemplo cria `/consultar-pedido` no código de quem usa o framework. O nome, a descrição e a lógica são definidos pelo desenvolvedor — não vêm embutidos no Dolphin.

Configure `DISCORD_TOKEN` e `DISCORD_DEV_GUILD_ID` no ambiente antes de executar. Mantenha o token fora do código versionado.

```ts
import { Dolphin } from '@dolphin-lofy-framework/c2-apt-framework';

const token = process.env.DISCORD_TOKEN;
const guildId = process.env.DISCORD_DEV_GUILD_ID;

if (!token || !guildId) {
  throw new Error('Configure DISCORD_TOKEN e DISCORD_DEV_GUILD_ID.');
}

const dolphin = new Dolphin({
  token,
  commandDeployment: { guildId }
});

dolphin.commands.create({
  name: 'consultar-pedido',
  description: 'Consulta o estado de um pedido',
  execute: async (context) => {
    await context.reply('Implemente aqui a consulta ao seu sistema de pedidos.');
  }
});

await dolphin.start();
```

Registre comandos e handlers antes de `start()`. O deployment é desativado por padrão. `commandDeployment: { guildId }` direciona os comandos para uma guild de desenvolvimento; `commandDeployment: {}` solicita registro global. O método usado é `commands.set()`, que substitui a lista no escopo escolhido. Revise os comandos antes de habilitar deployment global.

## Botões, selects e modais

Para uma interação de botão, a aplicação registra o handler e envia o componente. O `customId` precisa corresponder nos dois lugares:

```ts
import { ActionRow, Dolphin } from '@dolphin-lofy-framework/c2-apt-framework';

const dolphin = new Dolphin({ token: process.env.DISCORD_TOKEN });

dolphin.components.registerButton('pedido:confirmar', async (interaction) => {
  await interaction.reply({ content: 'Confirmação recebida.', ephemeral: true });
});

dolphin.commands.create({
  name: 'mostrar-confirmacao',
  description: 'Mostra um botão de confirmação',
  execute: async (context) => {
    const row = new ActionRow().addButton({
      id: 'pedido:confirmar',
      label: 'Confirmar',
      style: 'success'
    });
    await context.reply({ content: 'Escolha uma ação:', components: [row] });
  }
});
```

A aplicação cria e envia o botão; o framework encaminha a interação ao handler correspondente. Use o mesmo padrão para `registerSelect()` e `registerModal()`.

## Módulos e limites importantes

`ModerationService` oferece operações iniciais de moderação e verificações locais de permissões e hierarquia. A configuração de cargos, permissões, intents e políticas do servidor continua sendo responsabilidade da aplicação.

`TicketService` e o módulo de comércio usam repositórios em memória por padrão. Esses dados não sobrevivem ao reinício do processo e não são compartilhados entre instâncias. Para persistência durável, implemente os contratos de repositório com transações e controles de concorrência adequados.

Os adapters SQL oferecem superfícies de consulta e transação, mas não criam schema, migrations ou repositórios de domínio. A aplicação instala e configura os drivers. O `RedisCache` recebe uma interface de cliente fornecida pela aplicação; não instala nem configura um servidor Redis.

`CommerceService` não inclui gateway específico, endpoint HTTP ou processamento de cartão. Valide a assinatura HMAC do corpo bruto do webhook antes de processar eventos. Plugins executam no mesmo processo do bot: `PluginManager` não é uma sandbox.

## Componentes V2

Components V2 é um formato de mensagem do Discord que requer `discord.js` v14. Use `MessageFlags.IsComponentsV2` e não misture esse payload com embeds ou componentes tradicionais na mesma mensagem.

```ts
import { ComponentsV2 } from '@dolphin-lofy-framework/c2-apt-framework';
import { MessageFlags } from 'discord.js';

const panel = new ComponentsV2()
  .addText('Painel do bot')
  .addDivider()
  .addText('Conteúdo definido pela sua aplicação');

await interaction.reply({
  components: [panel],
  flags: MessageFlags.IsComponentsV2
});
```

## Adapter legado discord.js v13

O subpacote `packages/discordjs-v13-adapter` é uma distribuição separada de baixo nível para discord.js `13.16.0`. Ele não inclui a fachada `Dolphin` nem oferece paridade com os comandos, Components V2 e módulos do runtime v14. A versão 13 é legada; prefira o pacote principal v14 para projetos novos.

## Requisitos e verificação da fonte

- Node.js `>=22.12.0`.
- Para reconstruir e testar a árvore de desenvolvimento: pnpm `11.25.0`.
- Uma aplicação de bot criada no Discord Developer Portal e um token mantido em segredo.

Na raiz do repositório:

```bash
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm run docs
```

Os testes automatizados usam clientes simulados; não fazem login real no Discord, deployment real de comandos, conexão a banco/Redis ou chamada a gateway de pagamento. Para testar integrações, use uma guild controlada e serviços de sandbox.

## Por onde aprender

1. [Guia de aprendizagem](docs/discord/GUIA_DE_APRENDIZADO.md): trilha do primeiro projeto aos módulos avançados.
2. [Arquitetura](docs/architecture.md): estrutura interna e responsabilidades.
3. [Plano de implementação](IMPLEMENTATION_PLAN.md): recursos presentes e limites conhecidos.
4. [Dependências](DEPENDENCIES.md): reconstrução da fonte e drivers opcionais.
5. [Segurança](SECURITY.md): credenciais, testes permitidos e reporte de vulnerabilidades.
6. [Release e downloads](RELEASE_AND_DOWNLOAD.md): pacote npm e fonte do GitHub.
7. [Plano de apresentação no Discord](PLANO_DE_APRESENTACAO.md): roteiro e organização sugerida.

Veja também o [changelog](CHANGELOG.md), o [código de conduta](CODE_OF_CONDUCT.md) e as [orientações de contribuição](CONTRIBUTING.md).

## Documentação do produto

- [Pacote no npm](https://www.npmjs.com/package/@dolphin-lofy-framework/c2-apt-framework)
- [Registro npm em JSON](https://registry.npmjs.org/@dolphin-lofy-framework%2Fc2-apt-framework)
- [Licença MIT](LICENSE)

---

<p align="center">Dolphin C2APT Framework — estrutura para o seu bot, lógica definida por você.</p>
