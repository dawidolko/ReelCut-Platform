/* Line breaking that a typesetter would accept: short words stay with the next one and lines come out even.
   STICKY: One-letter words, and in Polish the common two-letter prepositions, never end a line.
   breakRows: Rows of words, given their widths. The number of rows is the smallest that fits; among those
   breaks the ones with the most even rows win, and a break after a sticky word costs more than an uneven row.
   rows: First how many rows a plain fill needs, then the best way to use that many. */

const STICKY = /^[„"'(]*(?:[aiouwzAIOUWZ]|do|na|od|po|za|we|ze|ku|Do|Na|Od|Po|Za|We|Ze|Ku|The|the|an|An)$/;
export const sticksToNext = (word: string) => STICKY.test(word);

export type Row = { from: number; to: number; width: number };

export function breakRows(words: string[], widths: number[], space: number, limit: number): Row[] {
  const n = words.length;
  if (!n) return [{ from: 0, to: 0, width: 0 }];
  const measure = (from: number, to: number) => widths.slice(from, to).reduce((sum, w) => sum + w, 0) + space * (to - from - 1);
  let rows = 1;
  let line = 0;
  for (const width of widths) {
    if (line && line + space + width > limit) {
      rows += 1;
      line = width;
    } else line += (line ? space : 0) + width;
  }
  const target = Math.min(limit, measure(0, n) / rows);
  const best: { cost: number; from: number }[][] = Array.from({ length: rows + 2 }, () => []);
  best[0][0] = { cost: 0, from: 0 };
  for (let row = 1; row <= rows + 1; row += 1) {
    for (let to = row; to <= n; to += 1) {
      for (let from = to - 1; from >= row - 1; from -= 1) {
        const width = measure(from, to);
        if (width > limit && to - from > 1) break;
        const before = best[row - 1][from];
        if (!before) continue;
        const cost = before.cost + ((width - target) / limit) ** 2 + (to < n && sticksToNext(words[to - 1]) ? 4 : 0) + (row > rows ? 2 : 0);
        if (!best[row][to] || cost < best[row][to].cost) best[row][to] = { cost, from };
      }
    }
  }
  const used = (best[rows + 1][n]?.cost ?? Infinity) < (best[rows][n]?.cost ?? Infinity) ? rows + 1 : rows;
  const out: Row[] = [];
  for (let row = used, to = n; row > 0; row -= 1) {
    const { from } = best[row][to];
    out.unshift({ from, to, width: measure(from, to) });
    to = from;
  }
  return out;
}
