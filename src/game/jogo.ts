import type { Ctx, FnContext, Game, MoveFn } from 'boardgame.io';
import { INVALID_MOVE, Stage } from 'boardgame.io/core';
import { PERSONAGENS, PROCURADOS, criarDeck, nomeCarta } from './cartas';
import { compararMaos, melhorMao } from './poker';
import {
  LIMITE_BENS, LIMITE_MAO, TAMANHO_MERCADO, bensNoLimite, calcularCacada, custoCarta, jogadorSorteGrande,
  limitePreparar, podeCacar, podePagar, quemDecide, soma, totalPF, valorDinheiro,
} from './regras';
import type { Carta, CartaAnexada, EstadoWanted, FimDeJogo, Jogador, ModoPartida, PersonagemId, ProcuradoId } from './tipos';

type Contexto = FnContext<EstadoWanted>;
type Mover = MoveFn<EstadoWanted>;

const TOTAL_PROCURADOS: Record<ModoPartida, number> = { rapido: 5, padrao: 7, lendario: 12 };
export const OCULTA = 'oculta';

// ---------- Auxiliares de estado ----------

const nomeJogador = (G: EstadoWanted, p: string) => {
  const id = G.jogadores[p].personagem;
  return id ? PERSONAGENS[id].nome : `Jogador ${Number(p) + 1}`;
};
const anotar = (G: EstadoWanted, texto: string) => {
  G.registro.push(texto);
  if (G.registro.length > 120) G.registro.shift();
};

/** Compra do topo; se o deck acabar, o descarte é embaralhado e vira o novo deck. */
function comprarDoDeck(G: EstadoWanted, random: Contexto['random']): Carta | null {
  if (!G.deck.length && G.descarte.length) {
    G.deck = random.Shuffle(G.descarte);
    G.descarte = [];
    anotar(G, 'O deck acabou: o descarte foi embaralhado e virou o novo deck.');
  }
  return G.deck.shift() ?? null;
}

function reporMercado(G: EstadoWanted, random: Contexto['random']) {
  for (let i = 0; i < TAMANHO_MERCADO; i++) G.mercado[i] ??= comprarDoDeck(G, random);
}

/** Cartas ocultas do procurado: J = 1, Q = 2, K = 3. */
function anexarOcultas(G: EstadoWanted, id: ProcuradoId, random: Contexto['random']): CartaAnexada[] {
  const anexadas: CartaAnexada[] = [];
  for (let i = 0; i < PROCURADOS[id].pf; i++) {
    const carta = comprarDoDeck(G, random);
    if (carta) anexadas.push({ carta, vistaPor: [] });
  }
  return anexadas;
}

function revelarProcurado(G: EstadoWanted, posicao: number, random: Contexto['random']) {
  const id = G.deckProcurados.shift();
  if (!id) { G.ativos[posicao] = null; return; }
  G.ativos[posicao] = { id, anexadas: anexarOcultas(G, id, random) };
  anotar(G, `${PROCURADOS[id].nome} está à solta!`);
}

/** Separa de `origem` as cartas pedidas; null se houver id repetido ou inexistente. */
function escolher(origem: Carta[], ids: unknown): Carta[] | null {
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length) return null;
  const cartas = ids.map((id) => origem.find((c) => c.id === id));
  return cartas.every((c) => c !== undefined) ? (cartas as Carta[]) : null;
}
const sem = (origem: Carta[], fora: Carta[]) => origem.filter((c) => !fora.some((f) => f.id === c.id));

function verificarLimites(G: EstadoWanted, p: string) {
  const j = G.jogadores[p];
  if (bensNoLimite(j.bens) > LIMITE_BENS) G.pendencias.push({ tipo: 'descartarBens', jogador: p });
  if (j.mao.length > LIMITE_MAO) G.pendencias.push({ tipo: 'descartarMao', jogador: p });
}

