# ADR 0001 — Núcleo desacoplado dos adapters Discord

- Estado: aceita
- Data: 2026-11-27

## Contexto

O Dolphin C2APT Framework é um framework de desenvolvimento de bots oficiais do Discord. Ainda assim, bibliotecas e versões Discord não devem compartilhar estruturas incompatíveis. A reconstrução atual usa discord.js v14.27.0 e mantém o runtime do pacote em Node.js `>=22.12.0`. A compatibilidade v13 faz parte do planejamento, mas não está implementada.

## Decisão

A fundação genérica não importa discord.js. A integração Discord é isolada em adapter com versão declarada, atualmente `DiscordJsV14Adapter`. A fachada `Dolphin` traduz comandos e eventos para o contexto de uso do framework. Qualquer adapter v13 futuro deve ser uma implementação separada, com capabilities e testes próprios, sem reutilizar pressupostos de API que não funcionem em ambas as versões.

## Consequências

O core pode ser testado sem conexão Discord; a camada de bot depende do adapter e da versão correspondente. A presença de um adapter v14 não implica suporte v13, Components V2, todos os tipos de interaction, nem cobertura para cada sistema operacional. As versões declaradas e os recursos suportados precisam ser documentados e validados independentemente.

## Referências

- [discord.js v14.27.0 Client](https://discord.js.org/docs/packages/discord.js/14.27.0/Client:Class)
- [Discord Gateway](https://discord.com/developers/docs/events/gateway)
- [discord.js v13.16.0 no npm](https://www.npmjs.com/package/discord.js/v/13.16.0)
