import { describe, expect, it } from 'vitest';
import { criarDeck } from '../src/game/cartas';
import { compararMaos, melhorMao } from '../src/game/poker';
import { bensNoLimite, calcularCacada, custoCarta, nivelPersonagem, valorPistas, type EntradaCacada } from '../src/game/regras';
import type { Carta, TipoRecurso } from '../src/game/tipos';

let n = 0;
const c = (tipo: TipoRecurso, nivel: number): Carta => ({ id: `t${n++}`, tipo, nivel });
const caca = (e: Partial<EntradaCacada>) =>
  calcularCacada({ personagem: 'sullivan', premios: [], bens: [], capangas: [], procurado: 'lobo-branco', anexadas: [], ...e });

describe('exemplo de caçada do manual (página 7)', () => {
  const base = { personagem: 'tobias', procurado: 'clint', anexadas: [c('dinheiro', 5)], capangas: [c('capanga', 5)] } as const;
  it('Tobias vence Clint por 19 a 11 com o Cavalo', () => {
    const r = caca({ ...base, anexadas: [...base.anexadas], capangas: [...base.capangas], bens: [c('bem', 7), c('bem', 1)] });
    expect([r.totalCacador, r.totalProcurado, r.venceu]).toEqual([19, 11, true]);
  });
  it('sem o Cavalo, perde por 18 a 22', () => {
    const r = caca({ ...base, anexadas: [...base.anexadas], capangas: [...base.capangas], bens: [c('bem', 7)] });
    expect([r.totalCacador, r.totalProcurado, r.venceu]).toEqual([18, 22, false]);
  });
});

describe('efeitos dos procurados', () => {
  it('empate é vitória do procurado', () => {
    expect(caca({ bens: [c('bem', 9)] })).toMatchObject({ totalCacador: 13, totalProcurado: 13, venceu: false });
  });
  it('Jeremiah, Daisy, Cassidy e Harlan ganham com as cartas anexadas', () => {
    expect(caca({ procurado: 'jeremiah', anexadas: [c('capanga', 4)] }).totalProcurado).toBe(18);
    expect(caca({ procurado: 'daisy', anexadas: [c('bem', 7), c('bem', 5)] }).totalProcurado).toBe(27);
    expect(caca({ procurado: 'cassidy', anexadas: [c('dinheiro', 9), c('dinheiro', 2)] }).totalProcurado).toBe(22);
    expect(caca({ procurado: 'harlan', anexadas: [c('pista', 6), c('dinheiro', 9)] }).totalProcurado).toBe(19);
  });
  it('Ezekiel soma 5 por carta de espadas do topo', () => {
    expect(caca({ procurado: 'ezekiel', topo: [c('bem', 3), c('bem', 9), c('pista', 1)] }).totalProcurado).toBe(21);
  });
  it('Boone dobra só sem arma; Placa de peito não é arma', () => {
    expect(caca({ procurado: 'boone', bens: [c('bem', 5)] }).totalProcurado).toBe(26);
    expect(caca({ procurado: 'boone', bens: [c('bem', 2)] }).totalProcurado).toBe(13);
  });
  it('Nina, Roscoe e Royce descartam a carta certa', () => {
    const capangas = [c('capanga', 3), c('capanga', 8)];
    expect(caca({ procurado: 'nina', capangas }).perdidas).toEqual([capangas[1]]);
    expect(caca({ procurado: 'roscoe', capangas }).perdidas).toEqual([capangas[0]]);
    const arma = c('bem', 9);
    expect(caca({ procurado: 'royce', capangas, bens: [arma, c('bem', 10)] }).perdidas).toEqual([arma]);
  });
  it('Mabel zera os capangas, inclusive o bônus de Angela', () => {
    expect(caca({ procurado: 'mabel', personagem: 'angela', capangas: [c('capanga', 9)] }).totalCacador).toBe(4);
  });
});

describe('personagens, custos e níveis', () => {
  it('habilidades de caçada', () => {
    expect(caca({ personagem: 'eli', bens: [c('bem', 6)] }).totalCacador).toBe(15);
    expect(caca({ personagem: 'buck', bens: [c('bem', 7)] }).totalCacador).toBe(16);
    expect(caca({ personagem: 'zoe', bens: [c('bem', 1), c('bem', 4), c('bem', 5)] }).totalCacador).toBe(16);
    expect(caca({ personagem: 'angela', capangas: [c('capanga', 2), c('capanga', 3)] }).totalCacador).toBe(11);
  });
  it('prêmios aumentam o nível', () => expect(nivelPersonagem('tobias', ['clint', 'nina', 'boone'])).toBe(10));
  it('bem custa o dobro; Dinamite custa o nível; Sullivan tem desconto', () => {
    expect(custoCarta(c('bem', 5), 'tobias')).toBe(10);
    expect(custoCarta(c('bem', 10), 'tobias')).toBe(10);
    expect(custoCarta(c('capanga', 6), 'sullivan')).toBe(5);
  });
  it('Rachel soma 2 por pista; Cavalo não ocupa espaço', () => {
    expect(valorPistas([c('pista', 4), c('pista', 5)], 'rachel')).toBe(13);
    expect(bensNoLimite([c('bem', 1), c('bem', 4), c('bem', 5)])).toBe(2);
  });
});

describe('pôquer do duelo', () => {
  const nota = (...cs: [TipoRecurso, number][]) => melhorMao(cs.map(([t, v]) => c(t, v)));
  it('reconhece as mãos', () => {
    expect(nota(['bem', 6], ['bem', 7], ['bem', 8], ['bem', 9], ['bem', 10])[0]).toBe(8);
    expect(nota(['bem', 6], ['capanga', 6], ['pista', 6], ['dinheiro', 6])[0]).toBe(7);
    expect(nota(['bem', 1], ['capanga', 1], ['pista', 1], ['dinheiro', 7], ['pista', 7])[0]).toBe(6);
    expect(nota(['bem', 1], ['bem', 3], ['bem', 5], ['bem', 7], ['bem', 9])[0]).toBe(5);
    expect(nota(['bem', 6], ['capanga', 7], ['pista', 8], ['dinheiro', 9], ['pista', 10])[0]).toBe(4);
  });
  it('duas cópias da mesma carta não formam par', () => expect(nota(['bem', 6], ['bem', 6])).toEqual([0]));
  it('desempata pelo valor', () => expect(compararMaos(nota(['bem', 9], ['pista', 9]), nota(['bem', 2], ['pista', 2]))).toBeGreaterThan(0));
});

it('o deck tem 80 cartas, 20 de cada tipo', () => {
  const d = criarDeck();
  expect(d).toHaveLength(80);
  expect(new Set(d.map((x) => x.id)).size).toBe(80);
  expect(d.filter((x) => x.tipo === 'bem')).toHaveLength(20);
});
