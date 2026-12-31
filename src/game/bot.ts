import type { Ctx } from 'boardgame.io';
import { PROCURADOS, criarDeck, ehArma, ehCavalo, serveComo } from './cartas';
import { combinacoes, eventosLiberados, nivelDaMao } from './eventos';
import {
  LIMITE_BENS, LIMITE_MAO, PISTAS_CARNICAL, bensNoLimite, calcularCacada, capangaDoCoveiro, custoCarta, limitePreparar, soma, valorPistas,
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
export function chanceDeVitoria(j: Jogador, alvo: ProcuradoAtivo, rnd: () => number, bens = j.bens, capangas = j.capangas, bonusCacador = 0, bonusProcurado = 0, extra?: Carta): number {
  let vitorias = 0;
  for (let i = 0; i < AMOSTRAS; i++) {
    const r = calcularCacada({
      personagem: j.personagem!, premios: j.premios, bens, capangas, procurado: alvo.id, bonusCacador, bonusProcurado, pistasExtras: true,
      anexadas: [...alvo.anexadas.map((a) => (a.carta.nivel ? a.carta : sortear(DECK, rnd))), ...(extra ? [extra] : [])],
      topo: [sortear(DECK, rnd), sortear(DECK, rnd), sortear(DECK, rnd)],
    });
    if (r.venceu) vitorias++;
  }
  return vitorias / AMOSTRAS;
}

/** Capanga que o Coveiro trará do descarte se for caçado agora. */
const reforco = (G: EstadoWanted, a: ProcuradoAtivo) => (a.id === 'coveiro' ? capangaDoCoveiro(G) : undefined);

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
    ativosDe(G).reduce((t, { a }) => t + chanceDeVitoria(j, a, rnd, bens, capangas, 0, 0, reforco(G, a)) * PROCURADOS[a.id].pf, 0) * 6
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

/** Maior par que sobra na mão depois de pagar as pistas. */
const melhorPar = (G: EstadoWanted, mao: Carta[]) => (eventosLiberados(G) ? (combinacoes('par', mao)[0]?.[0].nivel ?? 0) : 0);

/** Eventos do próprio turno, jogados só quando compensam as cartas gastas. */
function eventoDoTurno(G: EstadoWanted, id: string): Jogada | null {
  if (!eventosLiberados(G)) return null;
  const j = G.jogadores[id];
  const ids = (cs: Carta[]) => cs.map((c) => c.id);
  const rivais = G.ordem.filter((p) => p !== id).map((p) => ({ p, r: G.jogadores[p] }));

  for (const quadra of combinacoes('quadra', j.mao)) {
    if (G.cooperativo) {
      const posicao = G.ativos.findIndex((a) => a && a.anexadas.some((x) => x.revelada) && a.anexadas.filter((x) => !x.revelada).length === 1);
      if (posicao >= 0) return { move: 'eventoQuadra', args: [ids(quadra), posicao] };
    } else {
      const perda = soma(rivais.flatMap(({ r }) => [...r.bens, ...r.capangas]).map((c) => c.nivel).filter((n) => n <= nivelDaMao(quadra)));
      if (perda >= 12) return { move: 'eventoQuadra', args: [ids(quadra)] };
    }
  }
  if (!G.cooperativo) {
    for (const pares of combinacoes('doisPares', j.mao)) {
      const alvo = rivais
        .flatMap(({ p, r }) => r.bens.map((b) => ({ p, b })))
        .filter(({ b }) => b.nivel >= 6 && b.nivel <= nivelDaMao(pares) && manterMelhoresBens([...j.bens, b]).includes(b))
        .sort((a, b) => b.b.nivel - a.b.nivel)[0];
      if (alvo) return { move: 'eventoFurto', args: [ids(pares), alvo.p, alvo.b.id] };
    }
  }
  const flush = combinacoes('flush', j.mao).find((cs) => cs[0].tipo !== 'pista');
  if (flush && G.acoes === 1 && j.mao.length >= 7) return { move: 'eventoAcoesExtras', args: [ids(flush)] };
  return null;
}

/** Straight como dinheiro: compra o que der com as cartas que não estão na sequência. */
function compraComSequencia(G: EstadoWanted, j: Jogador): Jogada | null {
  if (!eventosLiberados(G)) return null;
  for (const seq of combinacoes('straight', j.mao)) {
    const verba = soma(seq.map((c) => c.nivel));
    const livres = j.mao.filter((c) => !seq.includes(c) && (c.tipo === 'bem' || (c.tipo === 'capanga' && c.nivel > 1)));
    const melhor = subconjuntos(livres)
      .filter((s) => soma(s.map((c) => custoCarta(c, j.personagem))) <= verba && bensNoLimite([...j.bens, ...s.filter((c) => c.tipo === 'bem')]) <= LIMITE_BENS)
      .sort((a, b) => soma(b.map((c) => c.nivel)) - soma(a.map((c) => c.nivel)))[0];
    if (melhor && soma(melhor.map((c) => c.nivel)) >= 12) return { move: 'comprar', args: [melhor.map((c) => c.id), [], [], seq.map((c) => c.id)] };
  }
  return null;
}

function agir(G: EstadoWanted, ctx: Ctx, id: string, rnd: () => number): Jogada {
  const j = G.jogadores[id];
  const evento = eventoDoTurno(G, id);
  if (evento) return evento;
  const pistas = j.mao.filter((c) => serveComo(c, 'pista'));
  const valorPista = (c: Carta) => valorPistas([c], j.personagem);
  // Quanto mais perto do fim, menos sentido há em esperar.
  // Em partidas arrastadas, o bot aceita cada vez mais risco, para que a caçada não pare.
  const restantes = G.totalProcurados - G.cacados - G.caos.length;
  const rodada = ctx.turn / ctx.numPlayers;
  const corteBase = G.cooperativo ? 0.6 : restantes <= 2 ? 0.55 : 0.7;
  // Só resta o Necromante: esperar o deixa mais forte, e uma derrota o faz perder os capangas acumulados.
  const soNecromante = !G.cooperativo && ativosDe(G).every(({ a }) => a.id === 'necromante');
  const corte = Math.max(0, corteBase - (soNecromante ? 0.08 * Math.max(0, rodada - 8) : 0.04 * Math.max(0, rodada - 20)));

  let caca: { jogada: Jogada; valor: number } | null = null;
  let duvida: Jogada | null = null;
  for (const { a, posicao } of ativosDe(G)) {
    let pago = menorPagamento(pistas, PROCURADOS[a.id].pistas, valorPista);
    let trinca: Carta[] = [];
    if (!pago && G.cooperativo && eventosLiberados(G)) {
      for (const t of combinacoes('trinca', j.mao)) {
        pago = menorPagamento(pistas.filter((c) => !t.includes(c)), PROCURADOS[a.id].pistas - valorPistas(t, j.personagem), valorPista);
        if (pago) { trinca = t; break; }
      }
    }
    if (!pago) continue;
    const gastas = [...pago, ...trinca];
    // O Carniçal exige mais 2 pistas durante a caçada.
    if (a.id === 'carnical' && pistas.filter((c) => !gastas.includes(c)).length < PISTAS_CARNICAL) continue;
    const chance = chanceDeVitoria(j, a, rnd, j.bens, j.capangas, melhorPar(G, j.mao.filter((c) => !gastas.includes(c))), 0, reforco(G, a));
    const valor = chance * PROCURADOS[a.id].pf;
    if (chance >= corte && valor > (caca?.valor ?? -1)) caca = { valor, jogada: { move: 'cacar', args: [posicao, pago.map((c) => c.id), trinca.map((c) => c.id)] } };
    const oculta = a.anexadas.findIndex((x) => !x.carta.nivel);
    if (chance > 0.35 && chance < 0.85 && oculta >= 0) duvida = { move: 'investigar', args: [posicao, oculta] };
  }
  if (caca) return caca.jogada;
  if (duvida && !G.investigou && G.acoes === 2) return duvida;

  const compra = melhorCompra(G, j, rnd);
  if (compra) return compra.jogada;
  const comSequencia = compraComSequencia(G, j);
  if (comSequencia) return comSequencia;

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

/** Com as cartas reveladas, gasta o mínimo de eventos que garante a vitória; se nenhum bastar, não gasta nada. */
function decidirNaCacada(G: EstadoWanted, j: Jogador): Jogada {
  const { posicao, topo, ...bonus } = G.cacada!;
  const alvo = G.ativos[posicao]!;
  const anexadas = alvo.anexadas.map((a) => a.carta);
  const calcular = (extra: Partial<Parameters<typeof calcularCacada>[0]> = {}) => calcularCacada({
    personagem: j.personagem!, premios: j.premios, bens: j.bens, capangas: j.capangas, procurado: alvo.id, anexadas, topo, ...bonus, ...extra,
  });
  const concluir: Jogada = { move: 'concluirCacada', args: [] };
  if (alvo.id === 'carnical' && !bonus.pistasExtras) {
    const pagas = j.mao.filter((c) => serveComo(c, 'pista')).sort((a, b) => a.nivel - b.nivel).slice(0, PISTAS_CARNICAL);
    if (pagas.length < PISTAS_CARNICAL) return concluir;
    // Só paga se, com as cartas que sobram, der para vencer.
    const depois = { ...j, mao: j.mao.filter((c) => !pagas.includes(c)) };
    const vale = calcular({ pistasExtras: true }).venceu
      || decidirNaCacada({ ...G, cacada: { ...G.cacada!, pistasExtras: true } }, depois).move !== 'concluirCacada';
    return vale ? { move: 'descartarPistas', args: [pagas.map((c) => c.id)] } : concluir;
  }
  if (calcular().venceu || !eventosLiberados(G)) return concluir;
  const ids = (cs: Carta[]) => cs.map((c) => c.id);
  const necromante = alvo.id === 'necromante';
  const pares = combinacoes('par', j.mao, necromante);
  // O Necromante fica com os capangas gastos no evento.
  const vence = (ps: Carta[][]) => calcular({
    bonusCacador: bonus.bonusCacador + soma(ps.map((p) => p[0].nivel)),
    anexadas: necromante ? [...anexadas, ...ps.flat().filter((c) => c.tipo === 'capanga')] : anexadas,
  }).venceu;
  const suficiente = pares.filter((p) => vence([p])).at(-1);
  if (suficiente) return { move: 'eventoNaCacada', args: ['par', ids(suficiente)] };
  const plano = combinacoes('straightFlush', j.mao)[0];
  if (plano && !bonus.anularAnexos && calcular({ anularAnexos: true }).venceu) return { move: 'eventoNaCacada', args: ['straightFlush', ids(plano)] };
  const cheia = G.cooperativo ? combinacoes('fullHouse', j.mao)[0] : undefined;
  if (cheia) {
    const indice = anexadas.findIndex((_, i) => calcular({ anexadas: anexadas.filter((__, k) => k !== i) }).venceu);
    if (indice >= 0) return { move: 'eventoNaCacada', args: ['fullHouse', ids(cheia), indice] };
  }
  if (pares.length > 1 && vence(pares)) return { move: 'eventoNaCacada', args: ['par', ids(pares[0])] };
  return concluir;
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
    case 'perdidoNoDeserto': {
      // Atrapalha apenas quem está na frente.
      const pf = (p: string) => soma(G.jogadores[p].premios.map((x) => PROCURADOS[x].pf));
      const lidera = G.ordem.every((p) => p === ctx.currentPlayer || pf(p) < pf(ctx.currentPlayer));
      return { move: 'eventoPerdido', args: [lidera ? combinacoes('fullHouse', j.mao)[0].map((c) => c.id) : null] };
    }
    case 'emboscada': {
      const cacador = G.jogadores[ctx.currentPlayer];
      const alvo = G.ativos[G.cacada!.posicao]!;
      const antes = chanceDeVitoria(cacador, alvo, rnd, cacador.bens, cacador.capangas, 0, G.cacada!.bonusProcurado);
      for (const t of combinacoes('trinca', j.mao).reverse()) {
        const depois = chanceDeVitoria(cacador, alvo, rnd, cacador.bens, cacador.capangas, 0, G.cacada!.bonusProcurado + nivelDaMao(t));
        if (antes - depois >= 0.35) return { move: 'eventoEmboscada', args: [t.map((c) => c.id)] };
      }
      return { move: 'eventoEmboscada', args: [null] };
    }
    case 'cacadaRevelada': return decidirNaCacada(G, j);
    case 'avanco': {
      // Evita ataques; quando não dá, deixa atacar quem vale menos.
      const opcoes = ativosDe(G)
        .map(({ a, posicao }) => ({ posicao, a, ocultas: a.anexadas.flatMap((x, i) => (x.revelada ? [] : [i])) }))
        .filter((o) => o.ocultas.length)
        .sort((x, y) => Number(x.ocultas.length === 1) - Number(y.ocultas.length === 1)
          || (x.ocultas.length === 1 ? PROCURADOS[x.a.id].pf - PROCURADOS[y.a.id].pf : y.ocultas.length - x.ocultas.length));
      return { move: 'avancoProcurado', args: [opcoes[0].posicao, opcoes[0].ocultas[0]] };
    }
    case 'perderPremio': return { move: 'entregarPremio', args: [[...j.premios].sort((a, b) => PROCURADOS[a].pf - PROCURADOS[b].pf)[0]] };
    case 'reuniao': return { move: 'encerrarReuniao', args: [] };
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
  return agir(G, ctx, id, rnd);
}

