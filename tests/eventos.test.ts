import { describe, expect, it } from 'vitest';
import { COMPOSICAO, combinacoes, formaMao } from '../src/game/eventos';
import type { Carta, EstadoWanted, ProcuradoId } from '../src/game/tipos';
import { carta as c, cenario } from './cenario';

const ids = (...cs: Carta[]) => cs.map((x) => x.id);
const oculta = (carta: Carta, revelada = false) => ({ carta, vistaPor: [], revelada });
const mao = (G: EstadoWanted, p: string, ...cs: Carta[]) => { G.jogadores[p].mao = cs; };
const COOP = { cooperativo: true, dificuldade: 'dificil' } as const;
const pagar = [c('pista', 10), c('pista', 3)];

describe('mãos de pôquer', () => {
  it('exige a quantidade exata e recusa duas cartas iguais', () => {
    expect(formaMao('par', [c('bem', 7), c('pista', 7)])).toBe(true);
    expect(formaMao('par', [c('bem', 7), c('bem', 7, 'b')])).toBe(false);
    expect(formaMao('trinca', [c('bem', 7), c('pista', 7)])).toBe(false);
    expect(formaMao('doisPares', [c('bem', 7), c('pista', 7), c('bem', 2), c('pista', 2)])).toBe(true);
    expect(formaMao('fullHouse', [c('bem', 1), c('pista', 1), c('capanga', 1), c('bem', 7), c('pista', 7)])).toBe(true);
  });
  it('os exemplos do guia formam a mão que ilustram', () => {
    for (const [tipo, { exemplo }] of Object.entries(COMPOSICAO)) expect(formaMao(tipo as keyof typeof COMPOSICAO, exemplo.map(([t, n]) => c(t, n)))).toBe(true);
  });
  it('toda combinação sugerida é válida', () => {
    const cartas = (['bem', 'pista', 'dinheiro', 'capanga'] as const).flatMap((t) => [3, 4, 5, 6, 7].map((n) => c(t, n)));
    for (const tipo of ['par', 'doisPares', 'trinca', 'straight', 'flush', 'fullHouse', 'quadra', 'straightFlush'] as const) {
      const xs = combinacoes(tipo, cartas);
      expect(xs.length).toBeGreaterThan(0);
      expect(xs.every((x) => formaMao(tipo, x))).toBe(true);
    }
  });
});

