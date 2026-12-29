import type { Ctx } from 'boardgame.io';
import { PROCURADOS, criarDeck, ehArma, ehCavalo, serveComo } from './cartas';
import {
  LIMITE_BENS, LIMITE_MAO, bensNoLimite, calcularCacada, custoCarta, limitePreparar, soma, valorPistas,
} from './regras';
import type { Carta, EstadoWanted, Jogador, ProcuradoAtivo } from './tipos';

export interface Jogada { move: string; args: unknown[] }

const AMOSTRAS = 60;
const DECK = criarDeck();
const sortear = <T,>(xs: T[], rnd: () => number) => xs[Math.floor(rnd() * xs.length)];

function subconjuntos<T>(xs: T[]): T[][] {
  return Array.from({ length: 1 << xs.length }, (_, m) => xs.filter((_, i) => m & (1 << i)));
}

/** Menor pagamento que alcança `alvo`; null se não for possível. */
export function menorPagamento(cartas: Carta[], alvo: number, valor: (c: Carta) => number = (c) => c.nivel): Carta[] | null {
  let melhor: Carta[] | null = null;
  let melhorTotal = Infinity;
  for (const s of subconjuntos(cartas)) {
    const t = soma(s.map(valor));
    if (t >= alvo && (t < melhorTotal || (t === melhorTotal && s.length < melhor!.length))) { melhor = s; melhorTotal = t; }
  }
  return melhor;
}

/** Chance estimada de vitória, sorteando valores para as cartas que o bot não viu. */
export function chanceDeVitoria(j: Jogador, alvo: ProcuradoAtivo, rnd: () => number, bens = j.bens, capangas = j.capangas): number {
  let vitorias = 0;
  for (let i = 0; i < AMOSTRAS; i++) {
    const r = calcularCacada({
      personagem: j.personagem!, premios: j.premios, bens, capangas, procurado: alvo.id,
      anexadas: alvo.anexadas.map((a) => (a.carta.nivel ? a.carta : sortear(DECK, rnd))),
      topo: [sortear(DECK, rnd), sortear(DECK, rnd), sortear(DECK, rnd)],
    });
    if (r.venceu) vitorias++;
  }
  return vitorias / AMOSTRAS;
}

const ativosDe = (G: EstadoWanted) => G.ativos.flatMap((a, posicao) => (a ? [{ a, posicao }] : []));

/** Quanto vale ter a carta na mão, considerando o que falta ao jogador. */
function utilidade(c: Carta, j: Jogador, G: EstadoWanted): number {
  const pistas = valorPistas(j.mao.filter((x) => serveComo(x, 'pista')), j.personagem);
  const dinheiro = soma(j.mao.filter((x) => x.tipo === 'dinheiro').map((x) => x.nivel));
  switch (c.tipo) {
    case 'pista': return c.nivel * (pistas >= 13 ? 0.5 : 1.3);
    case 'dinheiro': return c.nivel * (dinheiro >= 18 ? 0.5 : 1.1);
    case 'capanga': return c.nivel === 1 ? 1.5 : c.nivel * 0.9;
    case 'bem':
      if (ehCavalo(c)) return j.bens.some(ehCavalo) ? 1 : ativosDe(G).some(({ a }) => a.id === 'clint') ? 6 : 2;
      return c.nivel * (bensNoLimite(j.bens) >= LIMITE_BENS ? 0.6 : 1);
  }
}

function melhorCompra(G: EstadoWanted, j: Jogador, rnd: () => number): { jogada: Jogada; ganho: number } | null {
  const baixaveis = j.mao.filter((c) => c.tipo === 'bem' || (c.tipo === 'capanga' && c.nivel > 1));
  const dinheiro = j.mao.filter((c) => serveComo(c, 'dinheiro'));
  const caixa = soma(dinheiro.map((c) => c.nivel));
  const forca = (bens: Carta[], capangas: Carta[]) =>
    ativosDe(G).reduce((t, { a }) => t + chanceDeVitoria(j, a, rnd, bens, capangas) * PROCURADOS[a.id].pf, 0) * 6
    + soma(bens.map((b) => b.nivel)) + soma(capangas.map((c) => c.nivel)) * 0.6;
  const candidatas = subconjuntos(baixaveis)
    .filter((s) => s.length && soma(s.map((c) => custoCarta(c, j.personagem))) <= caixa)
    .filter((s) => bensNoLimite([...j.bens, ...s.filter((c) => c.tipo === 'bem')]) <= LIMITE_BENS + 1)
    .sort((a, b) => soma(b.map((c) => c.nivel)) - soma(a.map((c) => c.nivel)))
    .slice(0, 6);
  const base = forca(j.bens, j.capangas);
  let melhor: { jogada: Jogada; ganho: number } | null = null;
  for (const s of candidatas) {
    const bens = manterMelhoresBens([...j.bens, ...s.filter((c) => c.tipo === 'bem')]);
    const ganho = forca(bens, [...j.capangas, ...s.filter((c) => c.tipo === 'capanga')]) - base;
    if (ganho > (melhor?.ganho ?? 2)) {
      const pago = menorPagamento(dinheiro, soma(s.map((c) => custoCarta(c, j.personagem))))!;
      melhor = { ganho, jogada: { move: 'comprar', args: [s.map((c) => c.id), pago.map((c) => c.id), []] } };
    }
  }
  return melhor;
}

