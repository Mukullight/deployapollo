/** Line numbers (from 1) only in the old text, and only in the new one: a longest-common-subsequence line diff. */
export interface LineDiff { removed: Set<number>; added: Set<number>; same: number }

export function diffLines(before: string, after: string): LineDiff {
  const a = before.split("\n");
  const b = after.split("\n");
  // Lines shared at the start and end need no table, which keeps typical edits cheap
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const midA = a.slice(start, endA), midB = b.slice(start, endB);
  const removed = new Set<number>(), added = new Set<number>();
  if (midA.length * midB.length > 4_000_000) {
    // Too large to align exactly: count every changed line as removed and added
    midA.forEach((_, i) => removed.add(start + i + 1));
    midB.forEach((_, j) => added.add(start + j + 1));
    return { removed, added, same: a.length - midA.length };
  }
  const n = midA.length, m = midB.length;
  const table = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      table[i][j] = midA[i] === midB[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (midA[i] === midB[j]) { i++; j++; }
    else if (table[i + 1][j] >= table[i][j + 1]) removed.add(start + ++i);
    else added.add(start + ++j);
  }
  while (i < n) removed.add(start + ++i);
  while (j < m) added.add(start + ++j);
  return { removed, added, same: a.length - removed.size };
}
