# Contribuindo

1. Abra uma issue antes de mudanças amplas e descreva problema, impacto e abordagem.
2. Use branches `feature/*`, `fix/*` ou `docs/*` e mensagens de commit Conventional Commits.
3. Mantenha o core independente de clientes Discord, salvo decisão arquitetural registrada.
4. Adicione testes para comportamento e regressões. Não declare compatibilidade que não foi validada.
5. Antes de solicitar revisão, execute `pnpm test`, `pnpm typecheck`, `pnpm lint` e `pnpm build`.
6. Nunca inclua tokens, credenciais, dados privados ou testes intrusivos contra sistemas de terceiros.
7. Uma versão só poderá ser lançada após aprovação humana e validação integral dos critérios da fase de release.