describe('eventos do competitivo', () => {
  it('Flush dá 2 ações extras', () => {
    const f = [1, 3, 5, 7, 9].map((n) => c('capanga', n));
    const t = cenario((G, p) => mao(G, p, ...f));
    t.client.moves.eventoAcoesExtras(ids(...f));
    expect(t.G().acoes).toBe(4);
    expect(t.G().jogadores[t.atual].mao).toEqual([]);
  });
  it('Straight paga a compra', () => {
    const s = [c('pista', 2), c('bem', 3), c('dinheiro', 4), c('pista', 5), c('capanga', 6)];
    const t = cenario((G, p) => mao(G, p, ...s, c('bem', 10)));
    t.client.moves.comprar(['bem-10-x'], [], [], ids(...s));
    expect(t.G().jogadores[t.atual]).toMatchObject({ mao: [], bens: [{ nivel: 10 }] });
  });
  it('Quadra descarta bens e capangas rivais até o nível', () => {
    const q = (['bem', 'pista', 'dinheiro', 'capanga'] as const).map((n) => c(n, 5));
    const t = cenario((G, p) => { mao(G, p, ...q); G.jogadores[G.ordem[1]].bens = [c('bem', 9), c('bem', 4)]; G.jogadores[G.ordem[1]].capangas = [c('capanga', 5, 'b')]; });
    t.client.moves.eventoQuadra(ids(...q));
    expect(t.G().jogadores[t.G().ordem[1]]).toMatchObject({ bens: [{ nivel: 9 }], capangas: [] });
  });
  it('Dois Pares só toma bem até o nível do maior par', () => {
    const d = [c('pista', 6), c('dinheiro', 6), c('pista', 2), c('dinheiro', 2)];
    const t = cenario((G, p) => { mao(G, p, ...d); G.jogadores[G.ordem[1]].bens = [c('bem', 9), c('bem', 6)]; });
    const rival = t.G().ordem[1];
    t.client.moves.eventoFurto(ids(...d), rival, 'bem-9-x');
    expect(t.G().jogadores[t.atual].mao).toHaveLength(4);
    t.client.moves.eventoFurto(ids(...d), rival, 'bem-6-x');
    expect(t.G().jogadores[t.atual].bens.map((b) => b.nivel)).toEqual([6]);
  });
  it('Full House tira o turno do adversário', () => {
    const f = [c('bem', 1), c('pista', 1), c('capanga', 1), c('bem', 7), c('pista', 7)];
    const t = cenario((G) => mao(G, G.ordem[1], ...f));
    const rival = t.G().ordem[1];
    expect(t.G().pendencias).toEqual([{ tipo: 'perdidoNoDeserto', jogador: rival }]);
    t.client.moves.explorar();
    expect(t.G().acoes).toBe(2);
    t.client.updatePlayerID(rival);
    t.client.moves.eventoPerdido(ids(...f));
    expect(t.ctx().currentPlayer).toBe(rival);
    expect(t.G().acoes).toBe(2);
  });
  it('Trinca fortalece o procurado; Um Par responde depois da revelação', () => {
    const trinca = [c('bem', 8), c('pista', 8), c('capanga', 8)];
    const par = [c('capanga', 9), c('dinheiro', 9)];
    const t = cenario((G, p) => {
      mao(G, p, ...pagar, ...par);
      G.jogadores[p].bens = [c('bem', 9)]; // 4 + 9 + 2 (Tobias) = 15
      mao(G, G.ordem[1], ...trinca);
      G.ativos[0] = { id: 'jeremiah', anexadas: [oculta(c('dinheiro', 4))] };
    });
    const rival = t.G().ordem[1];
    t.client.moves.cacar(0, ids(...pagar));
    expect(t.G().pendencias).toEqual([{ tipo: 'emboscada', jogador: rival }]);
    expect(t.G().ativos[0]!.anexadas[0].revelada).toBe(false);
    t.client.updatePlayerID(rival);
    t.client.moves.eventoEmboscada(ids(...trinca));
    expect(t.G().pendencias[0].tipo).toBe('cacadaRevelada');
    t.client.updatePlayerID(t.atual);
    t.client.moves.eventoNaCacada('par', ids(...par));
    t.client.moves.concluirCacada();
    expect(t.G().ultimaCacada).toMatchObject({ totalCacador: 24, totalProcurado: 19, venceu: true });
  });
  it('Straight Flush zera bens e capangas do procurado', () => {
    const sf = [2, 3, 4, 5, 6].map((n) => c('capanga', n));
    const t = cenario((G, p) => {
      mao(G, p, ...pagar, ...sf);
      G.jogadores[p].bens = [c('bem', 9)];
      G.ativos[0] = { id: 'roscoe', anexadas: [oculta(c('bem', 10))] };
    });
    t.client.moves.cacar(0, ids(...pagar));
    t.client.moves.eventoNaCacada('straightFlush', ids(...sf));
    t.client.moves.concluirCacada();
    expect(t.G().ultimaCacada).toMatchObject({ totalProcurado: 11, venceu: true });
  });
  it('Zero Poker: eventos são recusados', () => {
    const f = [1, 3, 5, 7, 9].map((n) => c('capanga', n));
    const t = cenario((G, p) => mao(G, p, ...f), 2, { eventos: false });
    t.client.moves.eventoAcoesExtras(ids(...f));
    expect(t.G().acoes).toBe(2);
  });
});

