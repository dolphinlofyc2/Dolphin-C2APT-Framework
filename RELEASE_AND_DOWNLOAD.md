# Release e downloads — Dolphin C2APT Framework

## Versão publicada

O pacote principal publicado é `@dolphin-lofy-framework/c2-apt-framework@1.1.1`. Para instalá-lo, execute dentro do projeto do seu bot:

```bash
npm install @dolphin-lofy-framework/c2-apt-framework@1.1.1
```

Para instalar a tag `latest` atual do registro:

```bash
npm install @dolphin-lofy-framework/c2-apt-framework
```

A instalação pelo npm é o caminho normal. **Não é necessário baixar nem extrair um `.tgz`** para usar uma versão já publicada. A página oficial é [@dolphin-lofy-framework/c2-apt-framework no npm](https://www.npmjs.com/package/@dolphin-lofy-framework/c2-apt-framework).

## O que é publicado

O tarball npm `1.1.1` contém o runtime compilado ESM/CommonJS, declarações TypeScript, fontes, testes, scripts, configurações e documentação incluídos na distribuição. Não inclui `node_modules`; o npm instala as dependências apropriadas no aparelho ou servidor de destino.

O código-fonte deste repositório é a versão para leitura e desenvolvimento. Ele inclui o lockfile raiz do pnpm para reconstruir a árvore de desenvolvimento. O adapter legado discord.js v13 fica em subpacote e pacote npm próprios, e não possui paridade com o runtime principal v14.

O `.tgz` é útil se você precisar guardar, inspecionar ou instalar um arquivo local específico. Para obter o tarball oficial publicado, use:

```bash
npm pack @dolphin-lofy-framework/c2-apt-framework@1.1.1
```

Para listar o conteúdo do arquivo:

```bash
tar -tzf dolphin-lofy-framework-c2-apt-framework-1.1.1.tgz
```

## Android com Termux

Com Node.js `>=22.12.0` instalado no Termux, a instalação continua sendo feita pelo nome publicado, dentro do diretório do bot:

```bash
npm install @dolphin-lofy-framework/c2-apt-framework@1.1.1
```

Não copie uma pasta `node_modules` criada em outro aparelho ou arquitetura. O npm deve instalá-la no ambiente que executará o processo.

## Reconstruir e testar a fonte

Use Node.js `>=22.12.0` e pnpm `11.25.0`. Na raiz do repositório:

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

Para a suíte separada do adapter v13:

```bash
cd packages/discordjs-v13-adapter
npm ci
npm test
npm run typecheck
npm run build
```

Os testes automatizados usam clientes simulados. Eles não fazem login num bot real nem conectam a bancos, Redis ou gateways externos. Use uma guild de desenvolvimento e ambientes de sandbox para testes de integração.