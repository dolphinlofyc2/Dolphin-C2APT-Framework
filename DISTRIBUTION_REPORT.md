# Relatório de distribuição — Dolphin C2APT Framework 1.1.1

## Procedência

Esta árvore de trabalho foi reconstruída a partir da distribuição oficial `@dolphin-lofy-framework/c2-apt-framework@1.1.1`, obtida do registro público npm em 28 de novembro de 2026. O pacote `latest` consultado no registro era `1.1.1`. O tarball oficial reportou 85 arquivos, `shasum` `8b507a7f94e8ab53fbe3d2b7897d629911a460bd` e integridade `sha512-mQjeS4w8EsPV6IHTs/FwCdQ9HrA3DHVn3qWSxJmBQxxoLDM6zXw4damJLn7S4+YnDnrriBaaRYzaTLkcE73SRA==`. A cópia para o repositório adiciona documentação alinhada e correções de referências; não altera a versão publicada no npm.

## Conteúdo e requisitos

A distribuição inclui código-fonte TypeScript, runtime compilado, declarações, testes, scripts e configurações. O pacote declara Node.js `>=22.12.0`, TypeScript e `discord.js` `14.27.0`. O pacote é instalável por `npm install @dolphin-lofy-framework/c2-apt-framework`. Nenhum `node_modules` é parte do artefato; dependências devem ser instaladas localmente.

## Verificações locais

Na árvore deste repositório, `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, `pnpm lint` e `pnpm build` foram concluídos sem erro. A suíte registrou 11 arquivos de teste e 86 testes aprovados. A verificação `pnpm run docs` confirmou os oito documentos mínimos exigidos. As verificações não efetuaram login no Discord nem acessaram bancos de dados, Redis ou gateways reais.

## Limite da publicação

Este relatório registra a procedência do código e verificações locais, não constitui certificação de segurança nem declaração de prontidão para produção. A publicação npm `1.1.1` já existia no registro e não foi republicada nesta tarefa. O workflow de publicação npm do GitHub não foi acionado. A alteração autorizada nesta tarefa é o envio do repositório público `dolphinlofyc2/Dolphin-C2APT-Framework`.
