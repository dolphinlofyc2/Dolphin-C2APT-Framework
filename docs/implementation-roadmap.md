# Roteiro — Dolphin C2APT Framework

O escopo fixo é desenvolver bots oficiais do Discord. Os itens abaixo distinguem o que está implementado do que ainda exige integração/hardening; não transforme limites em promessas implícitas de produção.

## Implementado na candidata 1.1.0

O runtime principal v14 oferece slash commands, context menus de usuário/mensagem, prefix commands com aliases, builders de embeds/botões/action rows/modais, dispatch de botões/selects/modais e builder Components V2. O deployment de application commands é opt-in.

Também estão disponíveis APIs iniciais de moderação, tickets e comércio. Moderação faz checagens locais de permissão/hierarquia e mantém warnings em memória. Tickets usam repositório em memória por padrão e criam canais privados. Comércio usa provedor e repositório injetáveis e valida HMAC para webhook; o repositório em memória deduplica eventos durante a vida do processo.

Os adapters genéricos SQLite, MySQL e PostgreSQL oferecem query/transações sobre drivers configurados pelo consumidor. Cache local e interface Redis, manager de plugins e utilitários de paginação/duração/cooldown também estão presentes.

Há um pacote `discord.js@13.16.0` totalmente separado, mas de baixo nível: client/login/ready/deploy/destroy. Ele não fornece API Dolphin equivalente à v14 e não é compatibilidade de paridade. Não misture as duas versões no mesmo runtime.

## Trabalho futuro para operação de produção

- Implementar repositórios SQL de domínio e migrations para tickets/comércio, com garantias de unicidade, transações, concorrência e testes por banco.
- Adicionar integrações documentadas para provedores concretos de pagamento, políticas de assinatura, retries e reconciliação de pedidos.
- Ampliar engine de comandos com autocomplete, subcommands/groups, permissões declarativas e opção de parse de argumentos mais avançado.
- Testar com contas de teste e aplicações sandbox Discord, drivers reais e ambientes de CI para Node/Linux/ARM, sem credenciais de produção.
- Definir política de compatibilidade e migração do adapter v13 legado; a preferência é migrar para v14.
- Realizar revisão externa de segurança e estabilidade antes de anunciar prontidão de produção.

## Critério de conclusão de etapa

Cada integração deve ter contratos públicos, testes próprios, configuração segura, semântica de erros e documentação de limites. Nenhum teste unitário deve usar token real ou produzir deploy global. Publicação npm e envio GitHub são operações externas separadas e não fazem parte do build local.
