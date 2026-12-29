# Decisões de regra da versão digital

Base: Manual de Regras, versão 1, e cartas impressas do Protótipo Versão 1. Todas as decisões são provisórias e podem ser alteradas.

## Lacunas e ambiguidades do manual

| Situação | Problema no manual | Decisão no MVP |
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

## A resolver antes das próximas etapas

- **Eventos:** os exemplos de Quadra, Flush, Trinca, Dois Pares e Um Par usam J ou Q, que nunca vão para a mão. Também falta dizer se Um Par exige 2 ou 5 cartas.
- **Aberrações:** definir "Desarmado" e "Solitário" no manual. "Em jogo" hoje inclui o mercado e exclui os procurados ativos, o que contradiz O Corvo, O Verme, Necromante e A Sombra do Pântano. Falta também dizer quando O Corvo descarta.
- **Cooperativo:** o Caos soma níveis (11 a 13) e a Pacificação soma PF (1 a 3). Dois ataques somam ao menos 22 de Caos, contra no máximo 18 PF com 7 procurados comuns. Sugestão: contar os dois lados em PF.

## Simulação (300 partidas por linha, só entre bots)

| Jogadores | Rodadas (mediana) | Duelos | Caçadas vencidas |
|---|---|---|---|
| 2 | 15 | 9% | 87% |
| 3 | 11 | 19% | 85% |
| 4 | 9 | 19% | 86% |

Os bots são cautelosos e usam uma única estratégia. Os números servem para achar travamentos e distorções grandes, não para calibrar o equilíbrio fino.
