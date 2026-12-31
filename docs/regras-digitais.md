# Decisões de regra da versão digital

Base: Manual de Regras 2.0 e cartas impressas do Protótipo Versão 1. As definições do autor estão indicadas; as demais decisões são provisórias e podem ser alteradas.

## Lacunas e ambiguidades do manual

| Situação | Problema no manual | Decisão na versão digital |
|---|---|---|
| Procurado vencido | Não diz quando entra o próximo | Entra imediatamente, com novas cartas ocultas |
| Deck de jogo vazio | Sem regra | O descarte é embaralhado e vira o novo deck |
| Caçada e turno | O passo 10 passa a vez; o 9A diz que o turno continua | A caçada gasta 1 ação e o turno continua |
| Cartas ocultas após derrota | Sem regra | São descartadas e trocadas por novas ocultas |
| Derrota, opção A | "A área de jogo é mantida", mas o passo 10 descarta capangas | Bens ficam; capangas seguem o passo 10 |
| Prêmio entregue na derrota | Não diz para onde vai | Sai da partida e continua contando como caçado |
| Derrota, opção B | "O turno termina imediatamente" | Não há Sorte Grande nesse turno |
| Sorte Grande empatada | Sem desempate | Jogador da vez, se empatado; senão, o próximo em sentido horário |
| Dinheiro de recompensa | Não diz para onde vai | Vai para a mão |
| Ordem após a vitória | Não definida | Limite de bens, limite de mão e, por fim, manter capangas |
| Realizar 2 ações | Não diz se é possível fazer menos | O jogador pode passar |
| Jogador inicial | "O mais novo" | Sorteado |

### Por que trocar as cartas ocultas após uma derrota
Na primeira simulação, as cartas ficavam reveladas com o procurado. Em 10 de 450 partidas o jogo não terminou. Nas três que examinei, uma por número de jogadores, Mabel era a última procurada: ela zera os capangas, o caçador tem no máximo 2 bens (além do Cavalo) e ninguém mais arriscava. Com a troca, 900 de 900 partidas terminaram.

## Interpretação das cartas

- **Arma:** Arco, Faca, Machado, Pistola superior, Escopeta, Rifle e Metralhadora. Cavalo, Placa de peito e Dinamite não são armas. A carta impressa não informa isso; a planilha, sim.
- **Dobrar o nível (Clint e Boone):** dobra só o nível do procurado, não as cartas anexadas.
- **Royce:** olha para armas e capangas. Em empate, o capanga é descartado.
- **Mabel:** também anula o bônus de Angela.
- **Angela:** o bônus vale na caçada e não encarece a manutenção do capanga.
- **Sullivan:** desconto de 1 em cada carta comprada, como na planilha. A carta diz "em todas as compras".
- **Rachel:** o +2 também vale para o Capanga A usado como pista.
- **Eli:** "Revolver superior" é a carta "Pistola superior".
- **Venda de bens:** vale o nível do bem, não o custo pago.
- **Dinamite:** é descartada depois de qualquer caçada em que esteja em jogo.
- **Ás:** vale 1, inclusive nas sequências do duelo.
- **Duelo:** compara a categoria da mão e depois os valores da combinação; cartas soltas não contam. São aceitas mãos com menos de 5 cartas.

## Carta impressa x planilha

| Carta | Impressa (usada) | Planilha |
|---|---|---|
| Tobias | +2 com arma | +3 com arma |
| Jeremiah | +3 por capanga anexado | +5 se tiver capanga |
| Ezekiel | +5 por carta de espadas | +3 por carta de espadas |
| Boone | Dobra sem arma ativada | Nível 20 fixo |
| O Corvo | Descarta o bem de menor valor | Descarta o bem de melhor valor |

## Eventos de pôquer

| Ponto | Decisão |
|---|---|
| Cartas gastas | Só as que formam a mão: Um Par gasta 2, Trinca 3, Dois Pares e Quadra 4, as demais 5 |
| Cartas idênticas | Não formam mão entre si |
| Nível do evento | Usa o valor das cartas; o Ás vale 1 |
| Custo | Nenhuma ação. Os eventos do próprio turno exigem que ainda reste ação |
| Um Par | O caçador pode jogar vários na mesma caçada, depois de ver as cartas ocultas |
| Trinca no competitivo | O adversário decide antes de as cartas ocultas serem reveladas |
| Full House no competitivo | É jogado no início do turno do adversário, que também perde a Sorte Grande |
| Straight | Paga compras, mas não a manutenção de capangas |

O jogo só abre a pergunta de reação para quem tem a mão pronta. Num mesmo aparelho, isso revela aos outros que a mão existe. A opção Zero Poker desliga todos os eventos.

## Cooperativo

