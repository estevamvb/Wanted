import { useState } from 'react';
import { PROCURADOS, nomeCarta, rotuloNivel, serveComo } from '../game/cartas';
import { NOME_MAO, combinacoes, eventosDoModo, eventosLiberados, nivelDaMao } from '../game/eventos';
import { LIMITE_NECROMANTE, PISTAS_CARNICAL, calcularCacada } from '../game/regras';
import type { Carta, EstadoWanted, Jogador, TipoEvento } from '../game/tipos';
import { CartaJogo, CartaPersonagem, CartaProcurado } from './Cartas';
import { Janela } from './Janela';

/** Abre o guia por cima da janela, sem perder a decisão. */
const BotaoGuia = ({ abrir }: { abrir: () => void }) => <button type="button" onClick={abrir}>Guia de eventos</button>;

type Fazer = (move: string, ...args: unknown[]) => void;
const ids = (cs: Carta[]) => cs.map((c) => c.id);

/** Uma mão de pôquer pronta para jogar, com as cartas que serão gastas. */
function Opcao({ cartas, rotulo, onClick }: { cartas: Carta[]; rotulo: string; onClick: () => void }) {
  return (
    <div className="opcao-evento">
      <div className="ocultas">{cartas.map((c) => <CartaJogo key={c.id} carta={c} tamanho="p" />)}</div>
      <button type="button" onClick={onClick}>{rotulo}</button>
    </div>
  );
}

const Titulo = ({ G, tipo }: { G: EstadoWanted; tipo: TipoEvento }) => {
  const e = eventosDoModo(G.cooperativo)[tipo];
  return <><h3>{NOME_MAO[tipo]}: {e.nome}</h3><p>{e.quando}: {e.efeito}</p></>;
};

export const TIPOS_DO_TURNO: TipoEvento[] = ['quadra', 'flush', 'doisPares'];

/** Eventos que podem ser jogados agora, nas ações do próprio turno. */
export function eventosJogaveis(G: EstadoWanted, id: string): TipoEvento[] {
  const { mao } = G.jogadores[id];
  if (!eventosLiberados(G)) return [];
  return TIPOS_DO_TURNO.filter((t) => {
    const maos = combinacoes(t, mao);
    if (!maos.length) return false;
    if (t === 'quadra') return !G.cooperativo || G.ativos.some((a) => a?.anexadas.some((x) => x.revelada));
    if (t === 'doisPares') return G.cooperativo ? G.ordem.length > 1 : maos.some((m) => bensFurtaveis(G, id, m).length);
    return true;
  });
}

const bensFurtaveis = (G: EstadoWanted, id: string, mao: Carta[]) =>
  G.ordem.filter((p) => p !== id).flatMap((p) => G.jogadores[p].bens.filter((b) => b.nivel <= nivelDaMao(mao)).map((bem) => ({ p, bem })));

export function JanelaEventos({ G, id, nome, fazer, fechar, abrirGuia }: {
  abrirGuia: () => void;
  G: EstadoWanted; id: string; nome: (id: string) => string; fazer: Fazer; fechar: () => void;
}) {
  const { mao } = G.jogadores[id];
  const jogar = (move: string, ...args: unknown[]) => { fechar(); fazer(move, ...args); };
  const tipos = eventosJogaveis(G, id);
  return (
    <Janela titulo="Seus eventos" fechar={fechar}>
      {tipos.includes('quadra') && (
        <section>
          <Titulo G={G} tipo="quadra" />
          {combinacoes('quadra', mao).map((m) => (G.cooperativo
            ? G.ativos.map((a, i) => a?.anexadas.some((x) => x.revelada) && (
              <Opcao key={`${m[0].id}-${a.id}`} cartas={m} rotulo={`Esconder as cartas de ${PROCURADOS[a.id].nome}`} onClick={() => jogar('eventoQuadra', ids(m), i)} />
            ))
            : <Opcao key={m[0].id} cartas={m} rotulo={`Descartar bens e capangas rivais até ${rotuloNivel(nivelDaMao(m))}`} onClick={() => jogar('eventoQuadra', ids(m))} />))}
        </section>
      )}
      {tipos.includes('flush') && (
        <section>
          <Titulo G={G} tipo="flush" />
          {combinacoes('flush', mao).map((m) => <Opcao key={m[0].id} cartas={m} rotulo="Ganhar 2 ações" onClick={() => jogar('eventoAcoesExtras', ids(m))} />)}
        </section>
      )}
      {tipos.includes('doisPares') && (
        <section>
          <Titulo G={G} tipo="doisPares" />
          {combinacoes('doisPares', mao).map((m) => (G.cooperativo
            ? <Opcao key={ids(m).join()} cartas={m} rotulo="Reunir o grupo" onClick={() => jogar('eventoReuniao', ids(m))} />
            : bensFurtaveis(G, id, m).map(({ p, bem }) => (
              <Opcao key={ids(m).join() + bem.id} cartas={m} rotulo={`Tomar ${nomeCarta(bem)} de ${nome(p)}`} onClick={() => jogar('eventoFurto', ids(m), p, bem.id)} />
            ))))}
        </section>
      )}
      {!tipos.length && <p>Nenhum evento pode ser jogado agora.</p>}
      <div className="linha"><button type="button" onClick={fechar}>Fechar</button><BotaoGuia abrir={abrirGuia} /></div>
    </Janela>
  );
}

