# Arquitetura e estado da candidata

## Produto e runtime principal

`Dolphin` é a fachada para bots oficiais do Discord. O pacote principal usa `discord.js@14.27.0`; constrói um `Client`, escuta interações e mensagens prefixadas opcionais, e liga cada comando ao `CommandContext`. O token é lido de `Dolphin({ token })` ou de `DISCORD_TOKEN` quando `start()` é chamado.

`DiscordJsV14Adapter` encapsula criação do cliente, login, readiness, deployment e encerramento. O deployment usa `commands.set()` e fica desabilitado por padrão. Ao configurar guild/global, a lista do escopo selecionado é substituída. Prefix commands habilitam `GuildMessages` e `MessageContent`; mensagens em guild exigem o intent privilegiado habilitado no Developer Portal.

`CommandManager` aceita slash commands, context menu de usuário/mensagem e prefix commands com aliases. Commands devem ser registrados antes de `start()` porque a configuração de deployment ocorre durante a inicialização. O parser de prefixo divide argumentos por espaços e não interpreta aspas.

## Interações e componentes

`ComponentManager` associa `customId` de botão, select ou modal a um handler e isola erros do handler. Interações sem handler registrado são ignoradas por esse manager. O comando pode responder, adiar ou exibir um modal usando as APIs do discord.js.

Os builders oferecem embeds, botões, action rows e modais tradicionais. `ComponentsV2` compõe texto e separadores para containers; a aplicação precisa enviar a mensagem com `MessageFlags.IsComponentsV2` e não combinar o formato com estruturas tradicionais incompatíveis. Os selects exportados são wrappers dos builders do discord.js v14.

## Serviços e integrações

`ModerationService` valida permissão do moderador, hierarquia e capacidade do bot para ban/kick/timeout; warn e auditoria são hooks locais. Avisos ficam na memória.

`TicketService` cria canais de texto com overwrites privados e deixa o fechamento com o solicitante ou membro com `ManageChannels`. `MemoryTicketRepository` é o default e não sobrevive ao processo. Uma implementação própria de `TicketRepository` precisa manter unicidade de ticket aberto por guild/usuário e atualizar status com consistência.

`CommerceService` cria pedido e delega checkout a `CheckoutProvider`. O repositório em memória aplica eventos de pagamento de forma idempotente no processo atual. `verifyWebhookHmac()` valida assinatura HMAC-SHA256 do corpo bruto; a aplicação precisa verificar antes de desserializar/processar o evento. Não há gateway ou armazenamento persistente integrado.

`DatabaseAdapter` define consulta, sessão e transação; SQLite, MySQL e PostgreSQL recebem conexão/pool já configurados pelo consumidor. As classes normalizam resultados, mas não criam schema nem migrations. `MemoryCache` fornece TTL local; `RedisCache` recebe uma interface normalizada que deve ser adaptada à biblioteca escolhida.

`PluginManager` ordena dependências, inicializa plugins e executa rollback de plugins previamente inicializados quando ocorre falha. Plugins são código confiável dentro do processo, não uma sandbox. Utilitários exportam janelas de paginação, parser/formatador de duração e cooldown local.

## Adapter legado v13

`packages/discordjs-v13-adapter` é um pacote independente com sua própria instalação npm, lockfile e `discord.js@13.16.0`. Seus testes verificam versão e operações básicas sem conectar ao Discord. Ele oferece apenas cliente/login/ready/deploy/destroy; não é uma implementação alternativa da fachada e não oferece paridade de componentes ou serviços. A v13 é dependência upstream descontinuada.

## Testes e limites

Testes unitários não fazem login real, deployment em aplicação Discord, consultas a bancos reais, Redis ou gateway de pagamento. Validam os contratos com clientes falsos. A matriz de execução declarada é Node.js `>=22.12.0`; compatibilidade com Termux/Android, Kali, ARM64 e servidores reais não foi certificada.
