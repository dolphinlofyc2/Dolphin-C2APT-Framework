# Adapter isolado discord.js v13

`@dolphin-lofy/discordjs-v13-adapter` é um pacote separado que fixa `discord.js@13.16.0`. Ele oferece criação de cliente, login, espera pelo evento `ready`, deployment de application commands e encerramento. O pacote principal usa `discord.js@14.27.0`; as duas versões não são misturadas no mesmo runtime.

**Limite importante:** este pacote ainda não contém a fachada `Dolphin`, o roteador de comandos/componentes, nem os módulos de moderação, tickets, comércio, cache ou storage da API principal. Ele é uma camada de compatibilidade legada de baixo nível, não paridade funcional com o framework v14. A v13 é uma dependência descontinuada pelo upstream; planeje migração para v14 e valide cada comportamento no seu bot antes de uso em produção.

`deployCommands()` usa `commands.set()`, que substitui os application commands do escopo indicado. Prefira uma guild de desenvolvimento e revise os comandos antes de publicar globalmente. Nenhum teste deste pacote faz login, acessa uma guild real ou chama a API do Discord.

## Instalação e validação

```bash
npm install ./dolphin-lofy-discordjs-v13-adapter-1.1.0.tgz
```

No repositório-fonte do adapter:

```bash
npm install
npm test
npm run typecheck
npm run build
```
