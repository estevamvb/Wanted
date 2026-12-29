import { Janela } from './Janela';

export const Ajuda = ({ fechar }: { fechar: () => void }) => (
  <Janela titulo="Como jogar" fechar={fechar}>
    <div className="ajuda">
      <p><b>Objetivo:</b> ter mais Pontos de Fama (PF) quando o último procurado for caçado.</p>
      <h3>No seu turno, faça 2 ações</h3>
      <ul>
        <li><b>Preparar-se:</b> pegue cartas do mercado que somem até 10.</li>
        <li><b>Comprar:</b> pague com dinheiro para baixar bens (dobro do nível) e capangas (nível). Você pode vender bens para ajudar.</li>
        <li><b>Explorar:</b> troque as 6 cartas do mercado (1 vez por turno).</li>
        <li><b>Investigar:</b> veja em segredo uma carta oculta de um procurado (1 vez por turno).</li>
        <li><b>Caçar:</b> gaste pistas iguais ou acima do nível do procurado e enfrente-o.</li>
      </ul>
      <h3>A caçada</h3>
      <p>Some personagem, bens, capangas e bônus. O procurado soma o próprio nível, os bens e capangas ocultos e seu efeito. Empate é vitória dele.</p>
      <table>
        <thead><tr><th>Procurado</th><th>Nível</th><th>PF</th><th>Ocultas</th></tr></thead>
        <tbody>
          <tr><td>J</td><td>11</td><td>1</td><td>1</td></tr>
          <tr><td>Q</td><td>12</td><td>2</td><td>2</td></tr>
          <tr><td>K</td><td>13</td><td>3</td><td>3</td></tr>
        </tbody>
      </table>
      <p>Cada prêmio também soma o seu PF ao nível do personagem. Quem perde entrega um prêmio ou recomeça com outro personagem, sem mão e sem área de jogo.</p>
      <p><b>Sorte Grande:</b> no fim de cada turno, quem tem menos PF ganha 1 carta.</p>
      <p><b>Limites:</b> 10 cartas na mão e 2 bens. O Cavalo não conta. O Capanga A vale como Pista ou Dinheiro 1.</p>
    </div>
    <button type="button" className="principal" onClick={fechar}>Entendi</button>
  </Janela>
);
