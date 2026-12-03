# Dependências e instalação

## Pacote principal v14

O pacote principal declara Node.js `>=22.12.0` e inclui `discord.js@14.27.0` como dependência runtime. TypeScript, tsup, ESLint e Vitest são dependências de desenvolvimento. O tarball npm inclui o build ESM/CommonJS, declarações, `src/`, testes e configuração; não inclui `node_modules`. O arquivo-fonte ZIP separado inclui o lockfile pnpm raiz usado para reconstruir a cópia completa.

Para reconstruir e testar a fonte, use Node.js `>=22.12.0` e pnpm `11.25.0`:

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

## Drivers opcionais

Os adapters SQL recebem superfícies de driver configuradas pela aplicação e não instalam os próprios drivers. Adicione à aplicação somente o driver/dialeto que for usar, por exemplo:

```bash
npm install better-sqlite3
npm install mysql2
npm install pg
```

Use os tipos públicos exportados `SQLiteConnection`, `MySqlPool` e `PostgresPool` como referência para integrar ou adaptar esses clientes. Não é necessário instalar todos os três.

`RedisCache` também não instala ou conecta cliente Redis. Implemente um wrapper para `RedisCacheClient` adaptando `get`, `set` com TTL em milissegundos, `del` e `scan` da biblioteca Redis escolhida. O cache serializa valores como JSON; valores não serializáveis são rejeitados.

## Adapter legado discord.js v13

O subpacote `packages/discordjs-v13-adapter` fixa `discord.js@13.16.0` e usa lockfile npm próprio. Ele é instalado e testado independentemente do pacote principal:

```bash
cd packages/discordjs-v13-adapter
npm ci
npm test
npm run typecheck
npm run build
```

É uma camada de client/login/ready/deploy/destroy, não uma distribuição com paridade funcional da fachada Dolphin v14. A dependência v13 é legada e upstream descontinuada.

## Instalação de artefatos

Instale um `.tgz` baixado localmente pelo caminho, por exemplo `npm install /caminho/para/arquivo.tgz`. A instalação por nome npm só baixa o código já publicado no registry. `node_modules` é criado localmente pelo npm/pnpm e não deve ser copiado entre Android/Termux, Kali, Linux ou arquiteturas diferentes.
