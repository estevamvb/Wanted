import { PERSONAGENS, PROCURADOS, ehArma, ehCavalo, ehDinamite, nomeCarta, serveComo } from './cartas';
import type {
  CalculoCacada, Carta, EstadoWanted, Jogador, Linha, PersonagemId, ProcuradoId,
} from './tipos';

// Regras puras: nada aqui depende do boardgame.io nem do React.

export const LIMITE_MAO = 10;
export const LIMITE_BENS = 2;
export const TAMANHO_MERCADO = 6;

export const soma = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
export const totalPF = (premios: ProcuradoId[]) => soma(premios.map((p) => PROCURADOS[p].pf));
/** O bônus de nível de cada prêmio (J +1, Q +2, K +3) é igual ao seu PF. */
export const nivelPersonagem = (id: PersonagemId, premios: ProcuradoId[]) => PERSONAGENS[id].nivel + totalPF(premios);
export const limitePreparar = (id: PersonagemId | null) => (id === 'charlotte' ? 12 : 10);
/** O Cavalo não conta para o limite de bens. */
export const bensNoLimite = (bens: Carta[]) => bens.filter((b) => !ehCavalo(b)).length;

export function custoCarta(c: Carta, personagem: PersonagemId | null): number {
  const base = c.tipo === 'bem' && !ehDinamite(c) ? c.nivel * 2 : c.nivel;
  return Math.max(0, base - (personagem === 'sullivan' ? 1 : 0));
}

export function valorPistas(cartas: Carta[], personagem: PersonagemId | null): number {
  return soma(cartas.map((c) => c.nivel + (personagem === 'rachel' ? 2 : 0)));
}

export const valorDinheiro = (cartas: Carta[]) => soma(cartas.map((c) => c.nivel));
export const podePagar = (cartas: Carta[], tipo: 'pista' | 'dinheiro') => cartas.every((c) => serveComo(c, tipo));

const maior = (cs: Carta[]) =>
  // Empate de nível: perde-se o capanga, não o bem.
  [...cs].sort((a, b) => b.nivel - a.nivel || (a.tipo === 'capanga' ? -1 : 1))[0];
const menor = (cs: Carta[]) => [...cs].sort((a, b) => a.nivel - b.nivel)[0];

export interface EntradaCacada {
  personagem: PersonagemId;
  premios: ProcuradoId[];
  bens: Carta[];
  capangas: Carta[];
  procurado: ProcuradoId;
  anexadas: Carta[];
  /** Cartas do topo do deck: 3 para Ezekiel, 1 para Noturna. */
  topo?: Carta[];
  bonusCacador?: number;
  bonusProcurado?: number;
  anularAnexos?: boolean;
  pistasExtras?: boolean;
}

export const PISTAS_CARNICAL = 2;
/** Máximo de capangas descartados que o Necromante toma durante a partida. */
export const LIMITE_NECROMANTE = 3;

/** Passos 5 a 7 da caçada: efeitos do procurado, efeitos do jogador e comparação. */
export function calcularCacada(e: EntradaCacada): CalculoCacada {
  const alvo = PROCURADOS[e.procurado];
  const linhasP: Linha[] = [{ rotulo: `Nível de ${alvo.nome}`, valor: e.procurado === 'chama' ? 30 : alvo.nivel }];
  const linhasC: Linha[] = [
    { rotulo: `Nível de ${PERSONAGENS[e.personagem].nome}`, valor: nivelPersonagem(e.personagem, e.premios) },
  ];
  const perdidas: Carta[] = [];
  let motivo: string | undefined;
  const quantos = (f: (c: Carta) => boolean) => e.anexadas.filter(f).length;
  const bonusP = (rotulo: string, valor: number) => { if (valor) linhasP.push({ rotulo, valor }); };

  switch (e.procurado) {
    case 'jeremiah': bonusP('+3 por capanga anexado', 3 * quantos((c) => c.tipo === 'capanga')); break;
    case 'daisy': bonusP('+3 por arma anexada', 3 * quantos(ehArma)); break;
    case 'cassidy': bonusP('+5 por carta de ouros anexada', 5 * quantos((c) => c.tipo === 'dinheiro')); break;
    case 'ezekiel': bonusP('+5 por carta de espadas revelada', 5 * (e.topo ?? []).filter((c) => c.tipo === 'bem').length); break;
    case 'harlan': bonusP('Pistas anexadas', soma(e.anexadas.filter((c) => c.tipo === 'pista').map((c) => c.nivel))); break;
    case 'clint': if (!e.bens.some(ehCavalo)) bonusP('Nível dobrado: caçador sem Cavalo', alvo.nivel); break;
    case 'boone': if (!e.bens.some(ehArma)) bonusP('Nível dobrado: caçador sem arma', alvo.nivel); break;
    case 'nina': if (e.capangas.length) perdidas.push(maior(e.capangas)); break;
    case 'roscoe': if (e.capangas.length) perdidas.push(menor(e.capangas)); break;
    case 'royce': {
      const alvos = [...e.capangas, ...e.bens.filter(ehArma)];
      if (alvos.length) perdidas.push(maior(alvos));
      break;
    }
    case 'gemeas': perdidas.push(...e.capangas); break;
    case 'espantalho': bonusP('Pistas e dinheiro anexados', soma(e.anexadas.filter((c) => c.tipo === 'pista' || c.tipo === 'dinheiro').map((c) => c.nivel))); break;
    case 'noturna': if (e.topo?.[0]?.tipo === 'pista') motivo = 'A carta do topo do deck era uma Pista: Noturna vence imediatamente.'; break;
    case 'carnical': if (!e.pistasExtras) motivo = `Sem descartar mais ${PISTAS_CARNICAL} Pistas, O Carniçal não pode ser vencido.`; break;
  }
  for (const c of e.anexadas) {
    if (c.tipo !== 'bem' && c.tipo !== 'capanga') continue;
    const zerada = e.anularAnexos || (c.tipo === 'bem' ? alvo.desarmado : alvo.solitario);
    linhasP.push({ rotulo: nomeCarta(c), valor: zerada ? 0 : c.nivel });
  }
  bonusP('Emboscada!', e.bonusProcurado ?? 0);

  const fica = (c: Carta) => !perdidas.some((p) => p.id === c.id);
  const bens = e.bens.filter(fica);
  const capangas = e.capangas.filter(fica);
  for (const b of bens) linhasC.push({ rotulo: nomeCarta(b), valor: e.procurado === 'homem-fera' && ehArma(b) ? 0 : b.nivel });
  for (const c of capangas) linhasC.push({ rotulo: nomeCarta(c), valor: e.procurado === 'mabel' ? 0 : c.nivel });

  const bonusC = (valor: number) => {
    if (valor) linhasC.push({ rotulo: `Habilidade de ${PERSONAGENS[e.personagem].nome}`, valor });
  };
  switch (e.personagem) {
    case 'tobias': bonusC(bens.some(ehArma) ? 2 : 0); break;
    case 'angela': bonusC(e.procurado === 'mabel' ? 0 : capangas.length); break;
    case 'eli': bonusC(bens.some((b) => b.nivel === 6) ? 5 : 0); break;
    case 'buck': bonusC(bens.some((b) => b.nivel === 7) ? 5 : 0); break;
    case 'zoe': bonusC(bens.filter((b) => b.nivel <= 4).length); break;
  }

  if (e.bonusCacador) linhasC.push({ rotulo: 'Tiro certeiro!', valor: e.bonusCacador });

  const totalCacador = soma(linhasC.map((l) => l.valor));
  const totalProcurado = soma(linhasP.map((l) => l.valor));
  // Empate: vitória do procurado.
  return { linhasCacador: linhasC, linhasProcurado: linhasP, totalCacador, totalProcurado, perdidas, motivo, venceu: !motivo && totalCacador > totalProcurado };
}

