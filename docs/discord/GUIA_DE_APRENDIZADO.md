# Guia de Aprendizagem — Dolphin C2APT Framework

Este guia organiza o estudo do Dolphin para quem está começando. O objetivo é aprender a construir **um bot próprio** com as APIs do framework, não instalar um bot pronto.

> Os nomes e comportamentos dos comandos nos exemplos são definidos pelo código do desenvolvedor. O Dolphin não registra `/ping`, `/ajuda` ou outros comandos automaticamente.

## Antes de começar

Você precisa de noções básicas de JavaScript/TypeScript, Node.js `>=22.12.0`, npm e uma aplicação de bot criada no Discord Developer Portal. Nunca compartilhe o token. Faça os primeiros testes numa guild controlada.

Instale a versão publicada diretamente pelo npm:

```bash
npm install @dolphin-lofy-framework/c2-apt-framework@1.1.1
```

## Trilha sugerida

### Etapa 1 — Entenda o papel do framework

Leia o [README](../../README.md) e separe três responsabilidades:

1. O framework cria e gerencia o cliente e oferece mecanismos de registro e roteamento.
2. Seu código define comandos, botões, permissões e o comportamento de cada handler.
3. O Developer Portal e seu ambiente cuidam da aplicação, intents, token e execução do processo.

### Etapa 2 — Prepare as credenciais com segurança

Crie a aplicação e o bot no Developer Portal. Armazene o token numa variável de ambiente ou num cofre de segredos. Não o inclua em arquivos versionados nem em screenshots.

Para desenvolvimento, habilite deployment apenas numa guild de teste. O deployment é opt-in. Confira permissões e escopos da aplicação no Discord.

### Etapa 3 — Registre um comando seu

A aplicação define comandos usando `dolphin.commands.create()`. Exemplo:

```ts
import { Dolphin } from '@dolphin-lofy-framework/c2-apt-framework';

const token = process.env.DISCORD_TOKEN;
const guildId = process.env.DISCORD_DEV_GUILD_ID;
if (!token || !guildId) throw new Error('Configure token e guild de teste.');

const dolphin = new Dolphin({
  token,
  commandDeployment: { guildId }
});

dolphin.commands.create({
  name: 'meu-primeiro-comando',
  description: 'Uma ação criada pela minha aplicação',
  execute: async (context) => {
    await context.reply('Implemente a resposta do seu bot aqui.');
  }
});

await dolphin.start();
```

`kind` omitido significa slash command. Registre o comando antes de `start()`. O texto e a lógica do handler pertencem ao código do seu bot.

### Etapa 4 — Entenda contexto e tipos de comando

O contexto fornece o cliente, usuário, guild, argumentos de prefixo e a interação/mensagem relacionada quando aplicável. Menus de contexto usam `kind: 'userContext'` ou `kind: 'messageContext'`. Comandos prefixados usam `kind: 'prefix'` e exigem configurar um prefixo na instância.

Comandos prefixados leem conteúdo de mensagens e precisam do intent privilegiado `MessageContent`. Habilite-o no Developer Portal apenas quando necessário. O parser separa argumentos por espaços e não interpreta aspas.

### Etapa 5 — Conecte um botão a um handler

O `customId` do botão precisa ser igual ao ID do handler. Seu código também precisa construir e enviar o botão:

```ts
import { ActionRow } from '@dolphin-lofy-framework/c2-apt-framework';

dolphin.components.registerButton('acao:confirmar', async (interaction) => {
  await interaction.reply({ content: 'Ação recebida.', ephemeral: true });
});

// Dentro do handler de um comando definido pela sua aplicação:
const row = new ActionRow().addButton({
  id: 'acao:confirmar',
  label: 'Confirmar',
  style: 'success'
});
await context.reply({ content: 'Confirme para continuar:', components: [row] });
```

Use o mesmo padrão de correspondência para `registerSelect()` e `registerModal()`. Registre os handlers antes de iniciar o cliente.

### Etapa 6 — Explore builders e Components V2

Use builders para organizar embeds, botões, action rows e modais. Components V2 é uma estrutura própria do Discord: use discord.js v14 e a flag `MessageFlags.IsComponentsV2`. Não misture o payload com embeds ou componentes tradicionais na mesma mensagem.

### Etapa 7 — Estude módulos conforme a necessidade

- **Moderação:** entenda permissões e hierarquia; avisos ficam em memória.
- **Tickets:** revise canais privados e `TicketRepository`; o repositório padrão é temporário.
- **Comércio:** injete provedor de checkout e repositório; não há gateway incluído.
- **Banco e cache:** adapte drivers e conexões; não há migrations nem repositórios de domínio prontos.
- **Plugins:** execute somente código confiável; o gerenciador não cria uma sandbox.

Leia também [Arquitetura](../architecture.md), [Dependências](../../DEPENDENCIES.md) e [Segurança](../../SECURITY.md).

### Etapa 8 — Teste antes do servidor ativo

Execute typecheck, lint, testes e build. Faça os testes de integração numa guild controlada e confirme permissões, intents, tratamento de erros, limites e persistência. Os testes automatizados usam clientes simulados e não comprovam uma conexão real ao Discord.

### Etapa 9 — Faça deployment com cautela

Antes de ativar deployment global, revise a lista completa de comandos. O deployment usa `commands.set()` e substitui a lista no escopo escolhido. Proteja o token, monitore o processo e use persistência externa se dados precisarem sobreviver a reinicializações.

## Próxima leitura

1. [README principal](../../README.md)
2. [Plano de implementação e limites](../../IMPLEMENTATION_PLAN.md)
3. [Dependências e adapters](../../DEPENDENCIES.md)
4. [Segurança](../../SECURITY.md)
5. [Release e downloads](../../RELEASE_AND_DOWNLOAD.md)
