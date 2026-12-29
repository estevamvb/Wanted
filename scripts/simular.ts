import { PERSONAGENS, PROCURADOS } from '../src/game/cartas';
import { jogarPartida } from './partida';

const N = Number(process.argv[2] ?? 200);
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : '-');

// Uso: npm run simular -- <partidas> <jogadores>
for (const n of process.argv[3] ? [Number(process.argv[3])] : [2, 3, 4]) {
  const porPosicao = Array(n).fill(0);
  const turnos: number[] = [];
  let duelos = 0, terminadas = 0, cacadas = 0, vitorias = 0;
  const procurados: Record<string, [number, number]> = {};
  const personagens: Record<string, [number, number]> = {};
  for (let s = 0; s < N; s++) {
    const r = jogarPartida(n, s * 10 + n);
    if (!r.terminou) continue;
    terminadas++;
    turnos.push(r.turnos / n);
    if (r.fim!.duelo) duelos++;
    for (const v of r.fim!.vencedores) porPosicao[r.G.ordem.indexOf(v)] += 1 / r.fim!.vencedores.length;
    for (const [id, j] of Object.entries(r.G.jogadores)) {
      if (!j.personagem) continue;
      const x = (personagens[j.personagem] ??= [0, 0]);
      x[1]++;
      if (r.fim!.vencedores.includes(id)) x[0]++;
    }
    for (const c of r.cacadas) {
      cacadas++;
      const x = (procurados[c.procurado] ??= [0, 0]);
      x[1]++;
      if (c.venceu) { x[0]++; vitorias++; }
    }
  }
  turnos.sort((a, b) => a - b);
  console.log(`\n== ${n} jogadores: ${terminadas}/${N} partidas concluídas`);
  console.log(`Rodadas (mediana / p90): ${turnos[turnos.length >> 1]?.toFixed(1)} / ${turnos[Math.floor(turnos.length * 0.9)]?.toFixed(1)}`);
  console.log(`Vitórias por posição inicial: ${porPosicao.map((v, i) => `${i + 1}º ${pct(v, terminadas)}`).join('  ')}`);
  console.log(`Duelos: ${pct(duelos, terminadas)}  Caçadas vencidas: ${pct(vitorias, cacadas)} (${(cacadas / terminadas).toFixed(1)} por partida)`);
  console.log('Vitória do caçador por procurado:', Object.entries(procurados).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([k, [v, t]]) => `${PROCURADOS[k as keyof typeof PROCURADOS].nome.split(' ')[0]} ${pct(v, t)} (${t})`).join(', '));
  console.log('Vitória por personagem final:', Object.entries(personagens).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).map(([k, [v, t]]) => `${PERSONAGENS[k as keyof typeof PERSONAGENS].nome} ${pct(v, t)} (${t})`).join(', '));
}