/** Passo 10 da caçada: descarta os capangas, ou pergunta se o jogador puder pagar por algum. */
function encerrarCapangas(G: EstadoWanted, p: string) {
  const j = G.jogadores[p];
  if (j.capangas.length) G.pendencias.push({ tipo: 'manterCapangas', jogador: p });
}

/** Depois de cada jogada: passa para a Sorte Grande e, por fim, para o próximo turno. */
function avancar({ G, ctx, events, random }: Contexto) {
  while (G.pendencias.length === 0) {
    if (G.cacados >= G.totalProcurados || G.acoes > 0) return;
    if (G.acoes === -1) { events.endTurn(); return; }
    G.acoes = -1; // -1: ações encerradas e Sorte Grande já oferecida
    reporMercado(G, random);
    if (G.mercado.some(Boolean) || G.deck.length)
      G.pendencias.push({ tipo: 'sorteGrande', jogador: jogadorSorteGrande(G, ctx.currentPlayer) });
  }
}

const naAcao = ({ G, ctx, playerID }: Contexto & { playerID: string }) =>
  ctx.phase === 'jogo' && playerID === ctx.currentPlayer && G.pendencias.length === 0 && G.acoes > 0;

const comPendencia = ({ G, playerID }: { G: EstadoWanted; playerID: string }, tipo: EstadoWanted['pendencias'][number]['tipo']) =>
  G.pendencias[0]?.tipo === tipo && G.pendencias[0].jogador === playerID;

const proximaFase = (c: Contexto, fase: string) =>
  c.ctx.playOrderPos === c.ctx.numPlayers - 1 ? c.events.setPhase(fase) : c.events.endTurn();

// ---------- Jogadas ----------

const escolherPersonagem: Mover = (c, id: PersonagemId) => {
  const { G, ctx, playerID } = c;
  const j = G.jogadores[playerID];
  if (!j.opcoes.includes(id)) return INVALID_MOVE;
  if (ctx.phase === 'selecao') {
    if (playerID !== ctx.currentPlayer) return INVALID_MOVE;
  } else if (!comPendencia(c, 'novoPersonagem')) return INVALID_MOVE;

  G.pilhaPersonagens.push(...j.opcoes.filter((o) => o !== id));
  j.opcoes = [];
  j.personagem = id;
  anotar(G, `${PERSONAGENS[id].nome} entra em cena (Jogador ${Number(playerID) + 1}).`);
  if (ctx.phase === 'selecao') return proximaFase(c, 'saque');
  G.pendencias = [];
  c.events.endTurn(); // Derrota, opção B: o turno termina imediatamente.
};

const sacarInicial: Mover = (c, origem: number | 'deck') => {
  const { G, ctx, playerID, random } = c;
  if (ctx.phase !== 'saque' || playerID !== ctx.currentPlayer) return INVALID_MOVE;
  const carta = origem === 'deck' ? comprarDoDeck(G, random) : G.mercado[origem];
  if (!carta) return INVALID_MOVE;
  if (origem !== 'deck') G.mercado[origem] = null;
  G.jogadores[playerID].mao.push(carta);
  if (--G.saquesIniciais > 0) return;
  reporMercado(G, random);
  proximaFase(c, 'jogo');
};

const preparar: Mover = (c, posicoes: number[]) => {
  const { G, playerID, random } = c;
  if (!naAcao(c) || !Array.isArray(posicoes) || !posicoes.length || new Set(posicoes).size !== posicoes.length) return INVALID_MOVE;
  const cartas = posicoes.map((i) => G.mercado[i]);
  if (cartas.some((x) => !x)) return INVALID_MOVE;
  const j = G.jogadores[playerID];
  if (soma(cartas.map((x) => x!.nivel)) > limitePreparar(j.personagem)) return INVALID_MOVE;
  j.mao.push(...(cartas as Carta[]));
  for (const i of posicoes) G.mercado[i] = null;
  reporMercado(G, random);
  G.acoes--;
  anotar(G, `${nomeJogador(G, playerID)} se prepara: ${cartas.map((x) => nomeCarta(x!)).join(', ')}.`);
  verificarLimites(G, playerID);
  avancar(c);
};

