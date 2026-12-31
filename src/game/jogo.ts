import type { Ctx, FnContext, Game, MoveFn } from 'boardgame.io';
import { INVALID_MOVE, Stage } from 'boardgame.io/core';
import { PERSONAGENS, PROCURADOS, criarDeck, ehDinamite, nomeCarta, serveComo } from './cartas';
import { NOME_MAO, eventosDoModo, eventosLiberados, formaMao, nivelDaMao, temMao } from './eventos';
import { compararMaos, melhorMao } from './poker';
import {
  INTERVALO_AVANCO, LIMITE_BENS, LIMITE_MAO, LIMITE_NECROMANTE, PISTAS_CARNICAL, TAMANHO_MERCADO, bensNoLimite, calcularCacada, capangaDoCoveiro, custoCarta, emJogo,
  menorEmJogo, jogadorSorteGrande,
  limitePreparar, placarGrupo, podeCacar, podePagar, soma, totalPF, valorDinheiro,
} from './regras';
import type { Carta, CartaAnexada, EstadoWanted, FimDeJogo, Jogador, ModoPartida, OpcoesJogo, PersonagemId, ProcuradoId, TipoEvento } from './tipos';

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

const anunciar = (G: EstadoWanted, p: string, tipo: TipoEvento) =>
  anotar(G, `${NOME_MAO[tipo]}! ${nomeJogador(G, p)} joga "${eventosDoModo(G.cooperativo)[tipo].nome}".`);

/** Adversários em sentido horário a partir do jogador. */
const rivaisEmOrdem = (G: EstadoWanted, p: string) => {
  const i = G.ordem.indexOf(p);
  return [...G.ordem.slice(i + 1), ...G.ordem.slice(0, i)];
};

/** Todos os procurados foram caçados ou atacaram. */
const acabou = (G: EstadoWanted) => G.cacados + G.caos.length >= G.totalProcurados;

const temEventoDeCacada = (G: EstadoWanted, p: string) =>
  temMao(G, 'par', p) || temMao(G, 'straightFlush', p) || (G.cooperativo && temMao(G, 'fullHouse', p));

/** Compra do topo; se o deck acabar, o descarte é embaralhado e vira o novo deck. */
function comprarDoDeck(G: EstadoWanted, random: Contexto['random']): Carta | null {
  if (!G.deck.length && G.descarte.length) {
    G.deck = random.Shuffle(G.descarte);
    G.descarte = [];
    anotar(G, 'O deck acabou: o descarte foi embaralhado e virou o novo deck.');
  }
  return G.deck.shift() ?? null;
}

/** Manda cartas para o descarte. Com o Necromante em jogo, os capangas vão para ele até o limite da partida, do maior para o menor. */
function descartarCartas(G: EstadoWanted, cartas: Carta[]) {
  const necromante = G.ativos.find((a) => a?.id === 'necromante');
  if (!necromante) { G.descarte.push(...cartas); return; }
  const capangas = cartas.filter((x) => x.tipo === 'capanga').sort((a, b) => b.nivel - a.nivel).slice(0, LIMITE_NECROMANTE - G.tomadosPeloNecromante);
  G.tomadosPeloNecromante += capangas.length;
  G.descarte.push(...sem(cartas, capangas));
  necromante.anexadas.push(...capangas.map((carta) => ({ carta, vistaPor: [], revelada: true, tomada: true })));
  if (capangas.length) anotar(G, `Necromante toma para si: ${capangas.map(nomeCarta).join(', ')}.`);
}

/** O Corvo e O Verme: a cada início de turno, some o bem ou o capanga de menor nível em jogo. */
function pragas(G: EstadoWanted, daVez: string, random: Contexto['random']) {
  for (const [id, tipo] of [['corvo', 'bem'], ['verme', 'capanga']] as const) {
    const menor = emJogo(G, id) ? menorEmJogo(G, tipo, daVez) : null;
    if (!menor) continue;
    const { carta, dono } = menor;
    if (dono === null) G.mercado[G.mercado.findIndex((x) => x?.id === carta.id)] = null;
    else {
      const area = tipo === 'bem' ? 'bens' : 'capangas';
      G.jogadores[dono][area] = sem(G.jogadores[dono][area], [carta]);
    }
    anotar(G, `${PROCURADOS[id].nome} faz sumir ${nomeCarta(carta)} ${dono === null ? 'do mercado' : `de ${nomeJogador(G, dono)}`}.`);
    descartarCartas(G, [carta]);
    reporMercado(G, random);
  }
}

