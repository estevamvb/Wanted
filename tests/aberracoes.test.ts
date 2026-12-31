import { describe, expect, it } from 'vitest';
import { PROCURADOS } from '../src/game/cartas';
import { jogarPartida } from '../scripts/partida';
import { calcularCacada, menorEmJogo, type EntradaCacada } from '../src/game/regras';
import type { Carta, EstadoWanted, ProcuradoId } from '../src/game/tipos';
import { carta as c, cenario } from './cenario';

const calc = (procurado: ProcuradoId, e: Partial<EntradaCacada> = {}) =>
  calcularCacada({ personagem: 'sullivan', premios: [], bens: [], capangas: [], procurado, anexadas: [], ...e });
const pagar = [c('pista', 10), c('pista', 3)];
const PAGO = ['pista-10-x', 'pista-3-x'];
const oculta = (carta: Carta) => ({ carta, vistaPor: [], revelada: false });
/** Um único procurado em jogo, para que os outros não interfiram. */
const so = (G: EstadoWanted, id: ProcuradoId, ...anexadas: Carta[]) => { G.ativos = [{ id, anexadas: anexadas.map(oculta) }, null, null]; };
const FORTE = [c('bem', 9), c('bem', 8)];

describe('palavras-chave', () => {
  const anexadas = [c('bem', 9), c('capanga', 5)];
  it('Desarmado: bens anexados não somam; capangas somam', () => {
    for (const id of ['espectral', 'necromante', 'sombra'] as const) expect(calc(id, { anexadas }).totalProcurado).toBe(PROCURADOS[id].nivel + 5);
  });
  it('Solitário: capangas anexados não somam', () => expect(calc('verme', { anexadas }).totalProcurado).toBe(11));
  it('sem palavra-chave, tudo soma', () => expect(calc('coveiro', { anexadas }).totalProcurado).toBe(25));
  it('em jogo: Mercado e áreas de jogo, com empate a favor de sair do Mercado', () => {
    const t = cenario((G, p) => { G.mercado = [c('bem', 4), c('pista', 1), null, null, null, null]; G.jogadores[p].bens = [c('bem', 4, 'b')]; G.jogadores[p].mao = [c('bem', 1)]; so(G, 'daisy', c('bem', 2)); });
    expect(menorEmJogo(t.G(), 'bem', t.atual)).toMatchObject({ dono: null, carta: { nivel: 4 } });
  });
});

describe('efeitos na caçada', () => {
  it('Homem Fera zera as armas, mas não os outros bens', () => expect(calc('homem-fera', { bens: [c('bem', 9), c('bem', 5)] }).totalCacador).toBe(9));
  it('Gêmeas descartam todos os capangas', () => expect(calc('gemeas', { capangas: [c('capanga', 9), c('capanga', 8)] })).toMatchObject({ totalCacador: 4, perdidas: [{}, {}] }));
  it('Espantalho soma pistas e dinheiro', () => expect(calc('espantalho', { anexadas: [c('pista', 4), c('dinheiro', 3)] }).totalProcurado).toBe(19));
  it('Chama da Morte vale 30', () => expect(calc('chama', { anexadas: [c('bem', 9)] }).totalProcurado).toBe(30));
  it('Noturna vence se o topo for Pista', () => {
    expect(calc('noturna', { bens: FORTE, topo: [c('pista', 1)] }).venceu).toBe(false);
    expect(calc('noturna', { bens: FORTE, topo: [c('bem', 1)] }).venceu).toBe(true);
  });
});