/** Full House no início do turno de um adversário. */
export function JanelaPerdido({ G, eu, daVez, fazer, abrirGuia }: { abrirGuia: () => void; G: EstadoWanted; eu: Jogador; daVez: string; fazer: Fazer }) {
  return (
    <Janela titulo={`Vai começar o turno de ${daVez}`}>
      <Titulo G={G} tipo="fullHouse" />
      {combinacoes('fullHouse', eu.mao).map((m) => (
        <Opcao key={ids(m).join()} cartas={m} rotulo="Tirar o turno" onClick={() => fazer('eventoPerdido', ids(m))} />
      ))}
      <div className="linha"><button type="button" className="principal" onClick={() => fazer('eventoPerdido', null)}>Guardar as cartas</button><BotaoGuia abrir={abrirGuia} /></div>
    </Janela>
  );
}

/** Trinca quando um adversário anuncia uma caçada. */
export function JanelaEmboscada({ G, eu, cacador, nomeCacador, fazer, abrirGuia }: {
  abrirGuia: () => void;
  G: EstadoWanted; eu: Jogador; cacador: Jogador; nomeCacador: string; fazer: Fazer;
}) {
  const alvo = G.ativos[G.cacada!.posicao]!;
  const r = calcularCacada({
    personagem: cacador.personagem!, premios: cacador.premios, bens: cacador.bens, capangas: cacador.capangas, procurado: alvo.id,
    anexadas: alvo.anexadas.map((a) => a.carta).filter((c) => c.nivel), topo: [], bonusProcurado: G.cacada!.bonusProcurado,
  });
  const ocultas = alvo.anexadas.filter((a) => !a.carta.nivel).length;
  return (
    <Janela titulo="Um adversário saiu à caça">
      <div className="duelo">
        <CartaPersonagem id={cacador.personagem!} />
        <span className="versus">{r.totalCacador} × {r.totalProcurado}</span>
        <CartaProcurado id={alvo.id} />
      </div>
      <p>{nomeCacador} caça {PROCURADOS[alvo.id].nome}{ocultas ? `. O procurado ainda tem ${ocultas} ${ocultas === 1 ? 'carta oculta' : 'cartas ocultas'} para somar` : ''}.</p>
      <Titulo G={G} tipo="trinca" />
      {combinacoes('trinca', eu.mao).map((m) => (
        <Opcao key={ids(m).join()} cartas={m} rotulo={`Armar emboscada: +${nivelDaMao(m)}`} onClick={() => fazer('eventoEmboscada', ids(m))} />
      ))}
      <div className="linha"><button type="button" className="principal" onClick={() => fazer('eventoEmboscada', null)}>Deixar passar</button><BotaoGuia abrir={abrirGuia} /></div>
    </Janela>
  );
}

