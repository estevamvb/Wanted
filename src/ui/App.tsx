import { useState } from 'react';
import type { Dificuldade, Elenco, ModoPartida } from '../game/tipos';
import { Ajuda } from './Ajuda';
import { imagemCapa } from './Cartas';
import { Mesa } from './Mesa';
import type { Configuracao } from './usePartida';

const MODOS: { id: ModoPartida; nome: string; texto: string }[] = [
  { id: 'rapido', nome: 'Rápido', texto: '5 procurados' },
  { id: 'padrao', nome: 'Padrão', texto: '7 procurados' },
  { id: 'lendario', nome: 'Lendário', texto: '12 procurados' },
];

const DIFICULDADES: { id: Dificuldade; nome: string; texto: string }[] = [
  { id: 'facil', nome: 'Fácil', texto: 'avanço a cada 3 turnos' },
  { id: 'normal', nome: 'Normal', texto: 'avanço a cada 2 turnos' },
  { id: 'dificil', nome: 'Difícil', texto: 'todo turno, como no manual' },
];
const TIPOS = [
  { id: false, nome: 'Competitivo', texto: 'mais fama vence' },
  { id: true, nome: 'Cooperativo', texto: 'solo ou em grupo' },
];
const ELENCOS: { id: Elenco; nome: string; texto: string }[] = [
  { id: 'comuns', nome: 'Comuns', texto: 'bom para começar' },
  { id: 'aberracoes', nome: 'Weird West', texto: 'só Aberrações' },
  { id: 'misto', nome: 'Misto', texto: 'os 24 no sorteio' },
];
const EVENTOS = [
  { id: true, nome: 'Com eventos', texto: 'mãos de pôquer' },
  { id: false, nome: 'Zero Poker', texto: 'sem eventos' },
];

function Escolha<T extends string | boolean>({ titulo, itens, valor, mudar }: {
  titulo: string; itens: { id: T; nome: string; texto: string }[]; valor: T; mudar: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      <div className="opcoes">
        {itens.map((m) => (
          <button type="button" key={String(m.id)} aria-pressed={m.id === valor} onClick={() => mudar(m.id)}>{m.nome}<small>{m.texto}</small></button>
        ))}
      </div>
    </fieldset>
  );
}

function Opcoes({ titulo, valores, valor, mudar }: { titulo: string; valores: number[]; valor: number; mudar: (n: number) => void }) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      <div className="opcoes">
        {valores.map((v) => <button type="button" key={v} aria-pressed={v === valor} onClick={() => mudar(v)}>{v}</button>)}
      </div>
    </fieldset>
  );
}

export function App() {
  const [humanos, setHumanos] = useState(1);
  const [bots, setBots] = useState(2);
  const [modo, setModo] = useState<ModoPartida>('padrao');
  const [cooperativo, setCooperativo] = useState(false);
  const [dificuldade, setDificuldade] = useState<Dificuldade>('normal');
  const [eventos, setEventos] = useState(true);
  const [elenco, setElenco] = useState<Elenco>('comuns');
  const [partida, setPartida] = useState<{ n: number; config: Configuracao } | null>(null);
  const [ajuda, setAjuda] = useState(false);

  if (partida) return <Mesa key={partida.n} config={partida.config} sair={() => setPartida(null)} />;

  const minimo = (h: number, coop: boolean) => (h === 1 && !coop ? 1 : 0);
  const minBots = minimo(humanos, cooperativo);
  const opcoesBots = [0, 1, 2, 3].filter((b) => b >= minBots && b + humanos <= 4);
  const mudarHumanos = (h: number) => {
    setHumanos(h);
    setBots((b) => Math.min(Math.max(b, minimo(h, cooperativo)), 4 - h));
  };

  return (
    <main className="inicio">
      <img className="capa" src={imagemCapa} alt="Capa do jogo Wanted!" />
      <section className="cartaz">
        <h1>Wanted!</h1>
        <p>Cace os procurados do Oeste Selvagem antes que os outros cheguem primeiro, ou junte o grupo para proteger as cidades.</p>
        <Escolha titulo="Modo" itens={TIPOS} valor={cooperativo} mudar={(c) => { setCooperativo(c); setBots((b) => Math.max(b, minimo(humanos, c))); }} />
        <Opcoes titulo="Jogadores neste aparelho" valores={[1, 2, 3, 4]} valor={humanos} mudar={mudarHumanos} />
        <Opcoes titulo="Bots" valores={opcoesBots} valor={bots} mudar={setBots} />
        {cooperativo && <Escolha titulo="Dificuldade" itens={DIFICULDADES} valor={dificuldade} mudar={setDificuldade} />}
        <Escolha titulo="Procurados" itens={ELENCOS} valor={elenco} mudar={setElenco} />
        <Escolha titulo="Eventos" itens={EVENTOS} valor={eventos} mudar={setEventos} />
        <Escolha titulo="Duração" itens={MODOS} valor={modo} mudar={setModo} />
        <div className="linha">
          <button type="button" className="principal" onClick={() => setPartida({ n: Date.now(), config: { humanos, bots, opcoes: { modo, elenco, cooperativo, dificuldade, eventos } } })}>Começar a caçada</button>
          <button type="button" onClick={() => setAjuda(true)}>Como jogar</button>
        </div>
        <p className="nota">Protótipo da versão 2.0 das regras.</p>
      </section>
      {ajuda && <Ajuda fechar={() => setAjuda(false)} />}
    </main>
  );
}
