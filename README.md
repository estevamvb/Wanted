# Wanted! (versão web)

Protótipo web do jogo de cartas Wanted!, com TypeScript, Vite, React e boardgame.io. Roda inteiro no navegador, sem servidor. Tem modo competitivo (2 a 4 jogadores), modo cooperativo (1 a 4), eventos de pôquer e as 12 Aberrações do modo Weird West.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run dev` | Abre o jogo em modo de desenvolvimento |
| `npm test` | Roda os testes das regras e de partidas completas |
| `npm run simular -- 300 3 normal misto` | Simula 300 partidas de 3 bots. O modo pode ser `competitivo`, `zero` (sem eventos), `facil`, `normal` ou `dificil`; o elenco, `comuns`, `aberracoes` ou `misto` |
| `npm run build` | Gera a página estática em `dist/` |

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `src/game/cartas.ts` | Dados e textos das cartas |
| `src/game/regras.ts` | Regras puras: custos, níveis e cálculo da caçada |
| `src/game/poker.ts` | Mãos de pôquer do duelo de desempate |
| `src/game/eventos.ts` | Mãos que valem como evento em cada modo |
| `src/game/jogo.ts` | Fases, turnos e jogadas no boardgame.io |
| `src/game/bot.ts` | Decisões dos bots, usando só o que o jogador pode ver |
| `src/ui/` | Interface em React |
| `scripts/` | Simulador de partidas |
| `docs/regras-digitais.md` | Decisões tomadas onde o manual é omisso ou ambíguo |

`regras.ts`, `poker.ts` e `cartas.ts` não dependem do boardgame.io nem do React.

## Publicação

O arquivo `.github/workflows/pages.yml` testa e publica o jogo a cada envio para `main`. No GitHub, escolha **Settings > Pages > Source: GitHub Actions**.
