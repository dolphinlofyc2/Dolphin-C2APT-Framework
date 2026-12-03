# Plano de Apresentação — Dolphin C2APT Framework no Discord

## Objetivo

Apresentar o Dolphin como um framework TypeScript para desenvolver bots oficiais e autorizados do Discord. A mensagem central é: **o Dolphin oferece ferramentas e estrutura; cada desenvolvedor define o bot, seus comandos e sua lógica**. O pacote não contém comandos prontos para o servidor, não hospeda o bot e não substitui a configuração do Discord Developer Portal.

Este é um plano editorial. Ele não cria um servidor, canais, convite, cargos, equipe de suporte ou anúncio. O mantenedor deve configurar esses recursos antes de divulgá-los como existentes.

## Público

- Pessoas iniciantes que querem aprender a criar um bot oficial.
- Desenvolvedores TypeScript que procuram organizar comandos, componentes e módulos.
- Mantenedores que precisam revisar instalação, limites, segurança e releases.

## Estrutura sugerida do servidor

Os nomes abaixo são propostas, não canais já existentes.

### Comece aqui

- `#boas-vindas`: propósito do espaço, público e regras básicas.
- `#anuncios`: releases, mudanças incompatíveis e avisos de manutenção.
- `#regras`: código de conduta e caminhos de denúncia.
- `#comece-aqui`: pré-requisitos, instalação e links de aprendizagem.
- `#perguntas-frequentes`: respostas sobre versões, pacote e limites.

### Aprenda o framework

- `#trilha-de-aprendizado`: sequência de leitura do guia e dos exemplos.
- `#duvidas-de-iniciantes`: instalação, TypeScript e primeiro comando.
- `#comandos-e-interacoes`: slash commands, menus de contexto, prefixos, botões, selects e modais.
- `#modulos-avancados`: moderação, tickets, comércio, adapters, cache e plugins.
- `#exemplos-da-comunidade`: exemplos revisados, identificados como código do usuário e não como comandos embutidos.

### Desenvolvimento e manutenção

- `#bugs-e-suporte`: pedidos de ajuda com versão, ambiente e passos de reprodução.
- `#ideias-e-feedback`: propostas sem promessa automática de implementação.
- `#contribuicoes`: discussões sobre código, documentação e testes.
- `#releases`: notas de versão e avisos sobre o pacote npm.

### Segurança

Não use canal público para tokens, credenciais, vulnerabilidades ou dados pessoais. Configure um contato ou canal privado restrito antes de anunciar um fluxo de reporte. Consulte [SECURITY.md](SECURITY.md); o contato oficial ainda precisa ser definido pelo mantenedor.

## Roteiro de apresentação

### 1. Boas-vindas e propósito

Explique a diferença entre framework e bot pronto. Indique a trilha de aprendizagem e os requisitos de Node.js. Não prometa suporte a selfbots, hospedagem incluída, comandos predefinidos ou paridade funcional v13.

### 2. O que o Dolphin faz

Mostre como `Dolphin` cria o cliente Discord e encaminha handlers registrados pela aplicação. Separe o que pertence à biblioteca — estrutura, APIs e roteamento — do que pertence ao bot do usuário — comandos, respostas, permissões, dados, deploy e integrações.

### 3. Primeiro comando definido pelo usuário

Use um exemplo próprio, como `consultar-pedido`, e diga que ele é declarado pela aplicação via `dolphin.commands.create()`. Oriente a pessoa a testar deployment numa guild de desenvolvimento.

### 4. Botões e outras interações

Mostre as duas etapas: registrar um handler para `customId` e criar/enviar um botão com o mesmo ID. Depois apresente selects, modais e Components V2 com o requisito de discord.js v14.

### 5. Recursos adicionais e limites

Apresente moderação, tickets, comércio, SQL, cache e plugins junto com seus limites: armazenamento em memória por padrão, drivers injetados, migrations ausentes, gateway específico não incluído e plugins sem sandbox.

### 6. Download, segurança e contribuição

Diferencie o tarball npm principal, o adapter v13, o ZIP/TAR-fonte e os manifestos de dependências. Informe sempre a versão e o estado verdadeiro da publicação. Explique como proteger o token e onde encontrar o código de conduta.

## Mensagem de abertura sugerida

> **Conheça o Dolphin C2APT Framework**
>
> O Dolphin é um framework TypeScript para desenvolver bots oficiais do Discord. Ele oferece estrutura para registrar comandos e encaminhar interações de botões, selects e modais, além de builders e módulos de integração.
>
> Ele não é um bot pronto: os comandos, respostas e regras de cada bot são definidos pela aplicação que usa o framework. O pacote principal usa discord.js v14. O adapter v13 é separado e limitado.
>
> Para começar, consulte o README e o Guia de Aprendizagem. Confira os requisitos, o estado de publicação, os limites de persistência e as regras de segurança antes de usar num servidor ativo.

Antes de publicar, substitua as referências por links realmente acessíveis e acrescente convite/canais somente depois que o servidor e a moderação estiverem configurados.

## Boas práticas de publicação no Discord

- Cada postagem deve responder a uma pergunta principal: o que é, como instalar, como criar comando, como associar botão ou quais limites existem.
- Divida textos longos em mensagens numeradas ou envie o Markdown como anexo; não dependa de uma única mensagem extensa.
- Identifique código demonstrativo como exemplo criado pelo usuário. Não deixe `/ping` parecer um comando pré-carregado.
- Em anúncios de release, identifique versão, data, alterações, compatibilidade e estado de publicação.
- Atualize README, guia e changelog antes de anunciar uma mudança de API.

## Materiais relacionados

- [README principal](README.md)
- [Guia de Aprendizagem](docs/discord/GUIA_DE_APRENDIZADO.md)
- [Política de Segurança](SECURITY.md)
- [Release e Downloads](RELEASE_AND_DOWNLOAD.md)
- [Código de Conduta](CODE_OF_CONDUCT.md)