/** O procurado está entre os ativos (revelado e ainda não vencido). */
export const emJogo = (G: EstadoWanted, id: ProcuradoId) => G.ativos.some((a) => a?.id === id);

/**
 * Carta de menor nível entre as que estão em jogo: Mercado e áreas de jogo. As anexadas aos procurados
 * não entram. No empate, sai a do Mercado; depois, a do jogador da vez e dos seguintes.
 */
export function menorEmJogo(G: EstadoWanted, tipo: 'bem' | 'capanga', daVez: string): { carta: Carta; dono: string | null } | null {
  const i = G.ordem.indexOf(daVez);
  const fila = [...G.ordem.slice(i), ...G.ordem.slice(0, i)];
  const todas = [
    ...G.mercado.flatMap((carta) => (carta?.tipo === tipo ? [{ carta, dono: null }] : [])),
    ...fila.flatMap((dono) => G.jogadores[dono][tipo === 'bem' ? 'bens' : 'capangas'].map((carta) => ({ carta, dono }))),
  ];
  return todas.reduce<(typeof todas)[number] | null>((m, x) => (!m || x.carta.nivel < m.carta.nivel ? x : m), null);
}

/** Capanga que o Coveiro busca no descarte. */
export const capangaDoCoveiro = (G: EstadoWanted): Carta | undefined =>
  G.descarte.filter((c) => c.tipo === 'capanga').sort((a, b) => b.nivel - a.nivel)[0];

/** Quem recebe a Sorte Grande: menor PF; no empate, o jogador da vez ou o próximo em sentido horário. */
export function jogadorSorteGrande(G: EstadoWanted, atual: string): string {
  const inicio = G.ordem.indexOf(atual);
  const fila = G.ordem.map((_, i) => G.ordem[(inicio + i) % G.ordem.length]);
  const menorPF = Math.min(...fila.map((p) => totalPF(G.jogadores[p].premios)));
  return fila.find((p) => totalPF(G.jogadores[p].premios) === menorPF)!;
}

/**
 * Cooperativo: a cada quantos turnos um procurado avança. O manual pede 1 (difícil); os outros
 * ritmos existem porque, com mais jogadores, cada um tem menos turnos até os ataques.
 */
export const INTERVALO_AVANCO = { facil: 3, normal: 2, dificil: 1 } as const;

/** Cooperativo: Pacificação e Caos são contados em PF. */
export function placarGrupo(G: EstadoWanted) {
  const pacificacao = soma(Object.values(G.jogadores).map((j) => totalPF(j.premios)));
  const caos = totalPF(G.caos);
  return { venceu: pacificacao > caos, pacificacao, caos };
}

/** Jogador que precisa agir agora. */
export const quemDecide = (G: EstadoWanted, jogadorDaVez: string) => G.pendencias[0]?.jogador ?? jogadorDaVez;

export function podeCacar(G: EstadoWanted, j: Jogador, posicao: number, pistas: Carta[], trinca: Carta[] = []): boolean {
  const ativo = G.ativos[posicao];
  return !!ativo && podePagar(pistas, 'pista') && valorPistas([...pistas, ...trinca], j.personagem) >= PROCURADOS[ativo.id].pistas;
}