const comprar: Mover = (c, idsBaixar: string[], idsDinheiro: string[], idsVender: string[] = []) => {
  const { G, playerID } = c;
  if (!naAcao(c)) return INVALID_MOVE;
  const j = G.jogadores[playerID];
  const baixar = escolher(j.mao, idsBaixar);
  const dinheiro = escolher(j.mao, idsDinheiro);
  const vender = escolher(j.bens, idsVender);
  if (!baixar?.length || !dinheiro || !vender) return INVALID_MOVE;
  if (baixar.some((x) => x.tipo !== 'bem' && x.tipo !== 'capanga')) return INVALID_MOVE;
  if (!podePagar(dinheiro, 'dinheiro') || baixar.some((x) => dinheiro.includes(x))) return INVALID_MOVE;
  const custo = soma(baixar.map((x) => custoCarta(x, j.personagem)));
  if (valorDinheiro(dinheiro) + valorDinheiro(vender) < custo) return INVALID_MOVE;

  j.mao = sem(sem(j.mao, baixar), dinheiro);
  j.bens = sem(j.bens, vender);
  G.descarte.push(...dinheiro, ...vender);
  j.bens.push(...baixar.filter((x) => x.tipo === 'bem'));
  j.capangas.push(...baixar.filter((x) => x.tipo === 'capanga'));
  G.acoes--;
  anotar(G, `${nomeJogador(G, playerID)} compra ${baixar.map(nomeCarta).join(', ')} por ${custo}.`);
  verificarLimites(G, playerID);
  avancar(c);
};

const explorar: Mover = (c) => {
  const { G, playerID, random } = c;
  if (!naAcao(c) || G.explorou) return INVALID_MOVE;
  G.descarte.push(...G.mercado.filter((x) => x !== null));
  G.mercado = Array(TAMANHO_MERCADO).fill(null);
  reporMercado(G, random);
  G.explorou = true;
  G.acoes--;
  anotar(G, `${nomeJogador(G, playerID)} explora: mercado renovado.`);
  avancar(c);
};

const investigar: Mover = (c, posicao: number, indice: number) => {
  const { G, playerID } = c;
  const anexada = G.ativos[posicao]?.anexadas[indice];
  if (!naAcao(c) || G.investigou || !anexada || anexada.vistaPor.includes(playerID)) return INVALID_MOVE;
  anexada.vistaPor.push(playerID);
  G.investigou = true;
  G.acoes--;
  anotar(G, `${nomeJogador(G, playerID)} investiga ${PROCURADOS[G.ativos[posicao]!.id].nome}.`);
  avancar(c);
};

