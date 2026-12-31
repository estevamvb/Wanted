import { Client } from 'boardgame.io/client';
import { decidir } from '../src/game/bot';
import { criarJogo } from '../src/game/jogo';
import { quemDecide } from '../src/game/regras';
import type { EstadoWanted, FimDeJogo, OpcoesJogo } from '../src/game/tipos';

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
  /** Quantas vezes cada jogada foi feita. */
  usos: Record<string, number>;
  cacadas: { procurado: string; venceu: boolean }[];
}

/** Joga uma partida completa entre bots. `aoJogar` recebe o estado real depois de cada jogada. */
export function jogarPartida(numPlayers: number, semente: number, opcoes: OpcoesJogo = {}, aoJogar?: (G: EstadoWanted) => void): Relatorio {
  const jogo = criarJogo(opcoes, `wanted-${semente}`);
  const client = Client<EstadoWanted>({ game: { ...jogo, playerView: undefined }, numPlayers, debug: false });
  const rnd = mulberry32(semente);
  client.start();
  const cacadas: Relatorio['cacadas'] = [];
  const usos: Record<string, number> = {};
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
    const chave = move === 'eventoNaCacada' ? `${move}:${args[0]}` : move;
    if (!(move.startsWith('evento') && args[0] === null)) usos[chave] = (usos[chave] ?? 0) + 1;
    if (move === 'comprar' && (args[3] as string[] | undefined)?.length) usos['comprar:straight'] = (usos['comprar:straight'] ?? 0) + 1;
    if (move === 'cacar' && (args[2] as string[] | undefined)?.length) usos['cacar:trinca'] = (usos['cacar:trinca'] ?? 0) + 1;
    if ((depois.G.ultimaCacada?.numero ?? 0) > cacadas.length) cacadas.push({ procurado: depois.G.ultimaCacada!.procurado, venceu: depois.G.ultimaCacada!.venceu });
    aoJogar?.(depois.G);
  }
  const { G, ctx } = client.getState()!;
  client.stop();
  return { terminou: !!ctx.gameover, fim: ctx.gameover, G, turnos: ctx.turn - turnosPreparo, jogadas, usos, cacadas };
}
