import { PERSONAGENS, PROCURADOS, chavesDe, nomeCarta } from '../game/cartas';
import type { Carta, PersonagemId, ProcuradoId } from '../game/tipos';

const img = (nome: string) => `${import.meta.env.BASE_URL}cards/${nome}.webp`;
export const imagemCapa = img('capa');

interface Props {
  imagem: string;
  rotulo: string;
  tamanho?: 'p' | 'm' | 'g';
  marcada?: boolean;
  apagada?: boolean;
  /** Vista em segredo: ainda está virada para baixo na mesa. */
  espiada?: boolean;
  onClick?: () => void;
}

/** Vira botão quando há algo a fazer com a carta; senão é só uma imagem. */
export function CartaImagem({ imagem, rotulo, tamanho = 'm', marcada, apagada, espiada, onClick }: Props) {
  const classe = `carta carta-${tamanho}${marcada ? ' marcada' : ''}${apagada ? ' apagada' : ''}${espiada ? ' espiada' : ''}`;
  const figura = <img src={imagem} alt={rotulo} title={rotulo} draggable={false} />;
  if (!onClick) return <span className={classe}>{figura}</span>;
  return <button type="button" className={classe} aria-pressed={!!marcada} onClick={onClick}>{figura}</button>;
}

type SemImagem = Omit<Props, 'imagem' | 'rotulo'>;
export const CartaJogo = ({ carta, ...p }: SemImagem & { carta: Carta }) => (
  <CartaImagem {...p} imagem={img(`${carta.tipo}-${carta.nivel}`)} rotulo={nomeCarta(carta)} />
);
export const CartaVerso = ({ rotulo = 'Carta oculta', procurado, ...p }: SemImagem & { rotulo?: string; procurado?: boolean }) => (
  <CartaImagem {...p} imagem={img(procurado ? 'verso-procurado' : 'verso-jogo')} rotulo={rotulo} />
);
export const CartaProcurado = ({ id, ...p }: SemImagem & { id: ProcuradoId }) => (
  <CartaImagem {...p} imagem={img(id)} rotulo={`${PROCURADOS[id].nome}: ${PROCURADOS[id].efeito}${chavesDe(id).map((k) => ` ${k.nome}.`).join('')}`} />
);
export const CartaPersonagem = ({ id, ...p }: SemImagem & { id: PersonagemId }) => (
  <CartaImagem {...p} imagem={img(id)} rotulo={`${PERSONAGENS[id].nome}: ${PERSONAGENS[id].habilidade}`} />
);
