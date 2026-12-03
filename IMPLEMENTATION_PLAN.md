# Plano de implementação — Dolphin C2APT Framework

Este documento descreve o estado da distribuição publicada `@dolphin-lofy-framework/c2-apt-framework@1.1.1`. O Dolphin é um framework TypeScript para desenvolver bots oficiais e autorizados do Discord. Ele fornece mecanismos e APIs; cada aplicação define os comandos e a lógica do seu bot.

## Estado funcional

- **Cliente e ciclo de vida:** fachada `Dolphin` para configurar, conectar, aguardar disponibilidade e encerrar o cliente Discord baseado em discord.js v14.
- **Comandos e eventos:** registro pela aplicação de slash commands, menus de contexto de usuário/mensagem e comandos prefixados opcionais. O deployment de comandos é opt-in e pode ser direcionado a uma guild.
- **Componentes e interações:** encaminhamento de handlers registrados para botões, selects e modais; builders para componentes tradicionais e Components V2.
- **Moderação e tickets:** APIs iniciais para ban, kick, timeout e warn com verificações locais de permissões e hierarquia. Tickets podem criar canais privados e permitir fechamento autorizado.
- **Comércio:** contratos para provedor de checkout injetado, pedidos e verificação HMAC de webhooks; nenhum gateway específico vem integrado.
- **Persistência e cache:** superfícies de consulta/transação para SQLite, MySQL e PostgreSQL; cache local com TTL e interface Redis normalizada. Drivers são fornecidos pela aplicação.
- **Plugins e utilitários:** gerenciador de ciclo de vida e dependências de plugins, além de utilitários de paginação, duração e cooldown.
- **Adapter discord.js v13:** subpacote independente de baixo nível, limitado ao ciclo de vida do cliente e deployment. Não oferece a fachada nem a paridade de recursos do runtime v14.

## Limites conhecidos

O Dolphin não registra comandos predefinidos, não hospeda processos de bot e não substitui o Discord Developer Portal. Tickets, pedidos e avisos usam memória quando a aplicação não injeta persistência, portanto não há retenção durável entre reinicializações.

Os adapters SQL não criam schema, migrations ou repositórios de domínio. A camada de comércio não integra gateway de pagamento nem fornece endpoint HTTP. Plugins são código confiável executado no mesmo processo e não ficam isolados numa sandbox.

Os testes automatizados usam clientes simulados. Não fazem login real, deployment real de comandos, conexões a banco/Redis nem transações com provedor externo. Valide integrações em ambiente controlado antes de uso em servidor ativo.

## Distribuição e validação

A versão `1.1.1` está publicada no npm sob o nome `@dolphin-lofy-framework/c2-apt-framework`. A distribuição inclui runtime, declarações, fontes, testes, scripts, configurações e documentação. `node_modules` é criado localmente pelo npm/pnpm e não é um arquivo compartilhado.

Para reconstruir e verificar a fonte, use Node.js `>=22.12.0` e pnpm `11.25.0`; consulte [Release e downloads](RELEASE_AND_DOWNLOAD.md) e [Dependências](DEPENDENCIES.md). Nenhum recurso ou integração externa descrito neste documento implica que serviços de hospedagem ou credenciais estejam incluídos.