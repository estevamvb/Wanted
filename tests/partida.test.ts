import { Client } from 'boardgame.io/client';
import { describe, expect, it } from 'vitest';
import { jogarPartida } from '../scripts/partida';
import { criarJogo, visaoDoJogador } from '../src/game/jogo';
import { quemDecide, totalPF } from '../src/game/regras';
import type { Carta, EstadoWanted, Pendencia } from '../src/game/tipos';

const c = (tipo: Carta['tipo'], nivel: number, copia = 'x'): Carta => ({ id: `${tipo}-${nivel}-${copia}`, tipo, nivel });

/** Partida já na fase de jogo, com ajustes livres no estado. */
function cenario(ajustar: (G: EstadoWanted, atual: string) => void, numPlayers = 2) {
  const base = criarJogo('padrao', 'cenario');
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
const forte = (G: EstadoWanted, p: string) => {
  G.jogadores[p].mao = [c('pista', 10), c('pista', 3)];
  G.jogadores[p].bens = [c('bem', 9), c('bem', 8)];
  G.jogadores[p].capangas = [c('capanga', 6)];
  G.ativos[0] = { id: 'jeremiah', anexadas: [{ carta: c('dinheiro', 4), vistaPor: [] }] };
};

describe('caçada no jogo', () => {
  it('vitória: prêmio, recompensa na mão, novo procurado e custo de 1 ação', () => {
    const t = cenario(forte);
    t.client.moves.cacar(0, ['pista-10-x', 'pista-3-x']);
    const j = t.G().jogadores[t.atual];
    expect(j.premios).toEqual(['jeremiah']);
    expect(j.mao.map((x) => x.id)).toEqual(['dinheiro-4-x']);
    expect(t.G().ativos[0]!.id).not.toBe('jeremiah');
    expect(t.G().acoes).toBe(1);
    expect(t.G().pendencias[0].tipo).toBe<Pendencia['tipo']>('manterCapangas');
    t.client.moves.manterCapangas([], []);
    expect(t.G().jogadores[t.atual].capangas).toEqual([]);
    expect(quemDecide(t.G(), t.ctx().currentPlayer)).toBe(t.atual);
  });
  it('pistas insuficientes são recusadas', () => {
    const t = cenario(forte);
    t.client.moves.cacar(0, ['pista-10-x']);
    expect(t.G().jogadores[t.atual].mao).toHaveLength(2);
  });
  it('derrota sem prêmios: perde tudo, troca de personagem e encerra o turno', () => {
    const t = cenario((G, p) => { forte(G, p); G.jogadores[p].bens = []; G.jogadores[p].capangas = []; });
    t.client.moves.cacar(0, ['pista-10-x', 'pista-3-x']);
    expect(t.G().pendencias).toEqual([{ tipo: 'novoPersonagem', jogador: t.atual }]);
    expect(t.G().ativos[0]).toMatchObject({ id: 'jeremiah', anexadas: [{ vistaPor: [] }] });
    expect(t.G().ativos[0]!.anexadas[0].carta.id).not.toBe('dinheiro-4-x');
    const { opcoes } = t.G().jogadores[t.atual];
    expect(opcoes).toHaveLength(2);
    t.client.moves.escolherPersonagem(opcoes[0]);
    expect(t.G().jogadores[t.atual]).toMatchObject({ personagem: opcoes[0], mao: [], bens: [] });
    expect(t.ctx().currentPlayer).not.toBe(t.atual);
  });
  it('derrota com prêmio: descarta o prêmio e continua o turno', () => {
    const t = cenario((G, p) => { forte(G, p); G.jogadores[p].bens = []; G.jogadores[p].capangas = []; G.jogadores[p].premios = ['nina']; G.cacados = 1; });
    t.client.moves.cacar(0, ['pista-10-x', 'pista-3-x']);
    t.client.moves.resolverDerrota('nina');
    expect(t.G().jogadores[t.atual]).toMatchObject({ personagem: 'tobias', premios: [] });
    expect(t.G().cacados).toBe(1);
    expect(t.ctx().currentPlayer).toBe(t.atual);
  });
  it('a Dinamite é descartada depois da caçada', () => {
    const t = cenario((G, p) => { forte(G, p); G.jogadores[p].bens = [c('bem', 10), c('bem', 9)]; });
    t.client.moves.cacar(0, ['pista-10-x', 'pista-3-x']);
    expect(t.G().jogadores[t.atual].bens.map((x) => x.nivel)).toEqual([9]);
  });
  it('o último procurado encerra a partida na hora', () => {
    const t = cenario((G, p) => { forte(G, p); G.cacados = 6; });
    t.client.moves.cacar(0, ['pista-10-x', 'pista-3-x']);
    expect(t.ctx().gameover).toMatchObject({ vencedores: [t.atual], duelo: false });
  });
});

describe('ações e Sorte Grande', () => {
  it('Preparar-se respeita o limite de 10', () => {
    const t = cenario((G) => { G.mercado = [c('bem', 7), c('pista', 3), c('pista', 4), c('bem', 1), c('bem', 2), c('bem', 3)]; });
    t.client.moves.preparar([0, 2]);
    expect(t.G().acoes).toBe(2);
    t.client.moves.preparar([0, 1]);
    expect(t.G().jogadores[t.atual].mao).toHaveLength(2);
    expect(t.G().mercado.every(Boolean)).toBe(true);
  });
  it('Comprar aceita vender um bem e usar o capanga A como dinheiro', () => {
    const t = cenario((G, p) => {
      G.jogadores[p].mao = [c('bem', 4), c('dinheiro', 5), c('capanga', 1)];
      G.jogadores[p].bens = [c('bem', 2)];
    });
    t.client.moves.comprar(['bem-4-x'], ['dinheiro-5-x', 'capanga-1-x'], ['bem-2-x']);
    expect(t.G().jogadores[t.atual]).toMatchObject({ mao: [], bens: [{ nivel: 4 }] });
  });
  it('Explorar só vale 1 vez por turno', () => {
    const t = cenario(() => {});
    t.client.moves.explorar();
    t.client.moves.explorar();
    expect(t.G().acoes).toBe(1);
  });
  it('a Sorte Grande vai para quem tem menos PF, mesmo fora da vez', () => {
    const t = cenario((G, p) => { G.jogadores[p].premios = ['clint']; });
    t.client.moves.encerrarAcoes();
    const outro = t.G().ordem[1];
    expect(t.G().pendencias).toEqual([{ tipo: 'sorteGrande', jogador: outro }]);
    t.client.moves.sorteGrande('deck'); // jogador errado
    expect(t.G().jogadores[t.atual].mao).toHaveLength(0);
    t.client.updatePlayerID(outro);
    t.client.moves.sorteGrande('deck');
    expect(t.G().jogadores[outro].mao).toHaveLength(1);
    expect(t.ctx().currentPlayer).toBe(outro);
  });
});

it('a visão do jogador esconde mãos alheias, decks e cartas ocultas', () => {
  const t = cenario((G, p) => { forte(G, p); G.jogadores[G.ordem[1]].mao = [c('bem', 5)]; });
  const v = visaoDoJogador({ G: t.G(), ctx: t.ctx(), playerID: t.atual });
  const outro = t.G().ordem[1];
  expect(v.jogadores[t.atual].mao[0].nivel).toBe(10);
  expect(v.jogadores[outro].mao[0].nivel).toBe(0);
  expect(v.ativos.flatMap((a) => a!.anexadas).every((a) => a.carta.nivel === 0)).toBe(true);
  expect(v.deck.every((x) => x.nivel === 0)).toBe(true);
});

describe('partidas completas entre bots', () => {
  for (const n of [2, 3, 4])
    it(`${n} jogadores: termina e preserva as cartas`, () => {
      for (let s = 0; s < 8; s++) {
        const r = jogarPartida(n, s, 'padrao', (G) => {
          const js = Object.values(G.jogadores);
          const cartas = [...G.deck, ...G.descarte, ...G.mercado.filter((x) => x !== null), ...G.ativos.flatMap((a) => a?.anexadas.map((x) => x.carta) ?? []),
            ...js.flatMap((j) => [...j.mao, ...j.bens, ...j.capangas])];
          expect(new Set(cartas.map((x) => x.id)).size).toBe(80);
          expect(cartas).toHaveLength(80);
          expect([...G.pilhaPersonagens, ...js.flatMap((j) => [...j.opcoes, ...(j.personagem ? [j.personagem] : [])])].length).toBe(8);
        });
        expect(r.terminou).toBe(true);
        expect(Math.max(...Object.values(r.G.jogadores).map((j) => totalPF(j.premios)))).toBe(Math.max(...Object.values(r.fim!.pf)));
      }
    }, 60000);
});
