import { PROCURADOS } from '../src/game/cartas';
import type { Dificuldade, Elenco, OpcoesJogo } from '../src/game/tipos';
import { jogarPartida } from './partida';

// Uso: npm run simular -- <partidas> <jogadores> [competitivo | zero | facil | normal | dificil] [comuns | aberracoes | misto]
const partidas = Number(process.argv[2] ?? 200);
const jogadores = process.argv[3] ? [Number(process.argv[3])] : [2, 3, 4];
const modo = process.argv[4] ?? 'competitivo';
const elenco = (process.argv[5] ?? 'comuns') as Elenco;
const opcoes: OpcoesJogo = { elenco, ...(modo === 'competitivo' ? {} : modo === 'zero' ? { eventos: false } : { cooperativo: true, dificuldade: modo as Dificuldade }) };
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : '-');

for (const n of jogadores) {
  const porPosicao = Array(n).fill(0);
  const rodadas: number[] = [];
  const usos: Record<string, number> = {};
  const procurados: Record<string, [number, number]> = {};
  let duelos = 0, terminadas = 0, cacadas = 0, vencidas = 0, grupo = 0, pacificacao = 0, caos = 0, literal = 0;
  for (let s = 0; s < partidas; s++) {
    const r = jogarPartida(n, s * 10 + n, opcoes);
    if (!r.terminou) continue;
    terminadas++;
    rodadas.push(r.turnos / n);
    if (r.fim!.duelo) duelos++;
    if (r.fim!.grupo?.venceu) grupo++;
    pacificacao += r.fim!.grupo?.pacificacao ?? 0;
    caos += r.fim!.grupo?.caos ?? 0;
    // Contagem literal do manual: PF contra a soma dos níveis dos procurados que atacaram.
    if (r.fim!.grupo && r.fim!.grupo.pacificacao > r.G.caos.reduce((t, p) => t + PROCURADOS[p].nivel, 0)) literal++;
    for (const v of r.fim!.vencedores) porPosicao[r.G.ordem.indexOf(v)] += 1 / r.fim!.vencedores.length;
    for (const [k, v] of Object.entries(r.usos)) usos[k] = (usos[k] ?? 0) + v;
    for (const c of r.cacadas) {
      cacadas++;
      const x = (procurados[c.procurado] ??= [0, 0]);
      x[1]++;
      if (c.venceu) { x[0]++; vencidas++; }
    }
  }
  rodadas.sort((a, b) => a - b);
  console.log(`\n== ${modo}, ${elenco}, ${n} jogador(es): ${terminadas}/${partidas} partidas concluídas`);
  console.log(`Rodadas (mediana / p90): ${rodadas[rodadas.length >> 1]?.toFixed(1)} / ${rodadas[Math.floor(rodadas.length * 0.9)]?.toFixed(1)}`);
  if (opcoes.cooperativo) {
    console.log(`Vitórias do grupo: ${pct(grupo, terminadas)} (contagem literal do manual: ${pct(literal, terminadas)})  Médias: pacificação ${(pacificacao / terminadas).toFixed(1)}, caos ${(caos / terminadas).toFixed(1)}`);
  } else {
    console.log(`Vitórias por posição inicial: ${porPosicao.map((v, i) => `${i + 1}º ${pct(v, terminadas)}`).join('  ')}  Duelos: ${pct(duelos, terminadas)}`);
  }
  console.log(`Caçadas vencidas: ${pct(vencidas, cacadas)} (${(cacadas / terminadas).toFixed(1)} por partida)`);
  console.log('Eventos por partida:', Object.entries(usos).filter(([k]) => /evento|:/.test(k)).map(([k, v]) => `${k} ${(v / terminadas).toFixed(2)}`).join(', ') || 'nenhum');
}
