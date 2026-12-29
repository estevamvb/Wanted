export type TipoRecurso = 'bem' | 'dinheiro' | 'capanga' | 'pista';
export type Naipe = 'espadas' | 'ouros' | 'copas' | 'paus';

/** Carta do deck de jogo (80 cartas: 4 tipos x 10 níveis x 2 cópias). */
export interface Carta {
  id: string;
  tipo: TipoRecurso;
  nivel: number;
}

export type ProcuradoId =
  | 'jeremiah' | 'daisy' | 'lobo-branco'
  | 'ezekiel' | 'nina' | 'harlan'
  | 'clint' | 'mabel' | 'boone'
  | 'roscoe' | 'cassidy' | 'royce';

export interface Procurado {
  id: ProcuradoId;
  nome: string;
  naipe: Naipe;
  figura: 'J' | 'Q' | 'K';
  nivel: number;
  pf: number;
  pistas: number;
  efeito: string;
}

export type PersonagemId =
  | 'tobias' | 'rachel' | 'sullivan' | 'angela'
  | 'eli' | 'zoe' | 'charlotte' | 'buck';

export interface Personagem {
  id: PersonagemId;
  nome: string;
  nivel: number;
  habilidade: string;
}

export interface CartaAnexada {
  carta: Carta;
  /** Jogadores que já a investigaram em segredo. */
  vistaPor: string[];
}

export interface ProcuradoAtivo {
  id: ProcuradoId;
  anexadas: CartaAnexada[];
}

export interface Jogador {
  personagem: PersonagemId | null;
  /** Personagens entre os quais o jogador precisa escolher. */
  opcoes: PersonagemId[];
  mao: Carta[];
  bens: Carta[];
  capangas: Carta[];
  premios: ProcuradoId[];
}

export interface Linha {
  rotulo: string;
  valor: number;
}

export interface CalculoCacada {
  linhasCacador: Linha[];
  linhasProcurado: Linha[];
  totalCacador: number;
  totalProcurado: number;
  /** Cartas do caçador que o efeito do procurado manda descartar. */
  perdidas: Carta[];
  venceu: boolean;
}

export interface ResultadoCacada extends CalculoCacada {
  numero: number;
  jogador: string;
  personagem: PersonagemId;
  procurado: ProcuradoId;
  anexadas: Carta[];
  /** Cartas do topo do deck reveladas por Ezekiel. */
  topo: Carta[];
}

/** Decisão que interrompe o turno até ser resolvida. */
export type Pendencia =
  | { tipo: 'descartarBens'; jogador: string }
  | { tipo: 'descartarMao'; jogador: string }
  | { tipo: 'manterCapangas'; jogador: string }
  | { tipo: 'derrota'; jogador: string }
  | { tipo: 'novoPersonagem'; jogador: string }
  | { tipo: 'sorteGrande'; jogador: string };

export interface EstadoWanted {
  /** Ordem dos turnos; o primeiro da lista é o jogador inicial. */
  ordem: string[];
  deck: Carta[];
  descarte: Carta[];
  mercado: (Carta | null)[];
  deckProcurados: ProcuradoId[];
  ativos: (ProcuradoAtivo | null)[];
  pilhaPersonagens: PersonagemId[];
  jogadores: Record<string, Jogador>;
  totalProcurados: number;
  cacados: number;
  acoes: number;
  explorou: boolean;
  investigou: boolean;
  saquesIniciais: number;
  pendencias: Pendencia[];
  ultimaCacada: ResultadoCacada | null;
  registro: string[];
}

export interface FimDeJogo {
  vencedores: string[];
  duelo: boolean;
  pf: Record<string, number>;
}

export type ModoPartida = 'rapido' | 'padrao' | 'lendario';
