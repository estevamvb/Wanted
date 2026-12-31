import { emJogo } from '../game/regras';
import { rotuloNivel } from '../game/cartas';
import { COMPOSICAO, NOME_MAO, combinacoes, eventosDoModo } from '../game/eventos';
import type { Carta, EstadoWanted, TipoEvento, TipoRecurso } from '../game/tipos';
import { Janela } from './Janela';

/** Da mão mais forte para a mais fraca. */
const ORDEM: TipoEvento[] = ['straightFlush', 'quadra', 'fullHouse', 'flush', 'straight', 'trinca', 'doisPares', 'par'];
const NAIPE: Record<TipoRecurso, string> = { bem: '♠', dinheiro: '♦', capanga: '♥', pista: '♣' };

/** Resumo dos eventos de um modo. Com `mao`, destaca os que o jogador já consegue formar. */
export const ListaEventos = ({ cooperativo, mao }: { cooperativo: boolean; mao?: Carta[] }) => (
  <ul className="guia">
    {ORDEM.map((t) => {
      const e = eventosDoModo(cooperativo)[t];
      const pronta = !!mao && combinacoes(t, mao).length > 0;
      return (
        <li key={t} className={pronta ? 'pronta' : undefined}>
          <h3>{NOME_MAO[t]}: {e.nome}{pronta && <span className="selo">na sua mão</span>}</h3>
          <p className="exemplo">
            {COMPOSICAO[t].exemplo.map(([tipo, nivel], i) => (
              <span key={i} className={tipo === 'dinheiro' || tipo === 'capanga' ? 'vermelha' : undefined}>{rotuloNivel(nivel)}{NAIPE[tipo]}</span>
            ))}
            <small>{COMPOSICAO[t].texto}</small>
          </p>
          <p><b>{e.quando}:</b> {e.efeito}</p>
        </li>
      );
    })}
  </ul>
);

/** Consulta rápida durante a partida: só os eventos do modo que está sendo jogado. */
export function GuiaEventos({ G, id, fechar }: { G: EstadoWanted; id: string; fechar: () => void }) {
  return (
    <Janela titulo="Guia de eventos" fechar={fechar}>
      <p>Descarte da mão as cartas que formam a mão de pôquer. Não vale repetir a mesma carta (mesmo naipe e valor), e o Ás vale 1.</p>
      <p className="naipes">♠ Bem · ♥ Capanga · ♦ Dinheiro · ♣ Pista</p>
      {emJogo(G, 'sombra') && <p><b>A Sombra do Pântano está em jogo: nenhum evento pode ser jogado até ela sair.</b></p>}
      <ListaEventos cooperativo={G.cooperativo} mao={G.jogadores[id].mao} />
      <button type="button" className="principal" onClick={fechar}>Voltar ao jogo</button>
    </Janela>
  );
}