const cacar: Mover = (c, posicao: number, idsPistas: string[]) => {
  const { G, ctx, playerID, random } = c;
  if (!naAcao(c)) return INVALID_MOVE;
  const j = G.jogadores[playerID];
  const pistas = escolher(j.mao, idsPistas);
  if (!pistas || !podeCacar(G, j, posicao, pistas)) return INVALID_MOVE;
  const alvo = G.ativos[posicao]!;
  const { nome } = PROCURADOS[alvo.id];

  j.mao = sem(j.mao, pistas);
  G.descarte.push(...pistas);
  G.acoes--;
  const anexadas = alvo.anexadas.map((a) => a.carta);

  const topo: Carta[] = [];
  if (alvo.id === 'ezekiel') {
    for (let i = 0; i < 3; i++) {
      const carta = comprarDoDeck(G, random);
      if (carta) topo.push(carta);
    }
    G.deck.unshift(...random.Shuffle(topo));
  }

  const r = calcularCacada({
    personagem: j.personagem!, premios: j.premios, bens: j.bens, capangas: j.capangas, procurado: alvo.id, anexadas, topo,
  });
  G.ultimaCacada = {
    ...r, numero: (G.ultimaCacada?.numero ?? 0) + 1, jogador: playerID, personagem: j.personagem!, procurado: alvo.id, anexadas, topo,
  };
  // A Dinamite é descartada após ser ativada, junto com as perdas causadas pelo procurado.
  const gastas = [...j.bens, ...j.capangas].filter(
    (x) => r.perdidas.some((p) => p.id === x.id) || (x.tipo === 'bem' && x.nivel === 10),
  );
  j.bens = sem(j.bens, gastas);
  j.capangas = sem(j.capangas, gastas);
  G.descarte.push(...gastas);

  const placar = `${r.totalCacador} a ${r.totalProcurado}`;
  if (!r.venceu) {
    anotar(G, `${nomeJogador(G, playerID)} cai diante de ${nome} (${placar}).`);
    // As cartas reveladas são trocadas por novas ocultas. Se ficassem, um procurado com cartas
    // altas (sobretudo Mabel) poderia se tornar invencível e a partida nunca terminaria.
    G.descarte.push(...anexadas);
    alvo.anexadas = anexarOcultas(G, alvo.id, random);
    if (j.premios.length) G.pendencias.push({ tipo: 'derrota', jogador: playerID });
    else trocarPersonagem(G, playerID, random);
    return;
  }

  anotar(G, `${nomeJogador(G, playerID)} vence ${nome} por ${placar}!`);
  j.premios.push(alvo.id);
  G.cacados++;
  j.bens.push(...anexadas.filter((x) => x.tipo === 'bem'));
  j.mao.push(...anexadas.filter((x) => x.tipo === 'pista' || x.tipo === 'dinheiro'));
  G.descarte.push(...anexadas.filter((x) => x.tipo === 'capanga'));
  G.ativos[posicao] = null;
  if (G.cacados >= G.totalProcurados) return; // Fim imediato (ver endIf).
  revelarProcurado(G, posicao, random);
  verificarLimites(G, ctx.currentPlayer);
  encerrarCapangas(G, playerID);
  avancar(c);
};

/** Derrota, opção B: perde mão e área de jogo e escolhe entre 2 novos personagens. */
function trocarPersonagem(G: EstadoWanted, p: string, random: Contexto['random']) {
  const j = G.jogadores[p];
  G.descarte.push(...j.mao, ...j.bens, ...j.capangas);
  j.mao = [];
  j.bens = [];
  j.capangas = [];
  const pilha = random.Shuffle(G.pilhaPersonagens);
  j.opcoes = pilha.splice(0, 2);
  if (j.personagem) pilha.push(j.personagem);
  G.pilhaPersonagens = pilha;
  j.personagem = null;
  G.pendencias = [{ tipo: 'novoPersonagem', jogador: p }];
}

/** Derrota: informe um prêmio para descartar (opção A) ou null para trocar de personagem (opção B). */
const resolverDerrota: Mover = (c, premio: ProcuradoId | null) => {
  const { G, playerID, random } = c;
  if (!comPendencia(c, 'derrota')) return INVALID_MOVE;
  const j = G.jogadores[playerID];
  if (premio === null) return trocarPersonagem(G, playerID, random);
  if (!j.premios.includes(premio)) return INVALID_MOVE;
  // O prêmio descartado sai da partida e continua contando como procurado caçado.
  j.premios = j.premios.filter((x) => x !== premio);
  anotar(G, `${nomeJogador(G, playerID)} abre mão de ${PROCURADOS[premio].nome} para sobreviver.`);
  G.pendencias.shift();
  encerrarCapangas(G, playerID);
  avancar(c);
};