function reporMercado(G: EstadoWanted, random: Contexto['random']) {
  for (let i = 0; i < TAMANHO_MERCADO; i++) G.mercado[i] ??= comprarDoDeck(G, random);
}

/** Cartas ocultas do procurado: J = 1, Q = 2, K = 3. */
function anexarOcultas(G: EstadoWanted, id: ProcuradoId, random: Contexto['random']): CartaAnexada[] {
  const anexadas: CartaAnexada[] = [];
  for (let i = 0; i < PROCURADOS[id].pf; i++) {
    const carta = comprarDoDeck(G, random);
    if (carta) anexadas.push({ carta, vistaPor: [], revelada: false });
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

/** Depois de cada jogada: Sorte Grande, avanço dos procurados (cooperativo) e próximo turno. */
function avancar(c: Contexto) {
  const { G, ctx, events, random } = c;
  while (G.pendencias.length === 0) {
    if (acabou(G) || G.acoes > 0) return;
    if (G.encerramento === 'nao') {
      G.encerramento = 'sorte';
      reporMercado(G, random);
      if (G.mercado.some(Boolean) || G.deck.length)
        G.pendencias.push({ tipo: 'sorteGrande', jogador: jogadorSorteGrande(G, ctx.currentPlayer) });
    } else if (G.encerramento === 'sorte' && G.cooperativo) {
      G.encerramento = 'avanco';
      if (--G.turnosAteAvanco > 0) continue;
      G.turnosAteAvanco = INTERVALO_AVANCO[G.dificuldade];
      if (G.ativos.some((a) => a?.anexadas.some((x) => !x.revelada))) G.pendencias.push({ tipo: 'avanco', jogador: ctx.currentPlayer });
    } else { events.endTurn(); return; }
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
  // Derrota, opção B: o turno termina imediatamente, sem Sorte Grande.
  G.pendencias = [];
  G.acoes = 0;
  G.encerramento = 'sorte';
  avancar(c);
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

const comprar: Mover = (c, idsBaixar: string[], idsDinheiro: string[], idsVender: string[] = [], idsSequencia: string[] = []) => {
  const { G, playerID } = c;
  if (!naAcao(c)) return INVALID_MOVE;
  const j = G.jogadores[playerID];
  const baixar = escolher(j.mao, idsBaixar);
  const dinheiro = escolher(j.mao, idsDinheiro);
  const vender = escolher(j.bens, idsVender);
  const sequencia = escolher(j.mao, idsSequencia);
  if (!baixar?.length || !dinheiro || !vender || !sequencia) return INVALID_MOVE;
  // Sorte grande (Straight): a soma da sequência vale como dinheiro.
  if (sequencia.length && !(eventosLiberados(G) && formaMao('straight', sequencia))) return INVALID_MOVE;
  if (sequencia.some((x) => baixar.includes(x) || dinheiro.includes(x))) return INVALID_MOVE;
  if (baixar.some((x) => x.tipo !== 'bem' && x.tipo !== 'capanga')) return INVALID_MOVE;
  if (!podePagar(dinheiro, 'dinheiro') || baixar.some((x) => dinheiro.includes(x))) return INVALID_MOVE;
  const custo = soma(baixar.map((x) => custoCarta(x, j.personagem)));
  if (valorDinheiro([...dinheiro, ...vender, ...sequencia]) < custo) return INVALID_MOVE;

  j.mao = sem(j.mao, [...baixar, ...dinheiro, ...sequencia]);
  j.bens = sem(j.bens, vender);
  descartarCartas(G, [...dinheiro, ...vender, ...sequencia]);
  if (sequencia.length) anunciar(G, playerID, 'straight');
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
  descartarCartas(G, G.mercado.filter((x) => x !== null));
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
  if (!naAcao(c) || G.investigou || !anexada || anexada.revelada || anexada.vistaPor.includes(playerID)) return INVALID_MOVE;
  // No cooperativo, o que um investiga todos ficam sabendo.
  anexada.vistaPor.push(...(G.cooperativo ? G.ordem : [playerID]));
  G.investigou = true;
  G.acoes--;
  anotar(G, `${nomeJogador(G, playerID)} investiga ${PROCURADOS[G.ativos[posicao]!.id].nome}.`);
  avancar(c);
};

/** Passos 1 e 2: escolher o procurado e pagar as pistas. */
const cacar: Mover = (c, posicao: number, idsPistas: string[], idsTrinca: string[] = []) => {
  const { G, playerID } = c;
  if (!naAcao(c)) return INVALID_MOVE;
  const j = G.jogadores[playerID];
  const pistas = escolher(j.mao, idsPistas);
  const trinca = escolher(j.mao, idsTrinca);
  if (!pistas || !trinca || pistas.some((x) => trinca.includes(x))) return INVALID_MOVE;
  // Cooperativo, Caçada implacável: a Trinca vale como pistas.
  if (trinca.length && !(G.cooperativo && eventosLiberados(G) && formaMao('trinca', trinca))) return INVALID_MOVE;
  if (!podeCacar(G, j, posicao, pistas, trinca)) return INVALID_MOVE;

  j.mao = sem(j.mao, [...pistas, ...trinca]);
  descartarCartas(G, [...pistas, ...trinca]);
  G.acoes--;
  if (trinca.length) anunciar(G, playerID, 'trinca');
  anotar(G, `${nomeJogador(G, playerID)} vai atrás de ${PROCURADOS[G.ativos[posicao]!.id].nome}.`);
  G.cacada = { posicao, bonusCacador: 0, bonusProcurado: 0, anularAnexos: false, pistasExtras: false, topo: [] };
  if (G.ativos[posicao]!.id === 'coveiro') {
    const capanga = capangaDoCoveiro(G);
    if (capanga) {
      G.descarte = sem(G.descarte, [capanga]);
      G.ativos[posicao]!.anexadas.push({ carta: capanga, vistaPor: [], revelada: true });
      anotar(G, `Coveiro desenterra ${nomeCarta(capanga)}.`);
    }
  }
  if (!G.cooperativo) {
    for (const p of rivaisEmOrdem(G, playerID)) if (temMao(G, 'trinca', p)) G.pendencias.push({ tipo: 'emboscada', jogador: p });
  }
  if (!G.pendencias.length) revelarCacada(c);
};

/** Passo 4: revela as cartas anexadas e, se o caçador tiver eventos para jogar, espera por ele. */
function revelarCacada(c: Contexto) {
  const { G, ctx, random } = c;
  const cacador = ctx.currentPlayer;
  const alvo = G.ativos[G.cacada!.posicao]!;
  for (const a of alvo.anexadas) a.revelada = true;
  if (alvo.id === 'ezekiel') {
    const topo: Carta[] = [];
    for (let i = 0; i < 3; i++) {
      const carta = comprarDoDeck(G, random);
      if (carta) topo.push(carta);
    }
    G.cacada!.topo = topo;
    G.deck.unshift(...random.Shuffle(topo));
  }
  if (alvo.id === 'noturna') {
    const carta = comprarDoDeck(G, random);
    if (carta) {
      G.cacada!.topo = [carta];
      descartarCartas(G, [carta]);
      // Uma Pista encerra a caçada: não há mais o que jogar.
      if (carta.tipo === 'pista') return resolverCacada(c);
    }
  }
  const podeEnfrentarCarnical = alvo.id === 'carnical' && G.jogadores[cacador].mao.filter((x) => serveComo(x, 'pista')).length >= PISTAS_CARNICAL;
  if (podeEnfrentarCarnical || temEventoDeCacada(G, cacador)) G.pendencias.push({ tipo: 'cacadaRevelada', jogador: cacador });
  else resolverCacada(c);
}

/** Passos 5 a 10: compara os níveis e aplica o resultado. */
function resolverCacada(c: Contexto) {
  const { G, ctx, random } = c;
  const cacador = ctx.currentPlayer;
  const { posicao, topo, ...bonus } = G.cacada!;
  G.cacada = null;
  const j = G.jogadores[cacador];
  const alvo = G.ativos[posicao]!;
  const { nome } = PROCURADOS[alvo.id];
  const anexadas = alvo.anexadas.map((a) => a.carta);

  const r = calcularCacada({
    personagem: j.personagem!, premios: j.premios, bens: j.bens, capangas: j.capangas, procurado: alvo.id, anexadas, topo, ...bonus,
  });
  G.ultimaCacada = {
    ...r, numero: (G.ultimaCacada?.numero ?? 0) + 1, jogador: cacador, personagem: j.personagem!, procurado: alvo.id, anexadas, topo,
  };
  // A Dinamite é descartada após ser ativada, junto com as perdas causadas pelo procurado.
  const gastas = [...j.bens, ...j.capangas].filter((x) => r.perdidas.some((p) => p.id === x.id) || ehDinamite(x));
  j.bens = sem(j.bens, gastas);
  j.capangas = sem(j.capangas, gastas);
  descartarCartas(G, gastas);

  const placar = `${r.totalCacador} a ${r.totalProcurado}`;
  if (!r.venceu) {
    anotar(G, `${nomeJogador(G, cacador)} cai diante de ${nome} (${placar}).${r.motivo ? ` ${r.motivo}` : ''}`);
    if (G.cooperativo) {
      // Todas as cartas foram reveladas: o procurado ataca.
      atacar(G, posicao, random);
      if (acabou(G)) {
        // Fim imediato: sem tempo para escolher, Espectral leva o prêmio de menor PF.
        if (alvo.id === 'espectral' && j.premios.length) perderPremio(G, cacador, [...j.premios].sort((a, b) => PROCURADOS[a].pf - PROCURADOS[b].pf)[0]);
        return;
      }
    } else {
      // As cartas reveladas são trocadas por novas ocultas. Se ficassem, um procurado com cartas
      // altas (sobretudo Mabel) poderia se tornar invencível e a partida nunca terminaria.
      // O Necromante fica com os capangas que tomou.
      const tomadas = alvo.anexadas.filter((a) => a.tomada);
      G.descarte.push(...alvo.anexadas.filter((a) => !a.tomada).map((a) => a.carta));
      alvo.anexadas = [...anexarOcultas(G, alvo.id, random), ...tomadas];
    }
    if (alvo.id === 'espectral' && j.premios.length > 1) G.pendencias.push({ tipo: 'perderPremio', jogador: cacador });
    else {
      if (alvo.id === 'espectral' && j.premios.length) perderPremio(G, cacador, j.premios[0]);
      sofrerDerrota(G, cacador, random);
    }
    return;
  }

  anotar(G, `${nomeJogador(G, cacador)} vence ${nome} por ${placar}!`);
  j.premios.push(alvo.id);
  G.cacados++;
  j.bens.push(...anexadas.filter((x) => x.tipo === 'bem'));
  j.mao.push(...anexadas.filter((x) => x.tipo === 'pista' || x.tipo === 'dinheiro'));
  G.ativos[posicao] = null;
  descartarCartas(G, anexadas.filter((x) => x.tipo === 'capanga'));
  if (acabou(G)) return; // Fim imediato (ver endIf).
  revelarProcurado(G, posicao, random);
  verificarLimites(G, cacador);
  encerrarCapangas(G, cacador);
  avancar(c);
}

/** Cooperativo: ataque bem-sucedido. O procurado vai para a Pilha de Caos e outro ocupa o lugar. */
function atacar(G: EstadoWanted, posicao: number, random: Contexto['random']) {
  const alvo = G.ativos[posicao]!;
  G.caos.push(alvo.id);
  G.ativos[posicao] = null;
  descartarCartas(G, alvo.anexadas.map((a) => a.carta));
  anotar(G, `${PROCURADOS[alvo.id].nome} ataca a cidade! O caos aumenta.`);
  if (!acabou(G)) revelarProcurado(G, posicao, random);
}

// ---------- Eventos: mãos de pôquer ----------

/** Descarta a mão de pôquer do jogador; null se ela não for válida. */
function gastarMao(G: EstadoWanted, p: string, tipo: TipoEvento, ids: unknown): Carta[] | null {
  const j = G.jogadores[p];
  const cartas = eventosLiberados(G) ? escolher(j.mao, ids) : null;
  if (!cartas || !formaMao(tipo, cartas)) return null;
  j.mao = sem(j.mao, cartas);
  anunciar(G, p, tipo);
  descartarCartas(G, cartas);
  return cartas;
}

/** Flush: 2 ações extras. */
const eventoAcoesExtras: Mover = (c, ids: string[]) => {
  if (!naAcao(c) || !gastarMao(c.G, c.playerID, 'flush', ids)) return INVALID_MOVE;
  c.G.acoes += 2;
};

/** Quadra: no competitivo, assalta os rivais; no cooperativo, esconde as cartas de um procurado. */
const eventoQuadra: Mover = (c, ids: string[], posicao?: number) => {
  const { G, playerID } = c;
  if (!naAcao(c)) return INVALID_MOVE;
  const ativo = G.cooperativo ? G.ativos[posicao ?? -1] : null;
  if (G.cooperativo && !ativo?.anexadas.some((a) => a.revelada)) return INVALID_MOVE;
  const cartas = gastarMao(G, playerID, 'quadra', ids);
  if (!cartas) return INVALID_MOVE;
  if (ativo) {
    // Viradas para baixo, mas o grupo lembra o que viu.
    for (const a of ativo.anexadas) if (a.revelada) { a.revelada = false; a.vistaPor = [...G.ordem]; }
    return;
  }
  for (const p of rivaisEmOrdem(G, playerID)) {
    const j = G.jogadores[p];
    const fora = [...j.bens, ...j.capangas].filter((x) => x.nivel <= nivelDaMao(cartas));
    j.bens = sem(j.bens, fora);
    j.capangas = sem(j.capangas, fora);
    descartarCartas(G, fora);
    if (fora.length) anotar(G, `${nomeJogador(G, p)} perde ${fora.map(nomeCarta).join(', ')}.`);
  }
};

/** Dois Pares, competitivo: toma um bem de um adversário. */
const eventoFurto: Mover = (c, ids: string[], vitima: string, idBem: string) => {
  const { G, playerID } = c;
  if (!naAcao(c) || G.cooperativo || vitima === playerID) return INVALID_MOVE;
  const bem = G.jogadores[vitima]?.bens.find((b) => b.id === idBem);
  const cartas = escolher(G.jogadores[playerID].mao, ids);
  if (!bem || !cartas?.length || bem.nivel > nivelDaMao(cartas) || !gastarMao(G, playerID, 'doisPares', ids)) return INVALID_MOVE;
  G.jogadores[vitima].bens = sem(G.jogadores[vitima].bens, [bem]);
  G.jogadores[playerID].bens.push(bem);
  anotar(G, `${nomeJogador(G, playerID)} toma ${nomeCarta(bem)} de ${nomeJogador(G, vitima)}.`);
  verificarLimites(G, playerID);
};

/** Dois Pares, cooperativo: abre a troca livre de cartas. */
const eventoReuniao: Mover = (c, ids: string[]) => {
  const { G, playerID } = c;
  if (!naAcao(c) || !G.cooperativo || G.ordem.length < 2 || !gastarMao(G, playerID, 'doisPares', ids)) return INVALID_MOVE;
  G.pendencias.push({ tipo: 'reuniao', jogador: playerID });
};

/** Reunião: passa uma carta para a mesma área de outro jogador (mão para mão, mesa para mesa). */
const transferir: Mover = (c, de: string, idCarta: string, para: string) => {
  const { G } = c;
  const origem = G.jogadores[de];
  const destino = G.jogadores[para];
  if (!comPendencia(c, 'reuniao') || !origem || !destino || de === para) return INVALID_MOVE;
  for (const area of ['mao', 'bens', 'capangas'] as const) {
    const carta = origem[area].find((x) => x.id === idCarta);
    if (!carta) continue;
    origem[area] = sem(origem[area], [carta]);
    destino[area].push(carta);
    return;
  }
  return INVALID_MOVE;
};

const encerrarReuniao: Mover = (c) => {
  if (!comPendencia(c, 'reuniao')) return INVALID_MOVE;
  c.G.pendencias.shift();
  for (const p of c.G.ordem) verificarLimites(c.G, p);
};

/** Full House, competitivo: o jogador da vez perde o turno. */
const eventoPerdido: Mover = (c, ids: string[] | null) => {
  const { G, ctx, playerID, events } = c;
  if (!comPendencia(c, 'perdidoNoDeserto')) return INVALID_MOVE;
  if (ids === null) { G.pendencias.shift(); return; }
  if (!gastarMao(G, playerID, 'fullHouse', ids)) return INVALID_MOVE;
  anotar(G, `${nomeJogador(G, ctx.currentPlayer)} se perde no deserto e fica sem turno.`);
  G.pendencias = [];
  events.endTurn();
};

/** Trinca, competitivo: soma o nível da trinca ao procurado. */
const eventoEmboscada: Mover = (c, ids: string[] | null) => {
  const { G, playerID } = c;
  if (!comPendencia(c, 'emboscada')) return INVALID_MOVE;
  if (ids !== null) {
    const cartas = gastarMao(G, playerID, 'trinca', ids);
    if (!cartas) return INVALID_MOVE;
    G.cacada!.bonusProcurado += nivelDaMao(cartas);
  }
  G.pendencias.shift();
  if (!G.pendencias.length) revelarCacada(c);
};

/** Eventos do caçador depois da revelação: Um Par, Straight Flush e, no cooperativo, Full House. */
const eventoNaCacada: Mover = (c, tipo: TipoEvento, ids: string[], indice?: number) => {
  const { G, playerID } = c;
  if (!comPendencia(c, 'cacadaRevelada')) return INVALID_MOVE;
  const alvo = G.ativos[G.cacada!.posicao]!;
  if (tipo === 'par') {
    const cartas = gastarMao(G, playerID, tipo, ids);
    if (!cartas) return INVALID_MOVE;
    G.cacada!.bonusCacador += nivelDaMao(cartas);
  } else if (tipo === 'straightFlush') {
    if (G.cacada!.anularAnexos || !gastarMao(G, playerID, tipo, ids)) return INVALID_MOVE;
    G.cacada!.anularAnexos = true;
  } else if (tipo === 'fullHouse' && G.cooperativo) {
    if (!alvo.anexadas[indice ?? -1] || !gastarMao(G, playerID, tipo, ids)) return INVALID_MOVE;
    // Direto para o descarte: o que é tirado do Necromante não volta para ele.
    G.descarte.push(...alvo.anexadas.splice(indice!, 1).map((a) => a.carta));
  } else return INVALID_MOVE;
};

const concluirCacada: Mover = (c) => {
  if (!comPendencia(c, 'cacadaRevelada')) return INVALID_MOVE;
  c.G.pendencias.shift();
  resolverCacada(c);
};

/** Cooperativo, fim do turno: revela uma carta oculta. Se não restar nenhuma, o procurado ataca. */
const avancoProcurado: Mover = (c, posicao: number, indice: number) => {
  const { G, random } = c;
  const alvo = G.ativos[posicao];
  const anexada = alvo?.anexadas[indice];
  if (!comPendencia(c, 'avanco') || !alvo || !anexada || anexada.revelada) return INVALID_MOVE;
  anexada.revelada = true;
  anotar(G, `${PROCURADOS[alvo.id].nome} avança: ${nomeCarta(anexada.carta)} revelada.`);
  if (alvo.anexadas.every((a) => a.revelada)) atacar(G, posicao, random);
  G.pendencias.shift();
  avancar(c);
};

/** Passo 9: com prêmios, o jogador escolhe entre entregar um ou trocar de personagem. */
function sofrerDerrota(G: EstadoWanted, p: string, random: Contexto['random']) {
  if (G.jogadores[p].premios.length) G.pendencias.push({ tipo: 'derrota', jogador: p });
  else trocarPersonagem(G, p, random);
}

/** O prêmio perdido sai da partida e continua contando como procurado caçado. */
function perderPremio(G: EstadoWanted, p: string, premio: ProcuradoId) {
  G.jogadores[p].premios = G.jogadores[p].premios.filter((x) => x !== premio);
  anotar(G, `Espectral liberta ${PROCURADOS[premio].nome} dos prêmios de ${nomeJogador(G, p)}.`);
}

/** Espectral venceu: o jogador escolhe o prêmio perdido e depois resolve a derrota. */
const entregarPremio: Mover = (c, premio: ProcuradoId) => {
  const { G, playerID, random } = c;
  if (!comPendencia(c, 'perderPremio') || !G.jogadores[playerID].premios.includes(premio)) return INVALID_MOVE;
  perderPremio(G, playerID, premio);
  G.pendencias.shift();
  sofrerDerrota(G, playerID, random);
};

/** O Carniçal: descarta mais 2 pistas para poder vencê-lo. */
const descartarPistas: Mover = (c, ids: string[]) => {
  const { G, playerID } = c;
  const j = G.jogadores[playerID];
  const cartas = escolher(j.mao, ids);
  if (!comPendencia(c, 'cacadaRevelada') || G.ativos[G.cacada!.posicao]!.id !== 'carnical' || G.cacada!.pistasExtras) return INVALID_MOVE;
  if (cartas?.length !== PISTAS_CARNICAL || !podePagar(cartas, 'pista')) return INVALID_MOVE;
  j.mao = sem(j.mao, cartas);
  descartarCartas(G, cartas);
  G.cacada!.pistasExtras = true;
  anotar(G, `${nomeJogador(G, playerID)} descarta ${cartas.map(nomeCarta).join(' e ')} para enfrentar O Carniçal.`);
};

/** Derrota, opção B: perde mão e área de jogo e escolhe entre 2 novos personagens. */
function trocarPersonagem(G: EstadoWanted, p: string, random: Contexto['random']) {
  const j = G.jogadores[p];
  descartarCartas(G, [...j.mao, ...j.bens, ...j.capangas]);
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
  descartarCartas(G, [...dinheiro, ...sem(j.capangas, manter)]);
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
    descartarCartas(G, cartas);
  } else if (comPendencia(c, 'descartarBens')) {
    const cartas = escolher(j.bens, ids);
    if (!cartas || bensNoLimite(sem(j.bens, cartas)) !== LIMITE_BENS || bensNoLimite(cartas) !== cartas.length) return INVALID_MOVE;
    j.bens = sem(j.bens, cartas);
    descartarCartas(G, cartas);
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

function preparacao(numJogadores: number, { modo, elenco, ...opcoes }: Required<OpcoesJogo>, random: Contexto['random']): EstadoWanted {
  const total = TOTAL_PROCURADOS[modo];
  const ids = Array.from({ length: numJogadores }, (_, i) => String(i));
  const primeiro = random.Die(numJogadores) - 1;
  const personagens = random.Shuffle(Object.keys(PERSONAGENS) as PersonagemId[]);
  const jogadores: Record<string, Jogador> = {};
  for (const id of ids) jogadores[id] = { personagem: null, opcoes: personagens.splice(0, 2), mao: [], bens: [], capangas: [], premios: [] };
  const G: EstadoWanted = {
    ...opcoes,
    caos: [],
    turnosAteAvanco: INTERVALO_AVANCO[opcoes.dificuldade],
    tomadosPeloNecromante: 0,
    cacada: null,
    encerramento: 'nao',
    ordem: ids.map((_, i) => ids[(primeiro + i) % numJogadores]),
    deck: random.Shuffle(criarDeck()),
    descarte: [],
    mercado: Array(TAMANHO_MERCADO).fill(null),
    deckProcurados: random.Shuffle((Object.keys(PROCURADOS) as ProcuradoId[]).filter((id) => elenco === 'misto' || PROCURADOS[id].aberracao === (elenco === 'aberracoes'))).slice(0, total),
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

/** Remove do estado o que o jogador não pode ver: decks, cartas ocultas e, no competitivo, mãos alheias. */
export function visaoDoJogador({ G, playerID }: { G: EstadoWanted; ctx: Ctx; playerID: string | null }): EstadoWanted {
  return {
    ...G,
    deck: apagar(G.deck),
    deckProcurados: G.deckProcurados.map(() => OCULTA as ProcuradoId),
    ativos: G.ativos.map((a) => a && {
      ...a,
      anexadas: a.anexadas.map((x, i) =>
        x.revelada || (playerID !== null && x.vistaPor.includes(playerID)) ? x : { ...x, carta: cartaOculta(x, i) }),
    }),
    jogadores: Object.fromEntries(
      Object.entries(G.jogadores).map(([id, j]) => [id, G.cooperativo || id === playerID ? j : { ...j, mao: apagar(j.mao) }]),
    ),
  };
}

export function apurarFim(G: EstadoWanted): FimDeJogo | undefined {
  if (!acabou(G)) return undefined;
  const pf = Object.fromEntries(G.ordem.map((p) => [p, totalPF(G.jogadores[p].premios)]));
  if (G.cooperativo) {
    const grupo = placarGrupo(G);
    return { vencedores: grupo.venceu ? G.ordem : [], duelo: false, pf, grupo };
  }
  const topo = Math.max(...Object.values(pf));
  const lideres = G.ordem.filter((p) => pf[p] === topo);
  if (lideres.length === 1) return { vencedores: lideres, duelo: false, pf };
  const maos = new Map(lideres.map((p) => [p, melhorMao(G.jogadores[p].mao)]));
  const melhor = [...maos.values()].sort(compararMaos).at(-1)!;
  return { vencedores: lideres.filter((p) => compararMaos(maos.get(p)!, melhor) === 0), duelo: true, pf };
}

const segura = (move: Mover) => ({ move, client: false });

export function criarJogo(opcoes: OpcoesJogo = {}, seed?: string | number): Game<EstadoWanted> {
  const completas = { modo: 'padrao', elenco: 'comuns', cooperativo: false, dificuldade: 'normal', eventos: true, ...opcoes } as const;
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
    minPlayers: completas.cooperativo ? 1 : 2,
    maxPlayers: 4,
    disableUndo: true,
    setup: ({ ctx, random }) => preparacao(ctx.numPlayers, completas, random),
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
      entregarPremio: segura(entregarPremio),
      descartarPistas: segura(descartarPistas),
      manterCapangas: segura(manterCapangas),
      descartar: segura(descartar),
      sorteGrande: segura(sorteGrande),
      eventoAcoesExtras: segura(eventoAcoesExtras),
      eventoQuadra: segura(eventoQuadra),
      eventoFurto: segura(eventoFurto),
      eventoReuniao: segura(eventoReuniao),
      transferir: segura(transferir),
      encerrarReuniao: segura(encerrarReuniao),
      eventoPerdido: segura(eventoPerdido),
      eventoEmboscada: segura(eventoEmboscada),
      eventoNaCacada: segura(eventoNaCacada),
      concluirCacada: segura(concluirCacada),
      avancoProcurado: segura(avancoProcurado),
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
          onBegin: ({ G, ctx, random }) => {
            G.acoes = 2;
            G.explorou = false;
            G.investigou = false;
            G.encerramento = 'nao';
            pragas(G, ctx.currentPlayer, random);
            if (G.cooperativo) return;
            for (const p of rivaisEmOrdem(G, ctx.currentPlayer))
              if (temMao(G, 'fullHouse', p)) G.pendencias.push({ tipo: 'perdidoNoDeserto', jogador: p });
          },
        },
      },
    },
    endIf: ({ G }) => apurarFim(G),
  };
}
