import { useCallback, useState } from 'react';
import { menorPagamento } from '../game/bot';
import { NOME_MAO, combinacoes, eventosLiberados } from '../game/eventos';
import { PERSONAGENS, PROCURADOS, chavesDe, nomeCarta, serveComo } from '../game/cartas';
import {
  LIMITE_BENS, LIMITE_MAO, LIMITE_NECROMANTE, bensNoLimite, PISTAS_CARNICAL, placarGrupo, calcularCacada, capangaDoCoveiro, custoCarta, emJogo, limitePreparar, nivelPersonagem, soma, totalPF,
  valorDinheiro, valorPistas,
} from '../game/regras';
import type { Carta, EstadoWanted, Jogador, ResultadoCacada } from '../game/tipos';
import { Ajuda } from './Ajuda';
import { GuiaEventos } from './Guia';
import { CartaJogo, CartaPersonagem, CartaProcurado, CartaVerso } from './Cartas';
import { JanelaEmboscada, JanelaEventos, JanelaPerdido, JanelaReuniao, JanelaRevelada, eventosJogaveis } from './Eventos';
import { Janela } from './Janela';
import { usePartida, type Configuracao } from './usePartida';

const s = (n: number, singular: string, plural = `${singular}s`) => `${n} ${n === 1 ? singular : plural}`;

