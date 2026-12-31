import { Client } from 'boardgame.io/client';
import { criarJogo } from '../src/game/jogo';
import type { Carta, EstadoWanted, OpcoesJogo } from '../src/game/tipos';

export const carta = (tipo: Carta['tipo'], nivel: number, copia = 'x'): Carta => ({ id: `${tipo}-${nivel}-${copia}`, tipo, nivel });

/** Partida já na fase de jogo, com ajustes livres no estado. */
export function cenario(ajustar: (G: EstadoWanted, atual: string) => void, numPlayers = 2, opcoes: OpcoesJogo = {}) {
  const base = criarJogo(opcoes, 'cenario');
  const game = {
    ...base,
    playerView: undefined,
    setup: (...a: Parameters<NonNullable<typeof base.setup>>) => {
      const G = base.setup!(...a);
      G.ordem.forEach((p, i) => { G.jogadores[p].personagem = (['tobias', 'sullivan', 'zoe', 'buck'] as const)[i]; G.jogadores[p].opcoes = []; });
      ajustar(G, G.ordem[0]);
      return G;
    },
    phases: { ...base.phases, selecao: { ...base.phases!.selecao, start: false }, jogo: { ...base.phases!.jogo, start: true } },
  };
  const client = Client<EstadoWanted>({ game, numPlayers, debug: false });
  client.start();
  const atual = client.getState()!.ctx.currentPlayer;
  client.updatePlayerID(atual);
  return { client, atual, G: () => client.getState()!.G, ctx: () => client.getState()!.ctx };
}