const manterCapangas: Mover = (c, idsManter: string[], idsDinheiro: string[]) => {
  const { G, playerID } = c;
  if (!comPendencia(c, 'manterCapangas')) return INVALID_MOVE;
  const j = G.jogadores[playerID];
  const manter = escolher(j.capangas, idsManter);
  const dinheiro = escolher(j.mao, idsDinheiro);
  if (!manter || !dinheiro || !podePagar(dinheiro, 'dinheiro')) return INVALID_MOVE;
  if (valorDinheiro(dinheiro) < valorDinheiro(manter) || (!manter.length && dinheiro.length)) return INVALID_MOVE;
  G.descarte.push(...dinheiro, ...sem(j.capangas, manter));
  j.mao = sem(j.mao, dinheiro);
  j.capangas = manter;
  G.pendencias.shift();
  avancar(c);
};

const descartar: Mover = (c, ids: string[]) => {
  const { G, playerID } = c;
  const j = G.jogadores[playerID];
  if (comPendencia(c, 'descartarMao')) {
    const cartas = escolher(j.mao, ids);
    if (!cartas || j.mao.length - cartas.length !== LIMITE_MAO) return INVALID_MOVE;
    j.mao = sem(j.mao, cartas);
    G.descarte.push(...cartas);
  } else if (comPendencia(c, 'descartarBens')) {
    const cartas = escolher(j.bens, ids);
    if (!cartas || bensNoLimite(sem(j.bens, cartas)) !== LIMITE_BENS || bensNoLimite(cartas) !== cartas.length) return INVALID_MOVE;
    j.bens = sem(j.bens, cartas);
    G.descarte.push(...cartas);
  } else return INVALID_MOVE;
  G.pendencias.shift();
  avancar(c);
};

const sorteGrande: Mover = (c, origem: number | 'deck') => {
  const { G, playerID, random } = c;
  if (!comPendencia(c, 'sorteGrande')) return INVALID_MOVE;
  const carta = origem === 'deck' ? comprarDoDeck(G, random) : G.mercado[origem];
  if (!carta) return INVALID_MOVE;
  if (origem !== 'deck') G.mercado[origem] = null;
  G.jogadores[playerID].mao.push(carta);
  reporMercado(G, random);
  anotar(G, `Sorte Grande: ${nomeJogador(G, playerID)} pega ${origem === 'deck' ? 'uma carta do deck' : nomeCarta(carta)}.`);
  G.pendencias.shift();
  verificarLimites(G, playerID);
  avancar(c);
};

const encerrarAcoes: Mover = (c) => {
  if (!naAcao(c)) return INVALID_MOVE;
  c.G.acoes = 0;
  avancar(c);
};

// ---------- Preparação, visão do jogador e fim ----------

function preparacao(numJogadores: number, modo: ModoPartida, random: Contexto['random']): EstadoWanted {
  const total = TOTAL_PROCURADOS[modo];
  const ids = Array.from({ length: numJogadores }, (_, i) => String(i));
  const primeiro = random.Die(numJogadores) - 1;
  const personagens = random.Shuffle(Object.keys(PERSONAGENS) as PersonagemId[]);
  const jogadores: Record<string, Jogador> = {};
  for (const id of ids) jogadores[id] = { personagem: null, opcoes: personagens.splice(0, 2), mao: [], bens: [], capangas: [], premios: [] };
  const G: EstadoWanted = {
    ordem: ids.map((_, i) => ids[(primeiro + i) % numJogadores]),
    deck: random.Shuffle(criarDeck()),
    descarte: [],
    mercado: Array(TAMANHO_MERCADO).fill(null),
    deckProcurados: random.Shuffle(Object.keys(PROCURADOS) as ProcuradoId[]).slice(0, total),
    ativos: [null, null, null],
    pilhaPersonagens: personagens,
    jogadores,
    totalProcurados: total,
    cacados: 0,
    acoes: 0,
    explorou: false,
    investigou: false,
    saquesIniciais: 0,
    pendencias: [],
    ultimaCacada: null,
    registro: [],
  };
  reporMercado(G, random);
  for (let i = 0; i < G.ativos.length; i++) revelarProcurado(G, i, random);
  return G;
}

