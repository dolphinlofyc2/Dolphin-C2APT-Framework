# Changelog

Este changelog acompanha a distribuição publicada do Dolphin C2APT Framework. Ele registra o estado da versão de partida do repositório e não tenta reconstruir mudanças históricas que não estejam documentadas.

## [1.1.1] — 28 de novembro de 2026

### Distribuição publicada

- Nome npm: `@dolphin-lofy-framework/c2-apt-framework`.
- Runtime principal com `discord.js@14.27.0`; requisito mínimo de Node.js `>=22.12.0`.
- Tarball npm com 85 arquivos, incluindo runtime compilado, declarações TypeScript, fontes, testes, scripts, configurações e documentação.
- Repositório-fonte separado para leitura, desenvolvimento e validação; `node_modules` não é distribuído.

### Recursos documentados

- Fachada para ciclo de vida do cliente e registro de comandos definidos pela aplicação.
- Roteamento de interações de botões, selects e modais por handlers registrados pelo desenvolvedor.
- Builders para componentes tradicionais e Components V2.
- APIs iniciais de moderação e tickets, contratos de checkout, interfaces de adapters SQL, cache e plugins.
- Adapter legado discord.js v13 separado, de baixo nível e sem paridade com o runtime principal v14.

### Limites conhecidos

- O Dolphin não é um bot pronto e não inclui comandos como `/ping` pré-registrados.
- Repositórios padrão de tickets e comércio são mantidos em memória; os adapters SQL não incluem migrations nem repositórios de domínio.
- Não há gateway de pagamento específico, drivers externos pré-configurados ou sandbox para plugins.
- A suíte automatizada usa clientes simulados e não comprova login, deployment ou integrações reais.

Esta entrada descreve o conteúdo da versão publicada que inicia este repositório. Não afirma quais mudanças exatas ocorreram entre versões anteriores sem um histórico verificável.