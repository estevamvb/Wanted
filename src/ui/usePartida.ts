import type { Ctx } from 'boardgame.io';
import { Client } from 'boardgame.io/client';
import { Local } from 'boardgame.io/multiplayer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { decidir } from '../game/bot';
import { criarJogo } from '../game/jogo';
import { quemDecide } from '../game/regras';
import type { EstadoWanted, FimDeJogo, OpcoesJogo } from '../game/tipos';

export interface Configuracao {
  humanos: number;
  bots: number;
  opcoes: OpcoesJogo;
}

type Cliente = ReturnType<typeof Client<EstadoWanted>>;
export interface Estado { G: EstadoWanted; ctx: Ctx; id: number }

const PAUSA_BOT = 900;

/**
 * Liga a interface ao boardgame.io. Cada jogador (humano ou bot) tem um cliente próprio
 * ligado a um servidor local no navegador, e só recebe o que pode ver.
 * Para jogar online no futuro, basta trocar `Local()` por outro transporte.
 */
export function usePartida(config: Configuracao, pausado: (G: EstadoWanted) => boolean) {
  const clientes = useRef<Record<string, Cliente>>({});
  const [versao, setVersao] = useState(0);
  const [visor, setVisor] = useState('0');
  const total = config.humanos + config.bots;
  const ehHumano = useCallback((id: string) => Number(id) < config.humanos, [config.humanos]);

  useEffect(() => {
    const game = criarJogo(config.opcoes);
    const multiplayer = Local();
    const criados: Record<string, Cliente> = {};
    for (let i = 0; i < total; i++) {
      const playerID = String(i);
      criados[playerID] = Client<EstadoWanted>({ game, numPlayers: total, multiplayer, playerID, matchID: 'local', debug: false });
    }
    clientes.current = criados;
    const cancelar = Object.values(criados).map((c) => {
      c.start();
      return c.subscribe(() => setVersao((v) => v + 1));
    });
    return () => {
      cancelar.forEach((f) => f());
      Object.values(criados).forEach((c) => c.stop());
    };
  }, [config, total]);

  const ler = (id: string): Estado | null => {
    const s = clientes.current[id]?.getState();
    return s ? { G: s.G, ctx: s.ctx, id: s._stateID } : null;
  };
  const estado = ler(visor);
  const decisor = estado && !estado.ctx.gameover ? quemDecide(estado.G, estado.ctx.currentPlayer) : null;
  const parado = !!estado && pausado(estado.G);

  const jogar = useCallback((id: string, move: string, ...args: unknown[]) => clientes.current[id]?.moves[move](...args), []);

  // Vez de um bot: ele decide com a própria visão, depois de uma pausa para dar tempo de acompanhar.
  const vezDeBot = decisor !== null && !ehHumano(decisor);
  useEffect(() => {
    if (!vezDeBot || parado) return;
    const t = setTimeout(() => {
      const meu = ler(decisor!);
      if (!meu) return;
      const { move, args } = decidir(meu.G, meu.ctx, decisor!);
      jogar(decisor!, move, ...args);
    }, PAUSA_BOT);
    return () => clearTimeout(t);
  }, [versao, vezDeBot, decisor, parado, jogar]);

  // Vários humanos no mesmo aparelho: a tela só muda depois da confirmação de quem vai jogar.
  const passarPara = decisor !== null && ehHumano(decisor) && decisor !== visor ? decisor : null;

  return {
    estado, visor, decisor, passarPara, ehHumano, jogar,
    assumir: setVisor,
    fim: estado?.ctx.gameover as FimDeJogo | undefined,
  };
}