const cartaOculta = (_: unknown, i: number): Carta => ({ id: `${OCULTA}-${i}`, tipo: 'pista', nivel: 0 });
const apagar = (cartas: Carta[]) => cartas.map(cartaOculta);

/** Remove do estado tudo o que o jogador não pode ver: decks, mãos alheias e cartas ocultas. */
export function visaoDoJogador({ G, playerID }: { G: EstadoWanted; ctx: Ctx; playerID: string | null }): EstadoWanted {
  return {
    ...G,
    deck: apagar(G.deck),
    deckProcurados: G.deckProcurados.map(() => OCULTA as ProcuradoId),
    ativos: G.ativos.map((a) => a && {
      ...a,
      anexadas: a.anexadas.map((x, i) =>
        playerID !== null && x.vistaPor.includes(playerID) ? x : { ...x, carta: cartaOculta(x, i) }),
    }),
    jogadores: Object.fromEntries(
      Object.entries(G.jogadores).map(([id, j]) => [id, id === playerID ? j : { ...j, mao: apagar(j.mao) }]),
    ),
  };
}

export function apurarFim(G: EstadoWanted): FimDeJogo | undefined {
  if (G.cacados < G.totalProcurados) return undefined;
  const pf = Object.fromEntries(G.ordem.map((p) => [p, totalPF(G.jogadores[p].premios)]));
  const topo = Math.max(...Object.values(pf));
  const lideres = G.ordem.filter((p) => pf[p] === topo);
  if (lideres.length === 1) return { vencedores: lideres, duelo: false, pf };
  const maos = new Map(lideres.map((p) => [p, melhorMao(G.jogadores[p].mao)]));
  const melhor = [...maos.values()].sort(compararMaos).at(-1)!;
  return { vencedores: lideres.filter((p) => compararMaos(maos.get(p)!, melhor) === 0), duelo: true, pf };
}

const segura = (move: Mover) => ({ move, client: false });

export function criarJogo(modo: ModoPartida = 'padrao', seed?: string | number): Game<EstadoWanted> {
  // Todos ficam ativos porque a Sorte Grande pode ser de outro jogador; cada jogada valida de quem é a vez.
  const activePlayers = { all: Stage.NULL };
  const ordem = (inverter: boolean) => ({
    first: () => 0,
    next: ({ ctx }: { ctx: Ctx }) => (ctx.playOrderPos + 1) % ctx.numPlayers,
    playOrder: ({ G }: { G: EstadoWanted }) => (inverter ? [...G.ordem].reverse() : [...G.ordem]),
  });
  return {
    name: 'wanted',
    seed,
    minPlayers: 2,
    maxPlayers: 4,
    disableUndo: true,
    setup: ({ ctx, random }) => preparacao(ctx.numPlayers, modo, random),
    playerView: visaoDoJogador,
    moves: {
      escolherPersonagem: segura(escolherPersonagem),
      sacarInicial: segura(sacarInicial),
      preparar: segura(preparar),
      comprar: segura(comprar),
      explorar: segura(explorar),
      investigar: segura(investigar),
      cacar: segura(cacar),
      encerrarAcoes: segura(encerrarAcoes),
      resolverDerrota: segura(resolverDerrota),
      manterCapangas: segura(manterCapangas),
      descartar: segura(descartar),
      sorteGrande: segura(sorteGrande),
    },
    phases: {
      selecao: { start: true, turn: { order: ordem(false), activePlayers } },
      saque: {
        turn: {
          order: ordem(true),
          activePlayers,
          // Mão inicial: 4, 3, 2 e 1 cartas, conforme a posição.
          onBegin: ({ G, ctx }) => { G.saquesIniciais = 4 - G.ordem.indexOf(ctx.currentPlayer); },
        },
      },
      jogo: {
        turn: {
          order: ordem(false),
          activePlayers,
          onBegin: ({ G }) => { G.acoes = 2; G.explorou = false; G.investigou = false; },
        },
      },
    },
    endIf: ({ G }) => apurarFim(G),
  };
}

export { quemDecide };