describe('modo cooperativo', () => {
  it('funciona solo; no fim do turno um procurado avança e, sem cartas ocultas, ataca', () => {
    const t = cenario((G) => { G.ativos[0] = { id: 'jeremiah', anexadas: [oculta(c('dinheiro', 4))] }; }, 1, COOP);
    t.client.moves.encerrarAcoes();
    t.client.moves.sorteGrande('deck');
    expect(t.G().pendencias).toEqual([{ tipo: 'avanco', jogador: '0' }]);
    t.client.moves.avancoProcurado(0, 0);
    expect(t.G().caos).toEqual(['jeremiah']);
    expect(t.G().ativos[0]!.id).not.toBe('jeremiah');
    expect(t.ctx().currentPlayer).toBe('0');
    expect(t.G().acoes).toBe(2);
  });
  it('caçada perdida vira ataque', () => {
    const t = cenario((G, p) => { mao(G, p, ...pagar); G.ativos[0] = { id: 'jeremiah', anexadas: [oculta(c('dinheiro', 4))] }; }, 2, COOP);
    t.client.moves.cacar(0, ids(...pagar));
    expect(t.G().caos).toEqual(['jeremiah']);
    expect(t.G().pendencias[0].tipo).toBe('novoPersonagem');
    t.client.moves.escolherPersonagem(t.G().jogadores[t.atual].opcoes[0]);
    // O turno acaba sem Sorte Grande, mas os procurados avançam.
    expect(t.G().pendencias[0].tipo).toBe('avanco');
  });
  it('no normal, os procurados avançam a cada 2 turnos', () => {
    const t = cenario(() => {}, 1, { cooperativo: true, dificuldade: 'normal' });
    const passar = () => { t.client.moves.encerrarAcoes(); t.client.moves.sorteGrande('deck'); };
    passar();
    expect(t.G().pendencias).toEqual([]);
    expect(t.G().turnosAteAvanco).toBe(1);
    passar();
    expect(t.G().pendencias[0].tipo).toBe('avanco');
  });
  it('o grupo só vence com mais PF de pacificação que de caos', () => {
    const fim = (caos: ProcuradoId[]) => {
      const t = cenario((G, p) => {
        mao(G, p, ...pagar); G.jogadores[p].bens = [c('bem', 9), c('bem', 8)]; G.jogadores[p].premios = ['nina']; G.caos = caos; G.cacados = 6 - caos.length;
        G.ativos[0] = { id: 'jeremiah', anexadas: [oculta(c('dinheiro', 4))] };
      }, 2, COOP);
      t.client.moves.cacar(0, ids(...pagar));
      return t.ctx().gameover;
    };
    expect(fim(['boone']).grupo).toEqual({ venceu: false, pacificacao: 3, caos: 3 });
    expect(fim(['mabel']).grupo).toEqual({ venceu: true, pacificacao: 3, caos: 2 });
  });
  it('Quadra esconde de novo as cartas; Trinca vale como pistas', () => {
    const q = (['bem', 'pista', 'dinheiro', 'capanga'] as const).map((n) => c(n, 5));
    const t = cenario((G, p) => { mao(G, p, ...q); G.ativos[0] = { id: 'nina', anexadas: [oculta(c('dinheiro', 4), true), oculta(c('bem', 2))] }; }, 2, COOP);
    t.client.moves.eventoQuadra(ids(...q), 0);
    expect(t.G().ativos[0]!.anexadas.some((a) => a.revelada)).toBe(false);

    const tr = [c('bem', 5), c('dinheiro', 5), c('capanga', 5)];
    const u = cenario((G, p) => { mao(G, p, ...tr); G.ativos[0] = { id: 'nina', anexadas: [oculta(c('dinheiro', 4))] }; }, 2, COOP);
    u.client.moves.cacar(0, [], ids(...tr));
    expect(u.G().ultimaCacada?.procurado).toBe('nina');
  });
  it('Full House descarta uma carta anexada', () => {
    const f = [c('bem', 1), c('dinheiro', 1), c('capanga', 1), c('bem', 7), c('dinheiro', 7)];
    const t = cenario((G, p) => { mao(G, p, ...pagar, ...f); G.ativos[0] = { id: 'jeremiah', anexadas: [oculta(c('capanga', 10))] }; }, 2, COOP);
    t.client.moves.cacar(0, ids(...pagar));
    t.client.moves.eventoNaCacada('fullHouse', ids(...f), 0);
    expect(t.G().ativos[0]!.anexadas).toEqual([]);
  });
  it('Dois Pares abre a troca livre entre as mesmas áreas', () => {
    const d = [c('pista', 6), c('dinheiro', 6), c('pista', 2), c('dinheiro', 2)];
    const t = cenario((G, p) => { mao(G, p, ...d, c('pista', 9)); G.jogadores[G.ordem[1]].bens = [c('bem', 8)]; }, 2, COOP);
    const outro = t.G().ordem[1];
    t.client.moves.eventoReuniao(ids(...d));
    t.client.moves.transferir(outro, 'bem-8-x', t.atual);
    t.client.moves.transferir(t.atual, 'pista-9-x', outro);
    t.client.moves.encerrarReuniao();
    expect(t.G().jogadores[t.atual].bens).toHaveLength(1);
    expect(t.G().jogadores[outro].mao).toHaveLength(1);
    expect(t.G().acoes).toBe(2);
  });
});