describe('efeitos na partida', () => {
  it('Noturna: a Pista do topo encerra a caçada sem abrir eventos', () => {
    const t = cenario((G, p) => { so(G, 'noturna'); G.jogadores[p].bens = FORTE; G.jogadores[p].mao = [...pagar, c('bem', 7), c('capanga', 7)]; G.deck.unshift(c('pista', 5, 'z')); });
    t.client.moves.cacar(0, PAGO);
    expect(t.G().ultimaCacada).toMatchObject({ venceu: false, topo: [{ tipo: 'pista' }] });
  });
  it('Carniçal: só é vencido com mais 2 pistas descartadas', () => {
    const montar = () => cenario((G, p) => { so(G, 'carnical'); G.jogadores[p].bens = FORTE; G.jogadores[p].mao = [...pagar, c('pista', 1), c('pista', 2)]; });
    const a = montar();
    a.client.moves.cacar(0, PAGO);
    a.client.moves.concluirCacada();
    expect(a.G().ultimaCacada!.venceu).toBe(false);
    const b = montar();
    b.client.moves.cacar(0, PAGO);
    b.client.moves.descartarPistas(['pista-1-x']);
    expect(b.G().cacada!.pistasExtras).toBe(false);
    b.client.moves.descartarPistas(['pista-1-x', 'pista-2-x']);
    b.client.moves.concluirCacada();
    expect(b.G().ultimaCacada!.venceu).toBe(true);
  });
  it('Coveiro busca o maior capanga do descarte', () => {
    const t = cenario((G, p) => { so(G, 'coveiro'); G.jogadores[p].bens = FORTE; G.jogadores[p].mao = pagar; G.descarte = [c('capanga', 3), c('capanga', 8)]; });
    t.client.moves.cacar(0, PAGO);
    expect(t.G().ultimaCacada).toMatchObject({ totalProcurado: 19, venceu: true });
  });
  it('Necromante toma no máximo 3 capangas na partida e os mantém quando vence', () => {
    const t = cenario((G) => { so(G, 'necromante', c('dinheiro', 2)); G.mercado = [c('capanga', 6), c('capanga', 4), c('pista', 1), null, null, null]; });
    t.client.moves.explorar();
    expect(t.G().ativos[0]!.anexadas.filter((a) => a.revelada).map((a) => a.carta.nivel)).toEqual([6, 4]);
    expect(t.G().descarte.map((x) => x.tipo)).toEqual(['pista']);
    const cheio = cenario((G) => { so(G, 'necromante'); G.tomadosPeloNecromante = 1; G.mercado = [c('capanga', 2), c('capanga', 9), c('capanga', 5), null, null, null]; });
    cheio.client.moves.explorar();
    expect(cheio.G().ativos[0]!.anexadas.map((a) => a.carta.nivel)).toEqual([9, 5]);
    expect(cheio.G().descarte.map((x) => x.nivel)).toEqual([2]);
    expect(cheio.G().tomadosPeloNecromante).toBe(3);
    const u = cenario((G, p) => { so(G, 'necromante', c('dinheiro', 2)); G.ativos[0]!.anexadas.push({ ...oculta(c('capanga', 10)), revelada: true, tomada: true }); G.jogadores[p].mao = pagar; });
    u.client.moves.cacar(0, PAGO);
    expect(u.G().ultimaCacada!.totalProcurado).toBe(23);
    // 3 novas ocultas e o capanga que ele já tinha tomado.
    expect(u.G().ativos[0]!.anexadas.map((a) => a.revelada)).toEqual([false, false, false, true]);
    expect(u.G().ativos[0]!.anexadas[3].carta.nivel).toBe(10);
  });
  it('Espectral leva um prêmio à escolha antes da derrota comum', () => {
    const t = cenario((G, p) => { so(G, 'espectral'); G.jogadores[p].mao = pagar; G.jogadores[p].premios = ['nina', 'clint']; G.cacados = 2; });
    t.client.moves.cacar(0, PAGO);
    expect(t.G().pendencias[0].tipo).toBe('perderPremio');
    t.client.moves.entregarPremio('nina');
    expect(t.G().jogadores[t.atual].premios).toEqual(['clint']);
    expect(t.G().pendencias[0].tipo).toBe('derrota');
  });
  it('A Sombra do Pântano bloqueia eventos', () => {
    const f = [1, 3, 5, 7, 9].map((n) => c('capanga', n));
    const t = cenario((G, p) => { so(G, 'sombra'); G.jogadores[p].mao = f; });
    t.client.moves.eventoAcoesExtras(f.map((x) => x.id));
    expect(t.G().acoes).toBe(2);
  });
  it('Corvo e Verme agem a cada início de turno', () => {
    const t = cenario((G, p) => {
      G.ativos = [{ id: 'corvo', anexadas: [] }, { id: 'verme', anexadas: [] }, null];
      G.mercado = Array(6).fill(null).map((_, i) => c('pista', i + 1));
      G.deck = Array(9).fill(null).map((_, i) => c('dinheiro', i + 1));
      G.jogadores[p].bens = [c('bem', 9), c('bem', 2)];
      G.jogadores[p].capangas = [c('capanga', 7), c('capanga', 3)];
    });
    expect(t.G().jogadores[t.atual]).toMatchObject({ bens: [{ nivel: 9 }], capangas: [{ nivel: 7 }] });
  });
});

it.each([['competitivo', 2], ['competitivo', 4], ['cooperativo', 1], ['cooperativo', 3]] as const)('partidas com aberrações terminam: %s, %i', (modo, n) => {
  for (let s = 0; s < 5; s++) for (const elenco of ['aberracoes', 'misto'] as const) {
    const r = jogarPartida(n, s, { elenco, cooperativo: modo === 'cooperativo' }, (G) => {
      const cartas = [...G.deck, ...G.descarte, ...G.mercado.filter((x) => x !== null), ...G.ativos.flatMap((a) => a?.anexadas.map((x) => x.carta) ?? []),
        ...Object.values(G.jogadores).flatMap((j) => [...j.mao, ...j.bens, ...j.capangas])];
      expect(new Set(cartas.map((x) => x.id)).size).toBe(80);
      expect(cartas).toHaveLength(80);
      if (elenco === 'aberracoes') expect(G.ativos.every((a) => !a || PROCURADOS[a.id].aberracao)).toBe(true);
    });
    expect(r.terminou).toBe(true);
  }
}, 60000);