function manterMelhoresBens(bens: Carta[]): Carta[] {
  const outros = bens.filter((b) => !ehCavalo(b)).sort((a, b) => b.nivel - a.nivel);
  const ficam = outros.slice(0, LIMITE_BENS);
  // Guarda ao menos uma arma, se houver (Boone exige).
  const arma = outros.find(ehArma);
  if (arma && !ficam.some(ehArma)) ficam[ficam.length - 1] = arma;
  return [...bens.filter(ehCavalo), ...ficam];
}

function agir(G: EstadoWanted, j: Jogador, rnd: () => number): Jogada {
  const pistas = j.mao.filter((c) => serveComo(c, 'pista'));
  const valorPista = (c: Carta) => valorPistas([c], j.personagem);
  // Quanto mais perto do fim, menos sentido há em esperar.
  const corte = G.totalProcurados - G.cacados <= 2 ? 0.55 : 0.7;

  let caca: { jogada: Jogada; valor: number } | null = null;
  let duvida: Jogada | null = null;
  for (const { a, posicao } of ativosDe(G)) {
    const pago = menorPagamento(pistas, PROCURADOS[a.id].pistas, valorPista);
    if (!pago) continue;
    const chance = chanceDeVitoria(j, a, rnd);
    const valor = chance * PROCURADOS[a.id].pf;
    if (chance >= corte && valor > (caca?.valor ?? 0)) caca = { valor, jogada: { move: 'cacar', args: [posicao, pago.map((c) => c.id)] } };
    const oculta = a.anexadas.findIndex((x) => !x.carta.nivel);
    if (chance > 0.35 && chance < 0.85 && oculta >= 0) duvida = { move: 'investigar', args: [posicao, oculta] };
  }
  if (caca) return caca.jogada;
  if (duvida && !G.investigou && G.acoes === 2) return duvida;

  const compra = melhorCompra(G, j, rnd);
  if (compra) return compra.jogada;

  const posicoes = G.mercado.flatMap((c, i) => (c ? [i] : []));
  const limite = limitePreparar(j.personagem);
  let escolha: number[] = [];
  let valor = 0;
  for (const s of subconjuntos(posicoes)) {
    const cartas = s.map((i) => G.mercado[i]!);
    if (!s.length || soma(cartas.map((c) => c.nivel)) > limite) continue;
    const v = soma(cartas.map((c) => utilidade(c, j, G)));
    if (v > valor) { valor = v; escolha = s; }
  }
  if ((!escolha.length || valor < 7) && !G.explorou && G.acoes === 2) return { move: 'explorar', args: [] };
  if (escolha.length) return { move: 'preparar', args: [escolha] };
  return { move: 'encerrarAcoes', args: [] };
}

/** Decide a próxima jogada usando apenas a visão do próprio jogador. */
export function decidir(G: EstadoWanted, ctx: Ctx, id: string, rnd: () => number = Math.random): Jogada {
  const j = G.jogadores[id];
  const melhorDoMercado = () => {
    const i = G.mercado
      .flatMap((c, k) => (c ? [{ k, v: utilidade(c, j, G) }] : []))
      .sort((a, b) => b.v - a.v)[0];
    return i && i.v > 5.5 ? i.k : G.deck.length || !i ? 'deck' : i.k;
  };
  if (ctx.phase === 'saque') return { move: 'sacarInicial', args: [melhorDoMercado()] };

  const pendencia = G.pendencias[0];
  if (ctx.phase === 'selecao' || pendencia?.tipo === 'novoPersonagem') return { move: 'escolherPersonagem', args: [sortear(j.opcoes, rnd)] };
  switch (pendencia?.tipo) {
    case 'sorteGrande': return { move: 'sorteGrande', args: [melhorDoMercado()] };
    case 'descartarBens': {
      const ficam = manterMelhoresBens(j.bens);
      return { move: 'descartar', args: [j.bens.filter((b) => !ficam.includes(b)).map((b) => b.id)] };
    }
    case 'descartarMao': {
      const piores = [...j.mao].sort((a, b) => utilidade(a, j, G) - utilidade(b, j, G)).slice(0, j.mao.length - LIMITE_MAO);
      return { move: 'descartar', args: [piores.map((c) => c.id)] };
    }
    case 'manterCapangas': {
      const dinheiro = j.mao.filter((c) => c.tipo === 'dinheiro');
      for (const c of [...j.capangas].sort((a, b) => b.nivel - a.nivel)) {
        const pago = menorPagamento(dinheiro, c.nivel);
        if (c.nivel >= 5 && pago && soma(pago.map((x) => x.nivel)) <= c.nivel + 1) return { move: 'manterCapangas', args: [[c.id], pago.map((x) => x.id)] };
      }
      return { move: 'manterCapangas', args: [[], []] };
    }
    case 'derrota': {
      const pior = [...j.premios].sort((a, b) => PROCURADOS[a].pf - PROCURADOS[b].pf)[0];
      const patrimonio = soma([...j.mao, ...j.bens].map((c) => c.nivel));
      // Entrega um prêmio barato só se tiver muito a perder.
      return { move: 'resolverDerrota', args: [PROCURADOS[pior].pf === 1 && patrimonio > 25 ? pior : null] };
    }
  }
  return agir(G, j, rnd);
}