| Ponto | Decisão |
|---|---|
| Placar | Pacificação e Caos são contados em PF. O grupo vence se tiver mais Pacificação do que Caos; empate é derrota |
| Ritmo dos ataques | Avanço a cada 3 turnos no fácil, a cada 2 no normal e em todos os turnos no difícil, como no manual |
| Caçada perdida | Revela todas as cartas do procurado, que ataca e vai para a Pilha de Caos |
| Informação | As mãos são abertas para o grupo e as cartas investigadas são compartilhadas |
| Troca de caçador após derrota | O turno termina sem Sorte Grande, mas o avanço dos procurados acontece |
| Reunião de emergência | Cartas da mão vão para a mão e cartas em jogo continuam em jogo. Os limites são conferidos no fim |

### Por que contar o Caos em PF
O manual soma níveis no Caos (11 a 13) e PF na Pacificação (1 a 3). Com essa conta, no ritmo do manual, o grupo de bots venceu 2% das partidas solo e nenhuma com 2 a 4 jogadores.

## Aberrações (modo Weird West)

### Definições do autor (versão 2.0)

- **Desarmado:** bens anexados não somam no seu nível.
- **Solitário:** capangas anexados não somam no seu nível.
- **Em jogo:** qualquer carta no Mercado, na área de jogo do jogador ou dentre os procurados revelados. Cartas no descarte, na pilha de personagens ou na área de prêmios não estão em jogo.

### Decisões provisórias

| Carta | Ponto em aberto | Decisão |
|---|---|---|
| O Corvo | A carta não diz quando descarta | A cada início de turno, como O Verme |
| O Corvo e O Verme | "Menor valor em jogo" inclui o Mercado | Sim. No empate, sai a carta do Mercado; depois, a do jogador da vez |
| O Corvo e O Verme | Cartas anexadas a procurados | Não contam: só o procurado revelado está em jogo |
| Necromante | De onde vêm os capangas | De qualquer descarte, inclusive Explorar e pagamentos. Ficam revelados e somam ao nível dele |
| Necromante | Quando ele vence no competitivo | Perde o que acumulou e recebe novas cartas ocultas, como os outros procurados |
| Coveiro | "No início de cada caçada" | Só nas caçadas contra ele, depois de pagas as pistas |
| Noturna | Destino da carta revelada | Vai para o descarte. Se for Pista, nenhum evento muda o resultado |
| O Carniçal | Quando descartar as 2 pistas | Depois de ver as cartas reveladas, além das pistas pagas para caçar. O Capanga A serve |
| Espectral | Ordem dos efeitos | Primeiro o jogador perde um prêmio à escolha; depois resolve a derrota normal |
| A Sombra do Pântano | Alcance | Bloqueia todos os eventos, inclusive na caçada contra ela |
| Homem Fera | Bônus de personagem por arma | Continuam valendo; só o valor da arma é zerado |
| Chama da Morte | Pistas necessárias | 13. O nível 30 vale só na caçada |

O elenco pode ser só de comuns, só de Aberrações ou misto (sorteado entre os 24).

### Ponto de atenção: Necromante
Como o Mercado está em jogo e todo capanga descartado vai para ele, o Necromante chegou a reunir os 20 capangas (110 níveis). Nos testes, as partidas longas acabavam com todos esperando por ele, até alguém perder de propósito para limpá-lo. Os bots hoje aceitam esse sacrifício mais cedo. Um limite de capangas ou a ideia anotada pelo autor (um capanga por rodada) resolveria isso na regra.

## Simulação (300 partidas por caso, só entre bots)

### Competitivo com eventos

| Jogadores | Rodadas (mediana) | Duelos | Caçadas vencidas | Furtos noturnos por partida |
|---|---|---|---|---|
| 2 | 14,5 | 16% | 86% | 3,4 |
| 3 | 11,7 | 18% | 82% | 5,4 |
| 4 | 11 | 17% | 81% | 7,6 |

O Furto noturno (Dois Pares) é de longe o evento mais usado e merece atenção no equilíbrio.

### Cooperativo: vitórias do grupo

| Jogadores | Fácil | Normal | Difícil |
|---|---|---|---|
| 1 | 85% | 78% | 42% |
| 2 | 87% | 70% | 27% |
| 3 | 79% | 58% | 11% |
| 4 | 72% | 56% | 2% |

### Só com Aberrações (100 a 150 partidas por caso)

| Jogadores | Rodadas no competitivo (mediana) | Caçadas vencidas | Vitórias do grupo no cooperativo normal |
|---|---|---|---|
| 1 | - | - | 55% |
| 2 | 15 | 76% | 50% |
| 3 | 13,3 | 79% | 43% |
| 4 | 13,3 | 76% | 39% |

Todas as partidas terminaram. Os bots usam uma única estratégia e não jogam a Reunião de emergência. Os números servem para achar travamentos e distorções grandes, não para calibrar o equilíbrio fino.
