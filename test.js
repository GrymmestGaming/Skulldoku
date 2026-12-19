// Run with: bun test.js  (or: node test.js)
import './puzzle.js';

const { generatePuzzle, countSolutions } = globalThis.SkulldokuPuzzle;

function check(n, p, index) {
  const errors = [];
  const { region, solution } = p;
  if (!region || region.length !== n) errors.push('bad region size');
  if (!solution || solution.length !== n) errors.push('bad solution size');

  const size = new Array(n).fill(0);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const id = region[r][c];
      if (!Number.isInteger(id) || id < 0 || id >= n) errors.push(`bad region id at ${r},${c}`);
      else size[id]++;
    }
  }
  for (let id = 0; id < n; id++) {
    if (size[id] < 1) errors.push(`empty region ${id}`);
  }

  // Connectivity per region, by shared edges only (no diagonal joins).
  for (let id = 0; id < n; id++) {
    let sr = -1, sc = -1;
    for (let r = 0; r < n && sr === -1; r++) {
      for (let c = 0; c < n; c++) {
        if (region[r][c] === id) { sr = r; sc = c; break; }
      }
    }
    if (sr === -1) continue;
    const seen = new Set([sr * n + sc]);
    const stack = [[sr, sc]];
    while (stack.length) {
      const [r, c] = stack.pop();
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        if (region[nr][nc] !== id) continue;
        const k = nr * n + nc;
        if (!seen.has(k)) { seen.add(k); stack.push([nr, nc]); }
      }
    }
    if (seen.size !== size[id]) errors.push(`region ${id} not edge-connected`);
  }

  // Solution validity.
  const cols = new Set(), regs = new Set();
  for (let r = 0; r < n; r++) {
    const c = solution[r];
    cols.add(c);
    regs.add(region[r][c]);
    if (r > 0 && Math.abs(c - solution[r - 1]) < 2) errors.push(`solution touches at row ${r}`);
  }
  if (cols.size !== n) errors.push('solution repeats a column');
  if (regs.size !== n) errors.push('solution repeats a region');

  // Unique solution.
  const count = countSolutions(n, region, 3);
  if (count !== 1) errors.push(`solution count is ${count}`);

  if (errors.length) {
    console.error(`FAIL n=${n} #${index}: ${errors.join('; ')}`);
    return false;
  }
  return true;
}

let failed = 0;
for (let n = 5; n <= 9; n++) {
  const times = [];
  const rounds = 8;
  for (let i = 0; i < rounds; i++) {
    const t0 = performance.now();
    const p = generatePuzzle(n);
    const t1 = performance.now();
    times.push(t1 - t0);
    if (!check(n, p, i)) failed++;
  }
  times.sort((a, b) => a - b);
  const med = times[Math.floor(times.length / 2)].toFixed(1);
  const max = times[times.length - 1].toFixed(1);
  console.log(`n=${n}: ${rounds} puzzles ok, median ${med} ms, max ${max} ms`);
}
// ---------- Hint engine checks ----------
const { countFixed, findHint } = globalThis.SkulldokuPuzzle;

function verifyHint(n, p, marks, h, where) {
  if (!h) return `${where}: no hint returned`;
  const r = Math.floor(h.cell / n);
  const c = h.cell % n;
  if (h.reason !== 'wrongmark' && marks[h.cell] !== 0) return `${where}: hint target not empty (mark ${marks[h.cell]})`;
  if (h.kind === 'must' && p.solution[r] !== c) return `${where}: bad must at ${h.cell}`;
  if (h.kind === 'cannot' && p.solution[r] === c) return `${where}: bad cannot at ${h.cell}`;
  const reasons = ['wrongmark', 'unit', 'row', 'col', 'region', 'touch', 'search'];
  if (!reasons.includes(h.reason)) return `${where}: bad reason ${h.reason}`;
  if (h.reason === 'wrongmark' && marks[h.cell] !== 1) return `${where}: wrongmark target is not a tombstone`;
  if ((h.reason === 'row' || h.reason === 'col' || h.reason === 'region' || h.reason === 'touch') && marks[h.ref] !== 2) return `${where}: ref is not a placed skull`;
  return '';
}

let hintFailed = 0;
for (let n = 5; n <= 7; n++) {
  for (let t = 0; t < 4; t++) {
    const p = generatePuzzle(n);
    const empty = new Array(n * n).fill(0);
    const eh = findHint(n, p.region, p.solution, empty);
    const e = verifyHint(n, p, empty, eh, `n=${n} empty`);
    if (e) { console.error('FAIL', e); hintFailed++; }

    for (let s = 0; s < 3; s++) {
      const marks = new Array(n * n).fill(0);
      const rows = Math.floor(Math.random() * n);
      for (let r = 0; r < rows; r++) marks[r * n + p.solution[r]] = 2;
      for (let k = 0; k < n; k++) {
        const r = Math.floor(Math.random() * n);
        const c = Math.floor(Math.random() * n);
        if (marks[r * n + c] === 0 && p.solution[r] !== c) marks[r * n + c] = 1;
      }
      const h = findHint(n, p.region, p.solution, marks);
      const err = verifyHint(n, p, marks, h, `n=${n} s=${s}`);
      if (err) { console.error('FAIL', err); hintFailed++; }
    }

    const wm = new Array(n * n).fill(0);
    const wr = Math.floor(Math.random() * n);
    wm[wr * n + p.solution[wr]] = 1;
    const wh = findHint(n, p.region, p.solution, wm);
    if (!wh || wh.reason !== 'wrongmark' || wh.cell !== wr * n + p.solution[wr]) {
      console.error(`FAIL n=${n}: wrong tombstone not reported first`);
      hintFailed++;
    }
  }
}

for (let t = 0; t < 6; t++) {
  const n = 5 + (t % 3);
  const p = generatePuzzle(n);
  if (countFixed(n, p.region, new Array(n * n).fill(0), 3) !== countSolutions(n, p.region, 3)) {
    console.error('FAIL countFixed empty differs from countSolutions');
    hintFailed++;
  }
  const full = new Array(n * n).fill(0);
  for (let r = 0; r < n; r++) full[r * n + p.solution[r]] = 1;
  if (countFixed(n, p.region, full, 2) !== 1) { console.error('FAIL countFixed full solution'); hintFailed++; }
  const blocked = full.slice();
  const r0 = t % n;
  blocked[r0 * n + p.solution[r0]] = 2;
  if (countFixed(n, p.region, blocked, 2) !== 0) { console.error('FAIL countFixed blocked solution cell'); hintFailed++; }
}

{
  const n = 9;
  const p = generatePuzzle(n);
  const marks = new Array(n * n).fill(0);
  const t0 = performance.now();
  const h1 = findHint(n, p.region, p.solution, marks);
  const e1 = verifyHint(n, p, marks, h1, 'n=9 empty');
  for (let r = 0; r < 4; r++) marks[r * n + p.solution[r]] = 2;
  const h2 = findHint(n, p.region, p.solution, marks);
  const e2 = verifyHint(n, p, marks, h2, 'n=9 mid');
  const ms = performance.now() - t0;
  if (e1 || e2) { console.error('FAIL', e1 || e2); hintFailed++; }
  console.log(`hint engine n=9: 2 hints in ${ms.toFixed(1)} ms`);
}
failed += hintFailed;

if (failed) {
  console.error(`${failed} puzzle(s) failed`);
  process.exit(1);
}
console.log('All puzzle checks passed.');
