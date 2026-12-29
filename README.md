# Wanted! (versão web)

Protótipo web do jogo de cartas Wanted!, com TypeScript, Vite, React e boardgame.io. Roda inteiro no navegador, sem servidor.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run dev` | Abre o jogo em modo de desenvolvimento |
| `npm test` | Roda os testes das regras e de partidas completas |
| `npm run simular -- 300 3` | Simula 300 partidas de 3 bots e mostra estatísticas |
| `npm run build` | Gera a página estática em `dist/` |

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `src/game/cartas.ts` | Dados e textos das cartas |
| `src/game/regras.ts` | Regras puras: custos, níveis e cálculo da caçada |
| `src/game/poker.ts` | Mãos de pôquer (hoje, só no duelo de desempate) |
| `src/game/jogo.ts` | Fases, turnos e jogadas no boardgame.io |
| `src/game/bot.ts` | Decisões dos bots, usando só o que o jogador pode ver |
| `src/ui/` | Interface em React |
| `scripts/` | Simulador de partidas |
| `docs/regras-digitais.md` | Decisões tomadas onde o manual é omisso ou ambíguo |

`regras.ts`, `poker.ts` e `cartas.ts` não dependem do boardgame.io nem do React.

## Publicação

O arquivo `.github/workflows/pages.yml` testa e publica o jogo a cada envio para `main`. No GitHub, escolha **Settings > Pages > Source: GitHub Actions**.
