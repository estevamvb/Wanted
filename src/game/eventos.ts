import { emJogo } from './regras';
import type { Carta, EstadoWanted, TipoEvento, TipoRecurso } from './tipos';

export const NOME_MAO: Record<TipoEvento, string> = {
  par: 'Um Par', doisPares: 'Dois Pares', trinca: 'Trinca', straight: 'Sequência',
  flush: 'Flush', fullHouse: 'Full House', quadra: 'Quadra', straightFlush: 'Straight Flush',
};

export interface Evento { nome: string; efeito: string }

const COMUNS = {
  straightFlush: { nome: 'Plano perfeito', efeito: 'Na sua caçada, bens e capangas do procurado passam a valer 0.' },
  flush: { nome: 'Madrugando e cavalgando', efeito: 'No seu turno, ganhe 2 ações extras.' },
  straight: { nome: 'Sorte grande', efeito: 'Ao comprar, use a soma da sequência como dinheiro.' },
  par: { nome: 'Tiro certeiro', efeito: 'Na sua caçada, some o nível da carta do par ao seu total.' },
};
const COMPETITIVO: Record<TipoEvento, Evento> = {
  ...COMUNS,
  quadra: { nome: 'Assaltos por toda parte', efeito: 'Os adversários descartam bens e capangas em jogo de nível igual ou menor que o da quadra.' },
  fullHouse: { nome: 'Perdido no deserto', efeito: 'No início do turno de um adversário, ele perde o turno.' },
  trinca: { nome: 'Emboscada', efeito: 'Quando um adversário caça, some o nível da trinca ao procurado.' },
  doisPares: { nome: 'Furto noturno', efeito: 'No seu turno, tome de um adversário um bem de nível até o do maior par.' },
};
const COOPERATIVO: Record<TipoEvento, Evento> = {
  ...COMUNS,
  quadra: { nome: 'Retardar ataque', efeito: 'No seu turno, vire para baixo as cartas reveladas de um procurado.' },
  fullHouse: { nome: 'Ataque premeditado', efeito: 'Na sua caçada, descarte uma carta anexada ao procurado.' },
  trinca: { nome: 'Caçada implacável', efeito: 'Ao caçar, use as cartas da trinca como pistas.' },
  doisPares: { nome: 'Reunião de emergência', efeito: 'No seu turno, o grupo troca cartas livremente.' },
};
export const eventosDoModo = (cooperativo: boolean) => (cooperativo ? COOPERATIVO : COMPETITIVO);

const TAMANHO: Record<TipoEvento, number> = { par: 2, doisPares: 4, trinca: 3, straight: 5, flush: 5, fullHouse: 5, quadra: 4, straightFlush: 5 };

const grupos = (cs: Carta[]) => {
  const m = new Map<number, number>();
  for (const c of cs) m.set(c.nivel, (m.get(c.nivel) ?? 0) + 1);
  return [...m.values()].sort((a, b) => b - a).join();
};
const semRepetidas = (cs: Carta[]) => new Set(cs.map((c) => `${c.tipo}${c.nivel}`)).size === cs.length;

/** Confere se as cartas formam exatamente a mão pedida, sem duas cartas iguais. O Ás vale 1. */
export function formaMao(tipo: TipoEvento, cs: Carta[]): boolean {
  if (cs.length !== TAMANHO[tipo] || !semRepetidas(cs)) return false;
  const niveis = cs.map((c) => c.nivel);
  const flush = cs.every((c) => c.tipo === cs[0].tipo);
  const straight = new Set(niveis).size === cs.length && Math.max(...niveis) - Math.min(...niveis) === cs.length - 1;
  switch (tipo) {
    case 'par': return grupos(cs) === '2';
    case 'trinca': return grupos(cs) === '3';
    case 'quadra': return grupos(cs) === '4';
    case 'doisPares': return grupos(cs) === '2,2';
    case 'fullHouse': return grupos(cs) === '3,2';
    case 'straight': return straight;
    case 'flush': return flush;
    case 'straightFlush': return straight && flush;
  }
}

/** Nível que conta para o efeito: o da quadra, da trinca, do par ou do maior par. */
export const nivelDaMao = (cs: Carta[]) => Math.max(...cs.map((c) => c.nivel));

// Cartas que fazem menos falta são gastas primeiro.
const PRIORIDADE: Record<TipoRecurso, number> = { capanga: 0, bem: 1, dinheiro: 2, pista: 3 };

/**
 * Sugestões de mãos do tipo pedido (uma por nível ou naipe, gastando as cartas menos úteis).
 * `pouparCapangas` serve para caçar o Necromante, que fica com os capangas descartados.
 */
export function combinacoes(tipo: TipoEvento, mao: Carta[], pouparCapangas = false): Carta[][] {
  const peso = (c: Carta) => (pouparCapangas && c.tipo === 'capanga' ? 9 : PRIORIDADE[c.tipo]);
  const unicas = [...new Map(mao.map((c) => [`${c.tipo}${c.nivel}`, c])).values()].sort((a, b) => peso(a) - peso(b));
  const porNivel = (n: number) => unicas.filter((c) => c.nivel === n);
  const niveis = Array.from({ length: 10 }, (_, i) => 10 - i);
  const iguais = (q: number) => niveis.map((n) => porNivel(n)).filter((cs) => cs.length >= q).map((cs) => cs.slice(0, q));
  const sequencias = (cs: Carta[]) => niveis.filter((n) => n >= 5)
    .map((n) => [0, 1, 2, 3, 4].map((d) => cs.find((c) => c.nivel === n - d)))
    .filter((s): s is Carta[] => s.every(Boolean));
  const naipes = (['capanga', 'bem', 'dinheiro', 'pista'] as const).map((t) => unicas.filter((c) => c.tipo === t));
  switch (tipo) {
    case 'par': return iguais(2);
    case 'trinca': return iguais(3);
    case 'quadra': return iguais(4);
    case 'doisPares': return iguais(2).flatMap((a, i, xs) => xs.slice(i + 1).map((b) => [...a, ...b]));
    case 'fullHouse': return iguais(3).flatMap((a) => iguais(2).filter((b) => b[0].nivel !== a[0].nivel).map((b) => [...a, ...b]));
    case 'straight': return sequencias(unicas);
    case 'flush': return naipes.filter((cs) => cs.length >= 5).map((cs) => [...cs].sort((a, b) => a.nivel - b.nivel).slice(0, 5));
    case 'straightFlush': return naipes.flatMap(sequencias);
  }
}

/** Eventos valem nesta partida e A Sombra do Pântano não está em jogo. */
export const eventosLiberados = (G: EstadoWanted) => G.eventos && !emJogo(G, 'sombra');

export const temMao = (G: EstadoWanted, tipo: TipoEvento, jogador: string) =>
  eventosLiberados(G) && combinacoes(tipo, G.jogadores[jogador].mao).length > 0;