/** Cartas reveladas: última chance de o caçador mudar o resultado. */
export function JanelaRevelada({ G, eu, fazer, abrirGuia }: { abrirGuia: () => void; G: EstadoWanted; eu: Jogador; fazer: Fazer }) {
  const { posicao, topo, ...bonus } = G.cacada!;
  const alvo = G.ativos[posicao]!;
  const anexadas = alvo.anexadas.map((a) => a.carta);
  const r = calcularCacada({ personagem: eu.personagem!, premios: eu.premios, bens: eu.bens, capangas: eu.capangas, procurado: alvo.id, anexadas, topo, ...bonus });
  const jogaveis = eventosLiberados(G);
  // Para vencer O Carniçal, sugere as 2 pistas de menor nível.
  const pistas = alvo.id === 'carnical' && !bonus.pistasExtras
    ? eu.mao.filter((c) => serveComo(c, 'pista')).sort((a, b) => a.nivel - b.nivel).slice(0, PISTAS_CARNICAL) : [];
  const podeDescartar = pistas.length === PISTAS_CARNICAL;
  const vagas = alvo.id === 'necromante' ? LIMITE_NECROMANTE - G.tomadosPeloNecromante : 0;
  const pares = jogaveis ? combinacoes('par', eu.mao, vagas > 0) : [];
  const planos = !jogaveis || bonus.anularAnexos ? [] : combinacoes('straightFlush', eu.mao);
  const cheias = jogaveis && G.cooperativo ? combinacoes('fullHouse', eu.mao).slice(0, 1) : [];
  return (
    <Janela titulo={r.venceu ? 'Você está vencendo' : 'O procurado está vencendo'}>
      <div className="duelo">
        <CartaPersonagem id={eu.personagem!} apagada={!r.venceu} />
        <span className="versus" aria-live="polite">{r.totalCacador} × {r.totalProcurado}</span>
        <CartaProcurado id={alvo.id} apagada={r.venceu} />
      </div>
      <p>Cartas reveladas:</p>
      <div className="ocultas">{anexadas.map((c) => <CartaJogo key={c.id} carta={c} tamanho="p" />)}</div>
      {!r.venceu && <p>{r.motivo ?? 'Jogue eventos para virar a caçada ou aceite o resultado. Empate é vitória do procurado.'}</p>}
      {podeDescartar && (
        <section><h3>Exigência do Carniçal</h3>
          <Opcao cartas={pistas} rotulo={`Descartar ${PISTAS_CARNICAL} Pistas`} onClick={() => fazer('descartarPistas', ids(pistas))} /></section>
      )}
      {vagas > 0 && pares.length > 0 && <p>Capangas gastos em eventos ficam com o Necromante e somam para ele (ainda cabem {vagas}).</p>}
      {pares.length > 0 && <section><Titulo G={G} tipo="par" />
        {pares.map((m) => <Opcao key={m[0].id} cartas={m} rotulo={`Somar +${m[0].nivel}`} onClick={() => fazer('eventoNaCacada', 'par', ids(m))} />)}</section>}
      {planos.length > 0 && <section><Titulo G={G} tipo="straightFlush" />
        {planos.map((m) => <Opcao key={m[0].id} cartas={m} rotulo="Zerar bens e capangas do procurado" onClick={() => fazer('eventoNaCacada', 'straightFlush', ids(m))} />)}</section>}
      {cheias.length > 0 && <section><Titulo G={G} tipo="fullHouse" />
        {cheias.flatMap((m) => anexadas.map((c, i) => (
          <Opcao key={c.id} cartas={m} rotulo={`Descartar ${nomeCarta(c)} do procurado`} onClick={() => fazer('eventoNaCacada', 'fullHouse', ids(m), i)} />
        )))}</section>}
      <div className="linha">
        <button type="button" className="principal" onClick={() => fazer('concluirCacada')}>{r.venceu ? 'Capturar' : 'Aceitar o resultado'}</button>
        {G.eventos && <BotaoGuia abrir={abrirGuia} />}
      </div>
    </Janela>
  );
}

/** Dois Pares no cooperativo: o grupo troca cartas à vontade. */
export function JanelaReuniao({ G, nome, fazer }: { G: EstadoWanted; nome: (id: string) => string; fazer: Fazer }) {
  const [escolhida, setEscolhida] = useState<{ de: string; carta: Carta } | null>(null);
  return (
    <Janela titulo="Reunião de emergência">
      <p>Toque numa carta e escolha quem vai recebê-la. Cartas da mão vão para a mão; bens e capangas em jogo continuam em jogo.</p>
      {G.ordem.map((p) => {
        const j = G.jogadores[p];
        const area = (titulo: string, cartas: Carta[]) => cartas.length > 0 && (
          <><p>{titulo}</p><div className="ocultas">{cartas.map((c) => (
            <CartaJogo key={c.id} carta={c} tamanho="p" marcada={escolhida?.carta.id === c.id} onClick={() => setEscolhida({ de: p, carta: c })} />
          ))}</div></>
        );
        return (
          <section key={p}>
            <h3>{nome(p)}</h3>
            {area('Mão', j.mao)}
            {area('Em jogo', [...j.bens, ...j.capangas])}
            {escolhida && escolhida.de !== p && (
              <button type="button" onClick={() => { fazer('transferir', escolhida.de, escolhida.carta.id, p); setEscolhida(null); }}>
                Entregar {nomeCarta(escolhida.carta)} aqui
              </button>
            )}
          </section>
        );
      })}
      <button type="button" className="principal" onClick={() => fazer('encerrarReuniao')}>Encerrar reunião</button>
    </Janela>
  );
}
