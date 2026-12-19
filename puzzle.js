/* Skulldoku puzzle generator and solver.
 * Classic script: exposes globalThis.SkulldokuPuzzle.
 */
(function (global) {
  'use strict';

  function defaultRng() {
    return Math.random();
  }

  function shuffle(list, rng) {
    rng = rng || defaultRng;
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  // Non-touching permutation of columns: |cols[r] - cols[r-1]| >= 2.
  function randomSolution(n, rng) {
    rng = rng || defaultRng;
    const cols = new Array(n).fill(-1);
    const base = [];
    for (let i = 0; i < n; i++) base.push(i);

    function dfs(r, used) {
      if (r === n) return true;
      const order = shuffle(base, rng);
      for (let k = 0; k < order.length; k++) {
        const c = order[k];
        const bit = 1 << c;
        if (used & bit) continue;
        if (r > 0 && Math.abs(c - cols[r - 1]) < 2) continue;
        cols[r] = c;
        if (dfs(r + 1, used | bit)) return true;
      }
      return false;
    }

    dfs(0, 0);
    return cols;
  }

  const NEIGHBORS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  // Grow n connected regions, one seed per skull cell (r, cols[r]).
  // Region id = row of its seed. Regions are edge-connected only.
  function growRegions(n, cols, rng) {
    rng = rng || defaultRng;
    const region = [];
    for (let r = 0; r < n; r++) {
      const row = new Array(n).fill(-1);
      region.push(row);
    }
    const frontiers = [];
    for (let r = 0; r < n; r++) frontiers.push([]);

    // Regions grow by shared edges only (up, down, left, right).
    // A diagonal-only link does not join two cells.
    function addNeighbors(r, c, reg) {
      const dirs = NEIGHBORS4;
      for (let k = 0; k < dirs.length; k++) {
        const nr = r + dirs[k][0];
        const nc = c + dirs[k][1];
        if (nr >= 0 && nr < n && nc >= 0 && nc < n && region[nr][nc] === -1) {
          frontiers[reg].push([nr, nc]);
        }
      }
    }

    for (let r = 0; r < n; r++) {
      region[r][cols[r]] = r;
      addNeighbors(r, cols[r], r);
    }

    let remaining = n * n - n;
    while (remaining > 0) {
      const active = [];
      for (let r = 0; r < n; r++) {
        if (frontiers[r].length > 0) active.push(r);
      }
      if (active.length === 0) break;
      const reg = active[Math.floor(rng() * active.length)];
      const f = frontiers[reg];
      let cell = null;
      while (f.length > 0) {
        const idx = Math.floor(rng() * f.length);
        const cand = f[idx];
        f[idx] = f[f.length - 1];
        f.pop();
        if (region[cand[0]][cand[1]] === -1) {
          cell = cand;
          break;
        }
      }
      if (!cell) continue;
      region[cell[0]][cell[1]] = reg;
      remaining--;
      addNeighbors(cell[0], cell[1], reg);
    }

    // Safety: assign any cell that somehow stayed empty to a neighbor region.
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (region[r][c] !== -1) continue;
        let found = -1;
        for (let k = 0; k < NEIGHBORS4.length && found === -1; k++) {
          const nr = r + NEIGHBORS4[k][0];
          const nc = c + NEIGHBORS4[k][1];
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && region[nr][nc] !== -1) {
            found = region[nr][nc];
          }
        }
        region[r][c] = found === -1 ? 0 : found;
      }
    }
    return region;
  }

  // Count valid skull placements, capped at limit. Row-by-row DFS with bitmasks.
  function countSolutions(n, region, limit) {
    if (limit === undefined) limit = 2;
    let count = 0;

    function dfs(r, usedCols, usedRegs, prevCol) {
      if (count >= limit) return;
      if (r === n) {
        count++;
        return;
      }
      const row = region[r];
      for (let c = 0; c < n; c++) {
        const cb = 1 << c;
        if (usedCols & cb) continue;
        if (prevCol >= 0 && (c === prevCol + 1 || c === prevCol - 1 || c === prevCol)) continue;
        const rb = 1 << row[c];
        if (usedRegs & rb) continue;
        dfs(r + 1, usedCols | cb, usedRegs | rb, c);
        if (count >= limit) return;
      }
    }

    dfs(0, 0, 0, -1);
    return count;
  }

  // Count valid skull placements with extra fixed cells, capped at limit.
  // fixed[i]: 0 = open, 1 = must be a skull, 2 = must be empty.
  // Uses the same rules as the puzzle: one skull per row, column and region,
  // and no two skulls touch, not even diagonally.
  function countFixed(n, region, fixed, limit) {
    if (limit === undefined) limit = 2;
    const fixedSkull = new Array(n).fill(-1);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (fixed[r * n + c] !== 1) continue;
        if (fixedSkull[r] !== -1 && fixedSkull[r] !== c) return 0;
        fixedSkull[r] = c;
      }
    }
    let count = 0;
    function dfs(row, usedCols, usedRegs, prevCol) {
      if (count >= limit) return;
      if (row === n) {
        count++;
        return;
      }
      const base = row * n;
      const only = fixedSkull[row];
      for (let c = 0; c < n; c++) {
        if (only !== -1 && c !== only) continue;
        if (fixed[base + c] === 2) continue;
        const cb = 1 << c;
        if (usedCols & cb) continue;
        if (prevCol >= 0 && Math.abs(c - prevCol) < 2) continue;
        const rb = 1 << region[row][c];
        if (usedRegs & rb) continue;
        dfs(row + 1, usedCols | cb, usedRegs | rb, c);
        if (count >= limit) return;
      }
    }
    dfs(0, 0, 0, -1);
    return count;
  }

  // Simple chain for a short reason: keep filling cells that must be a skull.
  // Returns the first row, column or region with no cell left for a skull, or null.
  function deadUnit(n, region, fixed) {
    const f = fixed.slice();
    for (let round = 0; round <= n + 1; round++) {
      const skulls = [];
      for (let i = 0; i < n * n; i++) {
        if (f[i] === 1) skulls.push([Math.floor(i / n), i % n]);
      }
      function canHold(r, c) {
        if (f[r * n + c] !== 0) return false;
        const reg = region[r][c];
        for (let k = 0; k < skulls.length; k++) {
          const sr = skulls[k][0];
          const sc = skulls[k][1];
          if (sr === r && sc === c) continue;
          if (sr === r || sc === c) return false;
          if (region[sr][sc] === reg) return false;
          if (Math.abs(sr - r) <= 1 && Math.abs(sc - c) <= 1) return false;
        }
        return true;
      }
      let changed = false;
      const types = ['row', 'col', 'region'];
      for (let t = 0; t < 3; t++) {
        for (let u = 0; u < n; u++) {
          let hasSkull = false;
          const cells = [];
          for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
              const inUnit = types[t] === 'row' ? r === u : types[t] === 'col' ? c === u : region[r][c] === u;
              if (!inUnit) continue;
              if (f[r * n + c] === 1) hasSkull = true;
              cells.push([r, c]);
            }
          }
          if (hasSkull) continue;
          const cands = [];
          for (let k = 0; k < cells.length; k++) {
            if (canHold(cells[k][0], cells[k][1])) cands.push(cells[k]);
          }
          if (cands.length === 0) return { type: types[t], idx: u };
          if (cands.length === 1) {
            f[cands[0][0] * n + cands[0][1]] = 1;
            skulls.push([cands[0][0], cands[0][1]]);
            changed = true;
          }
        }
      }
      if (!changed) return null;
    }
    return null;
  }

  // Find the best explain hint for the visible board.
  // marks[i]: 0 = empty, 1 = tombstone (no skull), 2 = skull, 3 = wrong skull guess.
  // Every hint is checked against the true solution, so a hint can never be wrong.
  // Returns { kind: 'must' | 'cannot', cell, reason, ref?, unit?, witness? } or null.
  function findHint(n, region, solution, marks, rng) {
    rng = rng || defaultRng;
    function pick(list) {
      return list[Math.floor(rng() * list.length)];
    }
    function isSol(i) {
      return solution[Math.floor(i / n)] === i % n;
    }

    // Facts for the search: placed skulls are true; the player's no-skull
    // marks are used when they do not clash with the real solution.
    let base = new Array(n * n).fill(0);
    for (let i = 0; i < n * n; i++) {
      if (marks[i] === 2) base[i] = 1;
      else if (marks[i] === 1 || marks[i] === 3) base[i] = 2;
    }
    if (countFixed(n, region, base, 1) === 0) {
      base = new Array(n * n).fill(0);
      for (let i = 0; i < n * n; i++) {
        if (marks[i] === 2) base[i] = 1;
        else if ((marks[i] === 1 || marks[i] === 3) && !isSol(i)) base[i] = 2;
      }
    }

    const placed = [];
    for (let i = 0; i < n * n; i++) if (marks[i] === 2) placed.push(i);

    function blockedBySkull(r, c) {
      const reg = region[r][c];
      for (let k = 0; k < placed.length; k++) {
        const sr = Math.floor(placed[k] / n);
        const sc = placed[k] % n;
        if (sr === r && sc === c) continue;
        if (sr === r) return { why: 'row', ref: placed[k] };
        if (sc === c) return { why: 'col', ref: placed[k] };
        if (region[sr][sc] === reg) return { why: 'region', ref: placed[k] };
        if (Math.abs(sr - r) <= 1 && Math.abs(sc - c) <= 1) return { why: 'touch', ref: placed[k] };
      }
      return null;
    }

    // 1. A tombstone on the real skull cell. Tell the player before anything else.
    const wrongStones = [];
    for (let i = 0; i < n * n; i++) if (marks[i] === 1 && isSol(i)) wrongStones.push(i);
    if (wrongStones.length) {
      const wi = pick(wrongStones);
      const wf = base.slice();
      wf[wi] = 2;
      let witness = null;
      if (countFixed(n, region, wf, 1) === 0) witness = deadUnit(n, region, wf);
      return { kind: 'must', cell: wi, reason: 'wrongmark', witness: witness };
    }

    // 2. Forced placement: a row, column or color with no skull and one cell left.
    const units = [];
    for (let u = 0; u < n; u++) units.push({ type: 'row', idx: u });
    for (let u = 0; u < n; u++) units.push({ type: 'col', idx: u });
    for (let u = 0; u < n; u++) units.push({ type: 'region', idx: u });
    const forced = [];
    for (let q = 0; q < units.length; q++) {
      const unit = units[q];
      let hasSkull = false;
      const legal = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const inUnit = unit.type === 'row' ? r === unit.idx : unit.type === 'col' ? c === unit.idx : region[r][c] === unit.idx;
          if (!inUnit) continue;
          const i = r * n + c;
          if (marks[i] === 2) {
            hasSkull = true;
            continue;
          }
          if (marks[i] !== 0) continue;
          if (!blockedBySkull(r, c)) legal.push(i);
        }
      }
      if (hasSkull) continue;
      if (legal.length === 1 && isSol(legal[0])) {
        forced.push({ kind: 'must', cell: legal[0], reason: 'unit', unit: { type: unit.type, idx: unit.idx } });
      }
    }
    if (forced.length) return pick(forced);

    // 3. Blocked by a placed skull: row, column, color, or touching (even diagonally).
    const blocked = [];
    for (let i = 0; i < n * n; i++) {
      if (marks[i] !== 0 || isSol(i)) continue;
      const hit = blockedBySkull(Math.floor(i / n), i % n);
      if (hit) blocked.push({ kind: 'cannot', cell: i, reason: hit.why, ref: hit.ref });
    }
    if (blocked.length) return pick(blocked);

    // 4. Last resort: test "skull" and "no skull" for each open cell.
    const mustCands = [];
    const cannotCands = [];
    for (let i = 0; i < n * n; i++) {
      if (marks[i] !== 0) continue;
      if (isSol(i)) {
        const nf = base.slice();
        nf[i] = 2;
        if (countFixed(n, region, nf, 1) === 0) mustCands.push(i);
      } else {
        const sf = base.slice();
        sf[i] = 1;
        if (countFixed(n, region, sf, 1) === 0) cannotCands.push(i);
      }
    }
    const withWhy = [];
    const tryMust = shuffle(mustCands, rng).slice(0, 4);
    for (let k = 0; k < tryMust.length; k++) {
      const nf = base.slice();
      nf[tryMust[k]] = 2;
      const w = deadUnit(n, region, nf);
      if (w) withWhy.push({ kind: 'must', cell: tryMust[k], reason: 'search', witness: w });
    }
    const tryCannot = shuffle(cannotCands, rng).slice(0, 4);
    for (let k = 0; k < tryCannot.length; k++) {
      const sf = base.slice();
      sf[tryCannot[k]] = 1;
      const w = deadUnit(n, region, sf);
      if (w) withWhy.push({ kind: 'cannot', cell: tryCannot[k], reason: 'search', witness: w });
    }
    if (withWhy.length) return pick(withWhy);
    if (mustCands.length) return { kind: 'must', cell: pick(mustCands), reason: 'search', witness: null };
    if (cannotCands.length) return { kind: 'cannot', cell: pick(cannotCands), reason: 'search', witness: null };
    return null;
  }

  function regionConnected(n, region, reg, skipR, skipC) {
    let startR = -1;
    let startC = -1;
    let total = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (region[r][c] !== reg) continue;
        if (r === skipR && c === skipC) continue;
        total++;
        if (startR === -1) {
          startR = r;
          startC = c;
        }
      }
    }
    if (total === 0) return false;
    const seen = new Uint8Array(n * n);
    const stack = [[startR, startC]];
    seen[startR * n + startC] = 1;
    let count = 0;
    while (stack.length > 0) {
      const cur = stack.pop();
      count++;
      const r = cur[0];
      const c = cur[1];
      for (let k = 0; k < NEIGHBORS4.length; k++) {
        const nr = r + NEIGHBORS4[k][0];
        const nc = c + NEIGHBORS4[k][1];
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        if (region[nr][nc] !== reg) continue;
        if (nr === skipR && nc === skipC) continue;
        const idx = nr * n + nc;
        if (seen[idx]) continue;
        seen[idx] = 1;
        stack.push([nr, nc]);
      }
    }
    return count === total;
  }

  // Hill-climb by moving boundary cells between regions to reduce the
  // solution count to 1. Seed cells (r, cols[r]) never move.
  function refineRegions(n, region, cols, rng) {
    rng = rng || defaultRng;
    const countLimit = 32;
    const budget = n >= 8 ? 2500 : 1200;
    const attempts = n >= 8 ? 24 : 12;
    const minRegionSize = n >= 7 ? 2 : 1;
    const maxRegionSize = Math.ceil(n * n * 0.42);

    const isSeed = new Uint8Array(n * n);
    for (let r = 0; r < n; r++) isSeed[r * n + cols[r]] = 1;

    const original = region.map(function (row) { return row.slice(); });
    const current = original.map(function (row) { return row.slice(); });
    let currentCount = countSolutions(n, current, countLimit);
    let bestCount = currentCount;
    let bestRegion = current.map(function (row) { return row.slice(); });
    if (bestCount <= 1) return { region: bestRegion, count: bestCount };

    function sizesOf(reg) {
      const sizes = new Array(n).fill(0);
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) sizes[reg[r][c]]++;
      }
      return sizes;
    }

    let sizes = sizesOf(current);

    for (let attempt = 0; attempt < attempts && bestCount > 1; attempt++) {
      for (let step = 0; step < budget && bestCount > 1; step++) {
        const r = Math.floor(rng() * n);
        const c = Math.floor(rng() * n);
        const idx = r * n + c;
        if (isSeed[idx]) continue;
        const from = current[r][c];
        if (sizes[from] <= minRegionSize) continue;

        // Collect distinct edge-neighbor regions. A cell may only move to a
        // region that shares an edge with it, so the move keeps it connected.
        const dests = [];
        for (let k = 0; k < NEIGHBORS4.length; k++) {
          const nr = r + NEIGHBORS4[k][0];
          const nc = c + NEIGHBORS4[k][1];
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const t = current[nr][nc];
          if (t !== from && dests.indexOf(t) === -1) dests.push(t);
        }
        if (dests.length === 0) continue;
        const to = dests[Math.floor(rng() * dests.length)];
        if (sizes[to] >= maxRegionSize) continue;
        if (!regionConnected(n, current, from, r, c)) continue;

        current[r][c] = to;
        const cnt = countSolutions(n, current, countLimit);
        const improve = cnt < currentCount;
        const sideways = cnt === currentCount && rng() < 0.35;
        if (improve || sideways) {
          currentCount = cnt;
          sizes[from]--;
          sizes[to]++;
          if (cnt < bestCount) {
            bestCount = cnt;
            bestRegion = current.map(function (row) { return row.slice(); });
          }
        } else {
          current[r][c] = from;
        }
      }
      // Random restart from the best layout found so far.
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) current[r][c] = bestRegion[r][c];
      }
      currentCount = bestCount;
      sizes = sizesOf(current);
    }

    return { region: bestRegion, count: bestCount };
  }

  function generatePuzzle(n, rng) {
    rng = rng || defaultRng;
    let best = null;
    for (let tries = 0; tries < 60; tries++) {
      const solution = randomSolution(n, rng);
      const seedRegion = growRegions(n, solution, rng);
      const res = refineRegions(n, seedRegion, solution, rng);
      if (res.count === 1) {
        return { n: n, region: res.region, solution: solution };
      }
      if (!best || res.count < best.count) {
        best = { count: res.count, region: res.region, solution: solution };
      }
    }
    return { n: n, region: best.region, solution: best.solution };
  }

  global.SkulldokuPuzzle = {
    countSolutions: countSolutions,
    countFixed: countFixed,
    findHint: findHint,
    generatePuzzle: generatePuzzle
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
