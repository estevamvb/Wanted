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
  | 'roscoe' | 'cassidy' | 'royce'
  // Aberrações
  | 'homem-fera' | 'gemeas' | 'espectral'
  | 'corvo' | 'espantalho' | 'necromante'
  | 'verme' | 'noturna' | 'carnical'
  | 'coveiro' | 'sombra' | 'chama';

export interface Procurado {
  id: ProcuradoId;
  nome: string;
  naipe: Naipe;
  figura: 'J' | 'Q' | 'K';
  nivel: number;
  pf: number;
  pistas: number;
  efeito: string;
  aberracao: boolean;
  /** Bens anexados a ele não somam no seu nível. */
  desarmado: boolean;
  /** Capangas anexados a ele não somam no seu nível. */
  solitario: boolean;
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
  /** Com a face para cima, visível para todos. */
  revelada: boolean;
  /** Capanga descartado que o Necromante tomou para si. */
  tomada?: boolean;
}

/** Mãos de pôquer que ativam eventos, da mais fraca para a mais forte. */
export type TipoEvento = 'par' | 'doisPares' | 'trinca' | 'straight' | 'flush' | 'fullHouse' | 'quadra' | 'straightFlush';

/** Caçada anunciada e ainda não resolvida: é quando as mãos de pôquer entram em cena. */
export interface CacadaEmCurso {
  posicao: number;
  /** Tiro certeiro (Um Par). */
  bonusCacador: number;
  /** Emboscada (Trinca do adversário). */
  bonusProcurado: number;
  /** Plano perfeito (Straight Flush). */
  anularAnexos: boolean;
  /** O Carniçal: o caçador já descartou as 2 pistas exigidas. */
  pistasExtras: boolean;
  topo: Carta[];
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
  /** Regra que decidiu a caçada sem olhar os totais. */
  motivo?: string;
  venceu: boolean;
}

export interface ResultadoCacada extends CalculoCacada {
  numero: number;
  jogador: string;
  personagem: PersonagemId;
  procurado: ProcuradoId;
  anexadas: Carta[];
  /** Cartas do topo do deck reveladas por Ezekiel ou Noturna. */
  topo: Carta[];
}

/** Decisão que interrompe o turno até ser resolvida. */
export type Pendencia =
  | { tipo: 'descartarBens'; jogador: string }
  | { tipo: 'descartarMao'; jogador: string }
  | { tipo: 'manterCapangas'; jogador: string }
  | { tipo: 'derrota'; jogador: string }
  /** Espectral venceu: escolher o prêmio que se perde. */
  | { tipo: 'perderPremio'; jogador: string }
  | { tipo: 'novoPersonagem'; jogador: string }
  | { tipo: 'sorteGrande'; jogador: string }
  /** Início do turno alheio: chance de jogar um Full House. */
  | { tipo: 'perdidoNoDeserto'; jogador: string }
  /** Caçada alheia anunciada: chance de jogar uma Trinca. */
  | { tipo: 'emboscada'; jogador: string }
  /** Cartas reveladas: chance de o caçador jogar eventos antes da comparação. */
  | { tipo: 'cacadaRevelada'; jogador: string }
  /** Cooperativo: escolher a carta que o procurado revela no fim do turno. */
  | { tipo: 'avanco'; jogador: string }
  /** Cooperativo: troca livre de cartas entre os jogadores. */
  | { tipo: 'reuniao'; jogador: string };

export type Dificuldade = 'facil' | 'normal' | 'dificil';

export interface EstadoWanted {
  cooperativo: boolean;
  dificuldade: Dificuldade;
  /** Falso na variante Zero Poker. */
  eventos: boolean;
  /** Cooperativo: procurados que atacaram as cidades. */
  caos: ProcuradoId[];
  /** Cooperativo: turnos que faltam para um procurado avançar, contando o atual. */
  turnosAteAvanco: number;
  /** Capangas descartados que o Necromante já tomou nesta partida. */
  tomadosPeloNecromante: number;
  cacada: CacadaEmCurso | null;
  /** Depois das ações: Sorte Grande, avanço dos procurados (cooperativo) e fim. */
  encerramento: 'nao' | 'sorte' | 'avanco';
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
  /** Só no cooperativo. */
  grupo?: { venceu: boolean; pacificacao: number; caos: number };
}

export type ModoPartida = 'rapido' | 'padrao' | 'lendario';

/** Quais procurados entram no deck. */
export type Elenco = 'comuns' | 'aberracoes' | 'misto';

export interface OpcoesJogo {
  elenco?: Elenco;
  modo?: ModoPartida;
  cooperativo?: boolean;
  dificuldade?: Dificuldade;
  eventos?: boolean;
}
