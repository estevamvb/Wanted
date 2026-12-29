import { Client } from 'boardgame.io/client';
import { decidir } from '../src/game/bot';
import { criarJogo } from '../src/game/jogo';
import { quemDecide } from '../src/game/regras';
import type { EstadoWanted, FimDeJogo, ModoPartida } from '../src/game/tipos';

/** Gerador determinístico, para que cada partida possa ser repetida pela semente. */
export function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Relatorio {
  terminou: boolean;
  fim?: FimDeJogo;
  G: EstadoWanted;
  turnos: number;
  jogadas: number;
  cacadas: { procurado: string; venceu: boolean }[];
}

/** Joga uma partida completa entre bots. `aoJogar` recebe o estado real depois de cada jogada. */
export function jogarPartida(numPlayers: number, semente: number, modo: ModoPartida = 'padrao', aoJogar?: (G: EstadoWanted) => void): Relatorio {
  const jogo = criarJogo(modo, `wanted-${semente}`);
  const client = Client<EstadoWanted>({ game: { ...jogo, playerView: undefined }, numPlayers, debug: false });
  const rnd = mulberry32(semente);
  client.start();
  const cacadas: Relatorio['cacadas'] = [];
  let jogadas = 0;
  let turnosPreparo = 0;
  for (; jogadas < 5000; jogadas++) {
    const { G, ctx } = client.getState()!;
    if (ctx.gameover) break;
    if (ctx.phase !== 'jogo') turnosPreparo = ctx.turn;
    const id = quemDecide(G, ctx.currentPlayer);
    const { move, args } = decidir(jogo.playerView!({ G, ctx, playerID: id }), ctx, id, rnd);
    client.updatePlayerID(id);
    const antes = client.getState()!._stateID;
    client.moves[move](...args);
    const depois = client.getState()!;
    if (depois._stateID === antes) throw new Error(`Jogada inválida: ${move} ${JSON.stringify(args)} (semente ${semente})`);
    if (move === 'cacar') cacadas.push({ procurado: depois.G.ultimaCacada!.procurado, venceu: depois.G.ultimaCacada!.venceu });
    aoJogar?.(depois.G);
  }
  const { G, ctx } = client.getState()!;
  client.stop();
  return { terminou: !!ctx.gameover, fim: ctx.gameover, G, turnos: ctx.turn - turnosPreparo, jogadas, cacadas };
}
