import type { Carta, Personagem, PersonagemId, Procurado, ProcuradoId, TipoRecurso } from './tipos';

// Fonte dos textos: cartas impressas do "Protótipo Versão 1".

const proc = (
  id: ProcuradoId, nome: string, naipe: Procurado['naipe'],
  figura: Procurado['figura'], efeito: string, pistas?: number,
): Procurado => {
  const pf = { J: 1, Q: 2, K: 3 }[figura];
  return { id, nome, naipe, figura, nivel: 10 + pf, pf, pistas: pistas ?? 10 + pf, efeito };
};

export const PROCURADOS: Record<ProcuradoId, Procurado> = {
  jeremiah: proc('jeremiah', 'Jeremiah "O Carrasco" Graves', 'ouros', 'J', '+3 de nível para cada capanga anexado.'),
  daisy: proc('daisy', 'Daisy "Ferro e Chumbo" Thornton', 'ouros', 'Q', '+3 para cada arma anexada.'),
  'lobo-branco': proc('lobo-branco', 'Lobo Branco', 'ouros', 'K', 'Necessário 20 em pistas para ser caçado.', 20),
  ezekiel: proc('ezekiel', 'Ezekiel "Três Balas" O\'Rourke', 'espadas', 'J', 'Revele 3 cartas do deck: +5 para cada carta de espadas. Devolva-as embaralhadas ao topo.'),
  nina: proc('nina', 'Nina "Serpente do Deserto" Blackwell', 'espadas', 'Q', 'Descarte o capanga de maior valor do jogador.'),
  harlan: proc('harlan', 'Harlan "Mão Negra" Dawson', 'espadas', 'K', 'Cartas de Pista anexadas somam seu valor ao nível do procurado.'),
  clint: proc('clint', 'Clint "Sem Sombra" Mercer', 'copas', 'J', 'Dobre o nível de Clint caso o jogador não tenha o Cavalo ativado na caçada.'),
  mabel: proc('mabel', 'Mabel "Duas Caras" Cutter', 'copas', 'Q', 'O valor dos capangas do jogador é reduzido a 0.'),
  boone: proc('boone', 'Boone "O Martelo" Jackson', 'copas', 'K', 'Dobre o nível de Boone caso o jogador não tenha nenhuma arma ativada na caçada.'),
  roscoe: proc('roscoe', 'Roscoe "Veneno" McGraw', 'paus', 'J', 'Descarte o capanga de menor nível do jogador.'),
  cassidy: proc('cassidy', 'Cassidy "Fúria Selvagem" Malone', 'paus', 'Q', 'Cada carta de ouros anexada dá +5 ao nível de Cassidy.'),
  royce: proc('royce', 'Royce "Coração de Pedra" Malloy', 'paus', 'K', 'Descarte a carta de maior valor (arma ou capanga) anexada ao personagem.'),
};

const pers = (id: PersonagemId, nome: string, habilidade: string): Personagem => ({ id, nome, nivel: 4, habilidade });

export const PERSONAGENS: Record<PersonagemId, Personagem> = {
  tobias: pers('tobias', 'Tobias', '+2 quando equipado com uma arma.'),
  rachel: pers('rachel', 'Rachel', '+2 para todas as cartas de pista usadas.'),
  sullivan: pers('sullivan', 'Sullivan', 'Desconto de 1 em cada carta comprada.'),
  angela: pers('angela', 'Angela', '+1 para o nível de todos os capangas.'),
  eli: pers('eli', 'Eli', '+5 caso equipado com a Pistola superior.'),
  zoe: pers('zoe', 'Zoe', '+1 para cada bem de valor 1, 2, 3 ou 4.'),
  charlotte: pers('charlotte', 'Charlotte', 'Na ação Preparar-se, pode somar até 12.'),
  buck: pers('buck', 'Buck', '+5 caso equipado com a Escopeta.'),
};

export const NOMES_BENS: Record<number, string> = {
  1: 'Cavalo', 2: 'Arco', 3: 'Faca', 4: 'Machado', 5: 'Placa de peito',
  6: 'Pistola superior', 7: 'Escopeta de cano serrado', 8: 'Rifle de precisão',
  9: 'Metralhadora giratória', 10: 'Dinamite',
};

export const NOME_TIPO: Record<TipoRecurso, string> = {
  bem: 'Bem', dinheiro: 'Dinheiro', capanga: 'Capanga', pista: 'Pista',
};

const ARMAS = new Set([2, 3, 4, 6, 7, 8, 9]);
export const ehCavalo = (c: Carta) => c.tipo === 'bem' && c.nivel === 1;
export const ehDinamite = (c: Carta) => c.tipo === 'bem' && c.nivel === 10;
export const ehArma = (c: Carta) => c.tipo === 'bem' && ARMAS.has(c.nivel);
/** O capanga A pode ser jogado da mão como Pista ou Dinheiro de valor 1. */
export const ehCoringa = (c: Carta) => c.tipo === 'capanga' && c.nivel === 1;
export const serveComo = (c: Carta, tipo: 'pista' | 'dinheiro') => c.tipo === tipo || ehCoringa(c);

export const rotuloNivel = (n: number) => (n === 1 ? 'A' : String(n));
export const nomeCarta = (c: Carta) =>
  c.tipo === 'bem' ? `${NOMES_BENS[c.nivel]} (${rotuloNivel(c.nivel)}♠)` : `${NOME_TIPO[c.tipo]} ${rotuloNivel(c.nivel)}`;

export function criarDeck(): Carta[] {
  const deck: Carta[] = [];
  for (const tipo of ['bem', 'dinheiro', 'capanga', 'pista'] as const)
    for (let nivel = 1; nivel <= 10; nivel++)
      for (const copia of ['a', 'b']) deck.push({ id: `${tipo}-${nivel}-${copia}`, tipo, nivel });
  return deck;
}
