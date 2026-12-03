# Política de Segurança — Dolphin C2APT Framework

**Última revisão:** 28 de novembro de 2026
**Versão coberta:** versão publicada `1.1.1`
**Estado:** a versão `1.1.1` está publicada no npm; este repositório acompanha essa distribuição.

Esta política explica o escopo de segurança do Dolphin, como relatar um problema e quais responsabilidades continuam com a aplicação que integra o framework. Ela não substitui uma avaliação de segurança do seu bot ou da sua infraestrutura.

## Escopo

A política cobre o código e os pacotes do Dolphin C2APT Framework destinados a bots oficiais e autorizados do Discord, incluindo o runtime principal baseado em discord.js v14 e o adapter legado v13 distribuído separadamente.

Não há autorização implícita para testar sistemas Discord, bots, servidores, contas, endpoints, computadores ou redes de terceiros. O Dolphin não suporta selfbots, tokens de usuário, evasão de limites da plataforma ou automação de contas pessoais.

## Testes permitidos e limites

Pesquisadores e usuários podem testar uma cópia local do código do Dolphin sem autorização adicional. Isso inclui leitura e análise estática do código, typecheck, lint, build, testes automatizados com clientes simulados e reprodução local de um possível defeito. Use dados fictícios e não inclua tokens, credenciais, dados pessoais ou conteúdo real de usuários nos testes, fixtures, relatórios ou logs.

Testes de integração com Discord são aceitáveis somente com uma aplicação de bot, token e guild de desenvolvimento que você controla ou para os quais recebeu autorização explícita. Use permissões mínimas e uma guild isolada. O deployment de comandos chama `commands.set()` e substitui a lista de comandos no escopo escolhido; portanto, não teste esse fluxo numa guild ou aplicação de terceiros, nem num ambiente de produção sem autorização expressa do responsável e um plano de reversão.

Testes de banco de dados, cache, plugins, checkout e webhooks devem usar instâncias locais ou ambientes de sandbox que você controla, contas de teste e dados sintéticos. Não use cartões ou pagamentos reais, credenciais de produção, dados de clientes nem sistemas de terceiros. Plugins usados durante a avaliação devem ser código próprio ou revisado, pois executam no mesmo processo do bot.

Não são permitidos, sem autorização escrita e específica do proprietário do sistema afetado, testes em servidores, bots, contas, APIs, bancos, redes ou dispositivos alheios. Também não são permitidos testes de carga ou estresse contra serviços externos, spam, brute force, tentativa de obter tokens, leitura ou alteração de dados alheios, interrupção de serviço, evasão de limites da API, selfbots ou automação de contas de usuário. Uma autorização para testar um ambiente não se estende a outros sistemas.

Ao confirmar uma vulnerabilidade no código local, interrompa a exploração assim que houver evidência suficiente para demonstrar o impacto. Não extraia dados, não persista acesso e não provoque alteração ou indisponibilidade. Relate o problema em privado conforme a seção [Como relatar vulnerabilidades](#como-relatar-vulnerabilidades), incluindo somente os passos mínimos de reprodução e uma demonstração sem segredos.

## Como relatar vulnerabilidades

Não publique tokens, dados pessoais, detalhes exploráveis ou um exploit funcional em canais públicos, mensagens abertas, issues ou screenshots. Não use uma vulnerabilidade para acessar dados, alterar servidores ou interromper serviços.

**Canal privado de segurança:** o projeto ainda não tem um endereço de e-mail de segurança, formulário privado ou repositório público com advisories configurado. Antes de divulgar esta política como canal de suporte definitivo, o mantenedor deve indicar um contato privado oficial e atualizá-la aqui. Enquanto esse contato não estiver publicado, solicite ao mantenedor Dolphin Lofy um meio privado de envio; não envie segredos em mensagens públicas.

Inclua, se puder, o número da versão, ambiente e versão do Node.js, o módulo afetado, passos mínimos para reproduzir num ambiente próprio e o impacto observado. Remova tokens, IDs privados, conteúdo de usuários, URLs assinadas e credenciais de todos os exemplos e logs. Não existe prazo de resposta formal publicado neste momento.

## Uso seguro do token e das permissões

- Guarde o token do bot em variável de ambiente ou cofre de segredos. Nunca o inclua no código, tarball, `.env` versionado, issue, log, captura de tela ou mensagem Discord.
- Se um token for exposto, revogue-o e gere outro no Discord Developer Portal; apagar a mensagem não invalida o token antigo.
- Conceda ao bot apenas as permissões necessárias. Teste em uma guild controlada antes de usar um servidor ativo.
- Habilite intents privilegiados somente quando a função exigir. Comandos prefixados leem conteúdo de mensagens e dependem do intent `MessageContent` habilitado no Developer Portal e na configuração permitida para a aplicação.
- Revise nomes e escopo de comandos antes de habilitar deployment. O deployment usa `commands.set()` e substitui a lista de application commands no escopo selecionado. Prefira uma guild de teste durante o desenvolvimento.

## Limites de segurança dos módulos

**Moderação:** o serviço faz verificações locais de permissões e hierarquia, mas a configuração do Discord, cargos, hierarquia do bot e política da comunidade também precisam estar corretos. Revise os resultados no seu servidor de teste.

**Tickets e comércio:** os repositórios padrão são em memória. Não presuma retenção, unicidade, atomicidade ou durabilidade entre processos. Implemente repositórios persistentes, transações, autorização e auditoria antes de usar registros para decisões ou operações financeiras.

**Checkout e webhooks:** o framework não integra um gateway de pagamento nem fornece um servidor HTTP pronto. Use um provedor apropriado. Verifique a assinatura HMAC com o corpo bruto, valide evento, valor, moeda, referência e estado esperado, e processe reentregas de forma idempotente. Não receba nem registre dados de cartão em comandos ou modais.

**SQL e Redis:** drivers, conexões, credenciais, schemas e migrations são responsabilidade da aplicação. Use consultas parametrizadas, contas com privilégios mínimos e gestão segura de credenciais. Os adapters do framework não criam automaticamente repositórios SQL de domínio.

**Plugins:** plugins são código confiável executado no mesmo processo do bot. `PluginManager` não é sandbox e não deve executar código de terceiros não revisado.

**Adapter v13:** `discord.js@13.16.0` é uma dependência legada e descontinuada upstream. O adapter separado tem superfície limitada e não oferece paridade com o runtime v14. Prefira v14.

## Dependências e releases

Revise alterações de dependências antes de cada publicação, execute typecheck, lint, testes, build, auditoria e smoke tests de instalação. A auditoria automatizada não prova ausência total de vulnerabilidades. O teste atual usa clientes simulados e não substitui teste de integração numa aplicação de desenvolvimento.

Não publique credenciais ou arquivos locais junto com o pacote. A preparação da candidata exclui `.env`, `.npmrc`, `node_modules`, coverage e saídas de release locais do tarball. O mantenedor deve conferir a lista final de arquivos e os hashes antes de executar qualquer publicação.

## Responsabilidades da aplicação consumidora

Quem usa o Dolphin continua responsável por autenticar o bot, validar entradas e permissões no contexto da aplicação, configurar intents, limitar taxas, monitorar erros, proteger dados, instalar versões suportadas de Node.js e drivers externos, manter backups e testar mudanças em ambiente controlado.