export function Mesa({ config, sair }: { config: Configuracao; sair: () => void }) {
  const [cacadaVista, setCacadaVista] = useState(0);
  const [ajuda, setAjuda] = useState(false);
  const [guia, setGuia] = useState(false);
  // Os bots esperam enquanto o jogador lê o resultado, a ajuda ou o guia.
  const pausado = useCallback((G: EstadoWanted) => ajuda || guia || (G.ultimaCacada?.numero ?? 0) > cacadaVista, [cacadaVista, ajuda, guia]);
  const abrirGuia = () => setGuia(true);
  const { estado, visor, decisor, passarPara, ehHumano, jogar, assumir, fim } = usePartida(config, pausado);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [noMercado, setNoMercado] = useState<number[]>([]);
  const [alvo, setAlvo] = useState<number | null>(null);
  const [verEventos, setVerEventos] = useState(false);
  const [fimVisto, setFimVisto] = useState(false);

  if (!estado) return <main className="inicio"><p>Embaralhando as cartas…</p></main>;
  const { G, ctx } = estado;
  const eu = G.jogadores[visor];
  const minhaVez = decisor === visor;
  const pendencia = minhaVez ? G.pendencias[0]?.tipo : undefined;
  const saque = ctx.phase === 'saque' && minhaVez;
  const emAcao = ctx.phase === 'jogo' && minhaVez && !pendencia;

  const limpar = () => { setMarcadas([]); setNoMercado([]); setAlvo(null); };
  const fazer = (move: string, ...args: unknown[]) => { limpar(); jogar(visor, move, ...args); };
  const alternar = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const marcar = (c: Carta) => setMarcadas((m) => alternar(m, c.id));
  const nome = (id: string) => {
    const p = G.jogadores[id].personagem;
    const base = ehHumano(id) ? (config.humanos === 1 ? 'Você' : `Jogador ${Number(id) + 1}`) : `Bot ${Number(id) + 1}`;
    return p ? `${base} (${PERSONAGENS[p].nome})` : base;
  };

  const naMao = eu.mao.filter((c) => marcadas.includes(c.id));
  const bensMarcados = eu.bens.filter((c) => marcadas.includes(c.id));

  const cacada = G.ultimaCacada && G.ultimaCacada.numero > cacadaVista ? G.ultimaCacada : null;
  const escolhaPersonagem = minhaVez && !cacada && !passarPara && (ctx.phase === 'selecao' || pendencia === 'novoPersonagem');

  // Janelas de decisão só aparecem depois que o jogador viu o resultado anterior e assumiu a tela.
  const livre = minhaVez && !cacada && !passarPara;
  const grupo = G.cooperativo ? placarGrupo(G) : null;
  const clicarOculta = (i: number, k: number) => {
    if (pendencia === 'avanco') return () => fazer('avancoProcurado', i, k);
    return emAcao && !G.investigou ? () => fazer('investigar', i, k) : undefined;
  };

  const clicarMercado = (i: number) => {
    if (saque) return () => fazer('sacarInicial', i);
    if (pendencia === 'sorteGrande') return () => fazer('sorteGrande', i);
    if (emAcao) return () => setNoMercado((m) => alternar(m, i));
    return undefined;
  };
  const pegaDoDeck = saque ? () => fazer('sacarInicial', 'deck') : pendencia === 'sorteGrande' ? () => fazer('sorteGrande', 'deck') : undefined;

  return (
    <div className="mesa">
      <header className="topo">
        <strong className="marca">Wanted!</strong>
        <span>{G.cacados} de {G.totalProcurados} caçados</span>
        {grupo && <span className="grupo">Pacificação {grupo.pacificacao} × {grupo.caos} Caos</span>}
        {grupo && !fim && <span>{G.turnosAteAvanco === 1 ? 'Um procurado avança neste turno' : `Avanço em ${G.turnosAteAvanco} turnos`}</span>}
        <span className="vez" aria-live="polite">{fim ? 'Fim de jogo' : decisor && (minhaVez ? 'Sua vez' : `Vez de ${nome(decisor)}`)}</span>
        <span className="espaco" />
        {G.eventos && <button type="button" onClick={abrirGuia}>Guia de eventos</button>}
        <button type="button" onClick={() => setAjuda(true)}>Ajuda</button>
        <button type="button" onClick={sair}>Sair</button>
      </header>

      <section className="rivais" aria-label={G.cooperativo ? 'Seu grupo e notícias' : 'Adversários e notícias'}>
        {G.ordem.filter((id) => id !== visor).map((id) => (
          <Rival key={id} j={G.jogadores[id]} nome={nome(id)} ativo={decisor === id} maoAberta={G.cooperativo} />
        ))}
        <aside className="noticias" aria-label="Últimos acontecimentos">
          <ul>{G.registro.slice(-4).map((r, i) => <li key={`${G.registro.length}-${i}`}>{r}</li>)}</ul>
        </aside>
      </section>

      <div className="centro">
        <section aria-label="Procurados ativos">
          <h2>Procurados <small>{s(G.deckProcurados.length, 'no deck', 'no deck')}</small></h2>
          <div className="procurados">
            {G.ativos.map((a, i) => a && (
              <article key={a.id} className={`procurado${alvo === i ? ' alvo' : ''}`}>
                <CartaProcurado id={a.id} tamanho="g" marcada={alvo === i} onClick={emAcao ? () => setAlvo(alvo === i ? null : i) : undefined} />
                <div>
                  <h3>{PROCURADOS[a.id].nome}</h3>
                  <p className="dados">Nível {PROCURADOS[a.id].nivel} · {PROCURADOS[a.id].pf} PF · {PROCURADOS[a.id].pistas} em pistas</p>
                  <p className="efeito">{PROCURADOS[a.id].efeito}</p>
                  {a.id === 'necromante' && <p className="efeito">Já tomou {G.tomadosPeloNecromante} de {LIMITE_NECROMANTE}.</p>}
                  {chavesDe(a.id).map((k) => <p key={k.nome} className="efeito"><b>{k.nome}:</b> {k.texto}.</p>)}
                  <div className="ocultas">
                    {a.anexadas.map((x, k) => {
                      const vista = x.carta.nivel > 0;
                      if (vista) return <CartaJogo key={k} carta={x.carta} tamanho="p" espiada={!x.revelada} onClick={pendencia === 'avanco' && !x.revelada ? clicarOculta(i, k) : undefined} />;
                      const clique = clicarOculta(i, k);
                      return <CartaVerso key={k} tamanho="p" onClick={clique} rotulo={!clique ? 'Carta oculta' : pendencia === 'avanco' ? 'Revelar esta carta' : 'Investigar esta carta'} />;
                    })}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-label="Mercado">
          <h2>Mercado <small>deck {G.deck.length} · descarte {G.descarte.length}</small></h2>
          <div className="fila">
            {G.mercado.map((c, i) => c && <CartaJogo key={c.id} carta={c} marcada={noMercado.includes(i)} onClick={clicarMercado(i)} />)}
            <CartaVerso rotulo={pegaDoDeck ? 'Pegar do topo do deck' : 'Deck de jogo'} onClick={pegaDoDeck} />
          </div>
        </section>
      </div>

      <section className="minha-area" aria-label="Sua área de jogo">
        <div className="resumo">
          {eu.personagem && <CartaPersonagem id={eu.personagem} />}
          <div>
            <h2>{nome(visor)}</h2>
            {eu.personagem && <p>Nível {nivelPersonagem(eu.personagem, eu.premios)} · {totalPF(eu.premios)} PF</p>}
            {eu.personagem && <p className="efeito">{PERSONAGENS[eu.personagem].habilidade}</p>}
            <div className="ocultas">{eu.premios.map((p) => <CartaProcurado key={p} id={p} tamanho="p" />)}</div>
          </div>
        </div>
        <div className="equipe">
          <h3>Em jogo <small>bens {bensNoLimite(eu.bens)}/{LIMITE_BENS}</small></h3>
          <div className="fila">
            {eu.bens.map((c) => <CartaJogo key={c.id} carta={c} marcada={marcadas.includes(c.id)}
              onClick={emAcao || pendencia === 'descartarBens' ? () => marcar(c) : undefined} />)}
            {eu.capangas.map((c) => <CartaJogo key={c.id} carta={c} marcada={marcadas.includes(c.id)}
              onClick={pendencia === 'manterCapangas' ? () => marcar(c) : undefined} />)}
            {!eu.bens.length && !eu.capangas.length && <p className="vazio">Nenhum bem ou capanga em jogo.</p>}
          </div>
        </div>
        <div className="mao">
          <h3>Sua mão <small>{eu.mao.length}/{LIMITE_MAO}</small></h3>
          <div className="fila">
            {[...eu.mao].sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nivel - b.nivel).map((c) => (
              <CartaJogo key={c.id} carta={c} marcada={marcadas.includes(c.id)}
                onClick={emAcao || pendencia === 'descartarMao' || pendencia === 'manterCapangas' ? () => marcar(c) : undefined} />
            ))}
            {!eu.mao.length && <p className="vazio">Sua mão está vazia.</p>}
          </div>
        </div>
      </section>

      <footer className="comandos">
        {saque && <p className="aviso">Mão inicial: escolha {s(G.saquesIniciais, 'carta')} do mercado ou do deck.</p>}
        {pendencia === 'sorteGrande' && <p className="aviso"><b>Sorte Grande!</b> Você tem a menor fama: pegue 1 carta do mercado ou do deck.</p>}
        {pendencia === 'avanco' && <p className="aviso"><b>Os procurados avançam!</b> Toque numa carta anexada para revelá-la. Quem ficar com todas reveladas ataca a cidade.</p>}
        {pendencia === 'descartarMao' && (
          <Confirmar texto={`Limite de ${LIMITE_MAO} cartas: escolha ${eu.mao.length - LIMITE_MAO} da mão para descartar.`} rotulo="Descartar"
            pronto={naMao.length === eu.mao.length - LIMITE_MAO} acao={() => fazer('descartar', naMao.map((c) => c.id))} />
        )}
        {pendencia === 'descartarBens' && (
          <Confirmar texto={`Limite de ${LIMITE_BENS} bens: escolha ${bensNoLimite(eu.bens) - LIMITE_BENS} para descartar.`} rotulo="Descartar"
            pronto={bensNoLimite(bensMarcados) === bensMarcados.length && bensMarcados.length === bensNoLimite(eu.bens) - LIMITE_BENS}
            acao={() => fazer('descartar', bensMarcados.map((c) => c.id))} />
        )}
        {pendencia === 'manterCapangas' && !cacada && <ManterCapangas eu={eu} marcadas={marcadas} fazer={fazer} />}
        {emAcao && (
          <Acoes G={G} eu={eu} naMao={naMao} vender={bensMarcados} noMercado={noMercado} alvo={alvo} fazer={fazer}
            abrirEventos={eventosJogaveis(G, visor).length ? () => setVerEventos(true) : undefined} />
        )}
        {!minhaVez && !fim && <p className="aviso">{G.registro.at(-1)}</p>}
        {fim && <button type="button" className="principal" onClick={() => setFimVisto(false)}>Ver resultado</button>}
      </footer>

      <details className="registro">
        <summary>Registro da partida</summary>
        <ol>{[...G.registro].reverse().map((r, i) => <li key={G.registro.length - i}>{r}</li>)}</ol>
      </details>

      {verEventos && emAcao && <JanelaEventos G={G} id={visor} nome={nome} fazer={fazer} fechar={() => setVerEventos(false)} abrirGuia={abrirGuia} />}
      {livre && pendencia === 'perdidoNoDeserto' && <JanelaPerdido G={G} eu={eu} daVez={nome(ctx.currentPlayer)} fazer={fazer} abrirGuia={abrirGuia} />}
      {livre && pendencia === 'emboscada' && <JanelaEmboscada G={G} eu={eu} cacador={G.jogadores[ctx.currentPlayer]} nomeCacador={nome(ctx.currentPlayer)} fazer={fazer} abrirGuia={abrirGuia} />}
      {livre && pendencia === 'cacadaRevelada' && <JanelaRevelada G={G} eu={eu} fazer={fazer} abrirGuia={abrirGuia} />}
      {livre && pendencia === 'reuniao' && <JanelaReuniao G={G} nome={nome} fazer={fazer} />}
      {ajuda && <Ajuda fechar={() => setAjuda(false)} />}
      {guia && <GuiaEventos G={G} id={visor} fechar={() => setGuia(false)} />}
      {cacada && !ajuda && <Resultado r={cacada} nome={nome(cacada.jogador)} ataque={G.cooperativo} fechar={() => setCacadaVista(cacada.numero)} />}
      {!cacada && passarPara && (
        <Janela key={`passe-${passarPara}`} titulo="Passe o aparelho">
          <p>Agora é a vez de <b>{nome(passarPara)}</b>. Só confirme quando a pessoa certa estiver com a tela.</p>
          <button type="button" className="principal" onClick={() => { limpar(); assumir(passarPara); }}>Estou pronto</button>
        </Janela>
      )}
      {escolhaPersonagem && (
        <Janela key="personagem" titulo={ctx.phase === 'selecao' ? 'Escolha seu caçador' : 'Escolha um novo caçador'}>
          <div className="escolha">
            {eu.opcoes.map((id) => (
              <div key={id}>
                <CartaPersonagem id={id} tamanho="g" onClick={() => fazer('escolherPersonagem', id)} />
                <h3>{PERSONAGENS[id].nome}</h3>
                <p>{PERSONAGENS[id].habilidade}</p>
              </div>
            ))}
          </div>
        </Janela>
      )}
      {pendencia === 'perderPremio' && !cacada && !passarPara && (
        <Janela key="premio" titulo="Espectral leva um prêmio">
          <p>Escolha qual dos seus prêmios será perdido. Depois, você ainda decide como lidar com a derrota.</p>
          <div className="escolha">
            {eu.premios.map((p) => (
              <div key={p}><CartaProcurado id={p} onClick={() => fazer('entregarPremio', p)} /><p>−{PROCURADOS[p].pf} PF</p></div>
            ))}
          </div>
        </Janela>
      )}
      {pendencia === 'derrota' && !cacada && !passarPara && (
        <Janela key="derrota" titulo="Seu caçador foi derrotado">
          <p>Entregue um prêmio para sobreviver e continuar o turno:</p>
          <div className="escolha">
            {eu.premios.map((p) => (
              <div key={p}><CartaProcurado id={p} onClick={() => fazer('resolverDerrota', p)} /><p>−{PROCURADOS[p].pf} PF</p></div>
            ))}
          </div>
          <p>Ou mantenha os prêmios, perca a mão e tudo o que está em jogo, e recomece com outro caçador. O turno termina.</p>
          <button type="button" onClick={() => fazer('resolverDerrota', null)}>Trocar de caçador</button>
        </Janela>
      )}
      {fim && !cacada && !fimVisto && (
        <Janela key="fim" titulo={fim.grupo ? (fim.grupo.venceu ? 'Vitória: o Oeste está salvo!' : 'Derrota: o caos dominou o Oeste') : fim.vencedores.length > 1 ? 'Vitória compartilhada!' : `Vitória: ${nome(fim.vencedores[0])}`}>
          {fim.grupo && <p>Pacificação <b>{fim.grupo.pacificacao}</b> × <b>{fim.grupo.caos}</b> Caos. {fim.grupo.venceu ? 'O grupo protegeu as cidades.' : 'O grupo precisava de mais PF do que o caos.'}</p>}
          {fim.duelo && <p>A fama empatou, e o duelo foi decidido pela melhor mão de pôquer.</p>}
          <ol className="placar">
            {[...G.ordem].sort((a, b) => fim.pf[b] - fim.pf[a]).map((id) => (
              <li key={id}><span>{!fim.grupo && fim.vencedores.includes(id) ? '★ ' : ''}{nome(id)}</span><b>{fim.pf[id]} PF</b></li>
            ))}
          </ol>
          <div className="linha">
            <button type="button" className="principal" onClick={sair}>Nova partida</button>
            <button type="button" onClick={() => setFimVisto(true)}>Ver a mesa</button>
          </div>
        </Janela>
      )}
    </div>
  );
}

function Rival({ j, nome, ativo, maoAberta }: { j: Jogador; nome: string; ativo: boolean; maoAberta: boolean }) {
  return (
    <article className={`rival${ativo ? ' ativo' : ''}`}>
      {j.personagem ? <CartaPersonagem id={j.personagem} tamanho="p" /> : <CartaVerso tamanho="p" rotulo="Personagem não escolhido" />}
      <div>
        <h3>{nome}</h3>
        <p>{j.personagem ? `Nível ${nivelPersonagem(j.personagem, j.premios)} · ` : ''}{totalPF(j.premios)} PF · {s(j.mao.length, 'carta')} na mão</p>
        <div className="ocultas">
          {[...j.bens, ...j.capangas].map((c) => <CartaJogo key={c.id} carta={c} tamanho="p" />)}
          {j.premios.map((p) => <CartaProcurado key={p} id={p} tamanho="p" />)}
        </div>
        {maoAberta && j.mao.length > 0 && <><p>Mão</p><div className="ocultas">{j.mao.map((c) => <CartaJogo key={c.id} carta={c} tamanho="p" />)}</div></>}
      </div>
    </article>
  );
}

function Confirmar({ texto, rotulo, pronto, acao }: { texto: string; rotulo: string; pronto: boolean; acao: () => void }) {
  return <><p className="aviso">{texto}</p><button type="button" className="principal" disabled={!pronto} onClick={acao}>{rotulo}</button></>;
}

type Fazer = (move: string, ...args: unknown[]) => void;

/** Usa as cartas marcadas pelo jogador ou, se não houver, o menor pagamento possível. */
function pagamento(marcadas: Carta[], disponiveis: Carta[], alvo: number, valor?: (c: Carta) => number) {
  if (alvo <= 0) return { cartas: [] as Carta[], suficiente: true, automatico: false };
  if (marcadas.length) return { cartas: marcadas, suficiente: soma(marcadas.map(valor ?? ((c) => c.nivel))) >= alvo, automatico: false };
  const cartas = menorPagamento(disponiveis, alvo, valor);
  return { cartas: cartas ?? [], suficiente: !!cartas, automatico: true };
}

function ManterCapangas({ eu, marcadas, fazer }: { eu: Jogador; marcadas: string[]; fazer: Fazer }) {
  const manter = eu.capangas.filter((c) => marcadas.includes(c.id));
  const dinheiro = eu.mao.filter((c) => serveComo(c, 'dinheiro'));
  const custo = valorDinheiro(manter);
  const p = pagamento(dinheiro.filter((c) => marcadas.includes(c.id)), dinheiro, custo);
  return (
    <>
      <p className="aviso">Fim da caçada: marque os capangas que quer manter e pague o nível de cada um.</p>
      <button type="button" className="principal" disabled={!manter.length || !p.suficiente}
        onClick={() => fazer('manterCapangas', manter.map((c) => c.id), p.cartas.map((c) => c.id))}>
        Manter<small>{manter.length ? (p.suficiente ? `paga ${p.cartas.map(nomeCarta).join(' + ')}` : `faltam recursos: custa ${custo}`) : 'marque os capangas'}</small>
      </button>
      <button type="button" onClick={() => fazer('manterCapangas', [], [])}>Dispensar todos</button>
    </>
  );
}

function Acoes({ G, eu, naMao, vender, noMercado, alvo, fazer, abrirEventos }: {
  G: EstadoWanted; eu: Jogador; naMao: Carta[]; vender: Carta[]; noMercado: number[]; alvo: number | null; fazer: Fazer; abrirEventos?: () => void;
}) {
  const somaMercado = soma(noMercado.map((i) => G.mercado[i]?.nivel ?? 0));
  const limite = limitePreparar(eu.personagem);

  const baixar = naMao.filter((c) => c.tipo === 'bem' || c.tipo === 'capanga');
  const custo = soma(baixar.map((c) => custoCarta(c, eu.personagem)));
  const falta = custo - valorDinheiro(vender);
  const compra = pagamento(naMao.filter((c) => c.tipo === 'dinheiro'), eu.mao.filter((c) => serveComo(c, 'dinheiro') && !baixar.includes(c)), falta);

  const ativo = alvo === null ? null : G.ativos[alvo];
  const pistas = ativo && pagamento(
    naMao.filter((c) => serveComo(c, 'pista')), eu.mao.filter((c) => serveComo(c, 'pista')),
    PROCURADOS[ativo.id].pistas, (c) => valorPistas([c], eu.personagem),
  );
  // Straight: a soma da sequência vale como dinheiro. Só aparece quando paga o que está marcado.
  const sequencia = eventosLiberados(G) && baixar.length
    ? combinacoes('straight', eu.mao.filter((c) => !baixar.includes(c))).filter((m) => valorDinheiro(m) >= falta).at(-1) : undefined;
  // Trinca no cooperativo: vale como pistas, completada com pistas comuns se for preciso.
  const implacavel = ativo && eventosLiberados(G) && G.cooperativo ? combinacoes('trinca', eu.mao).map((trinca) => ({
    trinca,
    resto: menorPagamento(eu.mao.filter((c) => serveComo(c, 'pista') && !trinca.includes(c)),
      PROCURADOS[ativo.id].pistas - valorPistas(trinca, eu.personagem), (c) => valorPistas([c], eu.personagem)),
  })).find((x) => x.resto) : undefined;
  const reforco = ativo?.id === 'coveiro' ? capangaDoCoveiro(G) : undefined;
  const previsao = ativo && eu.personagem && calcularCacada({
    personagem: eu.personagem, premios: eu.premios, bens: eu.bens, capangas: eu.capangas, procurado: ativo.id,
    anexadas: [...ativo.anexadas.map((a) => a.carta).filter((c) => c.nivel), ...(reforco ? [reforco] : [])], topo: [],
  });
  const alerta = ativo && ({
    ezekiel: 'mais até 15 do efeito',
    noturna: 'uma Pista no topo do deck dá a vitória a ela',
    carnical: `guarde mais ${PISTAS_CARNICAL} Pistas para descartar na caçada`,
    coveiro: reforco && `já com o ${nomeCarta(reforco)} do descarte`,
  } as Record<string, string | undefined>)[ativo.id];
  const incognitas = ativo?.anexadas.filter((a) => !a.carta.nivel).length ?? 0;

  return (
    <>
      <p className="aviso">
        <b>{s(G.acoes, 'ação', 'ações')}</b>
        {previsao
          ? ` · Previsão: você ${previsao.totalCacador} × ${previsao.totalProcurado}${incognitas ? ` + ${s(incognitas, 'carta oculta', 'cartas ocultas')}` : ''}${alerta ? `; ${alerta}` : ''}`
          : ' · Marque cartas do mercado, da mão ou um procurado.'}
      </p>
      <button type="button" disabled={!noMercado.length || somaMercado > limite} onClick={() => fazer('preparar', noMercado)}>
        Preparar-se<small>{noMercado.length ? `soma ${somaMercado} de ${limite}` : 'marque no mercado'}</small>
      </button>
      <button type="button" disabled={!baixar.length || !compra.suficiente}
        onClick={() => fazer('comprar', baixar.map((c) => c.id), compra.cartas.map((c) => c.id), vender.map((c) => c.id))}>
        Comprar<small>{!baixar.length ? 'marque bens ou capangas da mão'
          : !compra.suficiente ? `custa ${custo}: falta dinheiro`
          : `custa ${custo}: ${[...vender.map((c) => `vende ${nomeCarta(c)}`), ...compra.cartas.map(nomeCarta)].join(' + ')}`}</small>
      </button>
      {sequencia && (
        <button type="button" onClick={() => fazer('comprar', baixar.map((c) => c.id), [], vender.map((c) => c.id), sequencia.map((c) => c.id))}>
          Comprar com {NOME_MAO.straight}<small>gasta {sequencia.map(nomeCarta).join(' + ')}</small>
        </button>
      )}
      <button type="button" disabled={G.explorou} onClick={() => fazer('explorar')}>
        Explorar<small>{G.explorou ? 'já usada neste turno' : 'troca o mercado'}</small>
      </button>
      <button type="button" disabled>
        Investigar<small>{G.investigou ? 'já usada neste turno' : 'toque numa carta oculta'}</small>
      </button>
      <button type="button" className="principal" disabled={!pistas?.suficiente} onClick={() => fazer('cacar', alvo, pistas!.cartas.map((c) => c.id))}>
        Caçar<small>{!ativo ? 'escolha um procurado' : pistas!.suficiente ? `gasta ${pistas!.cartas.map(nomeCarta).join(' + ')}` : `precisa de ${PROCURADOS[ativo.id].pistas} em pistas`}</small>
      </button>
      {implacavel && (
        <button type="button" className="principal" onClick={() => fazer('cacar', alvo, implacavel.resto!.map((c) => c.id), implacavel.trinca.map((c) => c.id))}>
          Caçar com {NOME_MAO.trinca}<small>gasta {[...implacavel.trinca, ...implacavel.resto!].map(nomeCarta).join(' + ')}</small>
        </button>
      )}
      {G.eventos && (
        <button type="button" className={abrirEventos ? 'evento' : ''} disabled={!abrirEventos} onClick={abrirEventos}>
          Eventos<small>{abrirEventos ? 'você tem uma mão pronta' : emJogo(G, 'sombra') ? 'bloqueados pela Sombra' : 'sem mão para jogar agora'}</small>
        </button>
      )}
      <button type="button" onClick={() => fazer('encerrarAcoes')}>Passar</button>
    </>
  );
}

function Resultado({ r, nome, ataque, fechar }: { r: ResultadoCacada; nome: string; ataque: boolean; fechar: () => void }) {
  const lado = (titulo: string, linhas: ResultadoCacada['linhasCacador'], total: number) => (
    <div>
      <h3>{titulo}</h3>
      <ul>{linhas.map((l, i) => <li key={i}><span>{l.rotulo}</span><b>{l.valor}</b></li>)}</ul>
      <p className="total">{total}</p>
    </div>
  );
  return (
    <Janela titulo={r.venceu ? 'Procurado capturado!' : 'O procurado venceu'} fechar={fechar}>
      <div className="duelo">
        <CartaPersonagem id={r.personagem} apagada={!r.venceu} />
        <span className="versus">{r.totalCacador} × {r.totalProcurado}</span>
        <CartaProcurado id={r.procurado} apagada={r.venceu} />
      </div>
      <div className="contas">
        {lado(nome, r.linhasCacador, r.totalCacador)}
        {lado(PROCURADOS[r.procurado].nome, r.linhasProcurado, r.totalProcurado)}
      </div>
      {r.motivo && <p><b>{r.motivo}</b></p>}
      {ataque && !r.venceu && <p><b>Com todas as cartas reveladas, o procurado atacou a cidade.</b> Ele foi para a Pilha de Caos.</p>}
      <p>Cartas anexadas ao procurado:</p>
      <div className="ocultas">{r.anexadas.map((c) => <CartaJogo key={c.id} carta={c} tamanho="p" />)}</div>
      {r.topo.length > 0 && <><p>{r.procurado === 'noturna' ? 'Revelada do deck por Noturna:' : 'Reveladas do deck por Ezekiel:'}</p><div className="ocultas">{r.topo.map((c) => <CartaJogo key={c.id} carta={c} tamanho="p" />)}</div></>}
      {r.perdidas.length > 0 && <p>Efeito do procurado descartou: {r.perdidas.map(nomeCarta).join(', ')}.</p>}
      {r.linhasCacador.some((l) => l.rotulo.startsWith('Dinamite')) && <p>A Dinamite explodiu e foi descartada.</p>}
      <button type="button" className="principal" autoFocus onClick={fechar}>Continuar</button>
    </Janela>
  );
}
