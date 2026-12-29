import { useState } from 'react';
import type { ModoPartida } from '../game/tipos';
import { Ajuda } from './Ajuda';
import { imagemCapa } from './Cartas';
import { Mesa } from './Mesa';
import type { Configuracao } from './usePartida';

const MODOS: { id: ModoPartida; nome: string; texto: string }[] = [
  { id: 'rapido', nome: 'Rápido', texto: '5 procurados' },
  { id: 'padrao', nome: 'Padrão', texto: '7 procurados' },
  { id: 'lendario', nome: 'Lendário', texto: '12 procurados' },
];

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
  const [partida, setPartida] = useState<{ n: number; config: Configuracao } | null>(null);
  const [ajuda, setAjuda] = useState(false);

  if (partida) return <Mesa key={partida.n} config={partida.config} sair={() => setPartida(null)} />;

  const minBots = humanos === 1 ? 1 : 0;
  const opcoesBots = [0, 1, 2, 3].filter((b) => b >= minBots && b + humanos <= 4);
  const mudarHumanos = (h: number) => {
    setHumanos(h);
    setBots((b) => Math.min(Math.max(b, h === 1 ? 1 : 0), 4 - h));
  };

  return (
    <main className="inicio">
      <img className="capa" src={imagemCapa} alt="Capa do jogo Wanted!" />
      <section className="cartaz">
        <h1>Wanted!</h1>
        <p>Cace os procurados do Oeste Selvagem e termine com mais Pontos de Fama.</p>
        <Opcoes titulo="Jogadores neste aparelho" valores={[1, 2, 3, 4]} valor={humanos} mudar={mudarHumanos} />
        <Opcoes titulo="Bots" valores={opcoesBots} valor={bots} mudar={setBots} />
        <fieldset>
          <legend>Duração</legend>
          <div className="opcoes">
            {MODOS.map((m) => (
              <button type="button" key={m.id} aria-pressed={m.id === modo} onClick={() => setModo(m.id)}>
                {m.nome}<small>{m.texto}</small>
              </button>
            ))}
          </div>
        </fieldset>
        <div className="linha">
          <button type="button" className="principal" onClick={() => setPartida({ n: Date.now(), config: { humanos, bots, modo } })}>Começar a caçada</button>
          <button type="button" onClick={() => setAjuda(true)}>Como jogar</button>
        </div>
        <p className="nota">Protótipo da versão 1, na variante Zero Poker (sem eventos).</p>
      </section>
      {ajuda && <Ajuda fechar={() => setAjuda(false)} />}
    </main>
  );
}
