import type { Carta } from './tipos';

/** Força de uma mão de pôquer: categoria (0 = nada, 8 = straight flush) e valores da combinação. */
export type ForcaMao = number[];

export const NOMES_MAO = ['Nenhuma mão', 'Um Par', 'Dois Pares', 'Trinca', 'Straight', 'Flush', 'Full House', 'Quadra', 'Straight Flush'];

export function compararMaos(a: ForcaMao, b: ForcaMao): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

function avaliar(cs: Carta[]): ForcaMao {
  const contagem = new Map<number, number>();
  for (const c of cs) contagem.set(c.nivel, (contagem.get(c.nivel) ?? 0) + 1);
  const grupos = [...contagem].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const niveis = [...contagem.keys()].sort((a, b) => b - a);
  const cinco = cs.length === 5;
  const flush = cinco && cs.every((c) => c.tipo === cs[0].tipo);
  const straight = cinco && niveis.length === 5 && niveis[0] - niveis[4] === 4;
  const [g1, g2] = grupos;
  if (straight && flush) return [8, niveis[0]];
  if (g1?.[1] === 4) return [7, g1[0]];
  if (g1?.[1] === 3 && g2?.[1] === 2) return [6, g1[0], g2[0]];
  if (flush) return [5, ...niveis];
  if (straight) return [4, niveis[0]];
  if (g1?.[1] === 3) return [3, g1[0]];
  if (g1?.[1] === 2 && g2?.[1] === 2) return [2, g1[0], g2[0]];
  if (g1?.[1] === 2) return [1, g1[0]];
  return [0];
}

/** Melhor mão possível. Duas cartas iguais (mesmo naipe e valor) não podem ser usadas juntas. */
export function melhorMao(cartas: Carta[]): ForcaMao {
  const unicas = [...new Map(cartas.map((c) => [`${c.tipo}${c.nivel}`, c])).values()];
  let melhor: ForcaMao = [0];
  const buscar = (inicio: number, atual: Carta[]) => {
    if (atual.length) {
      const f = avaliar(atual);
      if (compararMaos(f, melhor) > 0) melhor = f;
    }
    if (atual.length === 5) return;
    for (let i = inicio; i < unicas.length; i++) buscar(i + 1, [...atual, unicas[i]]);
  };
  buscar(0, []);
  return melhor;
}
