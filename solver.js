// Sudoku generation, solving, and difficulty-rating utilities.
// This module has no DOM dependencies and can run in a Web Worker.

const DIFFICULTY_RATING = {
  trivial: 0,
  nakedSingle: 1,
  hiddenSingle: 2,
  nakedPair: 3,
  pointingPair: 3,
  hiddenPair: 4,
  nakedTriple: 5,
  pointingTriple: 5,
  hiddenTriple: 6,
  nakedQuad: 7,
  hiddenQuad: 8,
  xWing: 9,
  swordfish: 10,
  jellyfish: 11,
  xyWing: 12,
  xyzWing: 13,
  bruteForce: 99,
};

const TECHNIQUE_NAMES = Object.keys(DIFFICULTY_RATING);

function deepCopyBoard(src) {
  return src.map((row) => [...row]);
}

function isValidPlacement(grid, r, c, n) {
  for (let i = 0; i < 9; i++) {
    if (grid[r][i] === n) return false;
    if (grid[i][c] === n) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (grid[br + i][bc + j] === n) return false;
    }
  }
  return true;
}

function getCandidates(grid, r, c) {
  const used = new Set();
  for (let i = 0; i < 9; i++) {
    used.add(grid[r][i]);
    used.add(grid[i][c]);
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      used.add(grid[br + i][bc + j]);
    }
  }
  used.delete(0);
  const candidates = [];
  for (let n = 1; n <= 9; n++) {
    if (!used.has(n)) candidates.push(n);
  }
  return candidates;
}

function computeAllCandidates(grid) {
  return Array.from({ length: 9 }, (_, r) =>
    Array.from({ length: 9 }, (_, c) =>
      grid[r][c] === 0 ? new Set(getCandidates(grid, r, c)) : new Set()
    )
  );
}

function updateCandidates(grid, candidates, r, c, n) {
  for (let i = 0; i < 9; i++) {
    candidates[r][i].delete(n);
    candidates[i][c].delete(n);
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      candidates[br + i][bc + j].delete(n);
    }
  }
  candidates[r][c].clear();
}

function isSolved(grid) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) return false;
    }
  }
  return true;
}

function getHouseCells(r, c) {
  const cells = [];
  for (let i = 0; i < 9; i++) {
    cells.push([r, i]);
    cells.push([i, c]);
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      cells.push([br + i, bc + j]);
    }
  }
  return cells;
}

function applyNakedSingles(grid, candidates) {
  let progress = false;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0 && candidates[r][c].size === 1) {
        const n = Array.from(candidates[r][c])[0];
        grid[r][c] = n;
        updateCandidates(grid, candidates, r, c, n);
        progress = true;
      }
    }
  }
  return progress;
}

function applyHiddenSingles(grid, candidates) {
  let progress = false;
  const units = [
    ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => [r, c])),
    ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => [r, c])),
    ...Array.from({ length: 9 }, (_, b) => {
      const br = Math.floor(b / 3) * 3;
      const bc = (b % 3) * 3;
      return Array.from({ length: 9 }, (_, i) => [br + Math.floor(i / 3), bc + (i % 3)]);
    }),
  ];

  for (const unit of units) {
    for (let n = 1; n <= 9; n++) {
      const cells = unit.filter(([r, c]) => grid[r][c] === 0 && candidates[r][c].has(n));
      if (cells.length === 1) {
        const [r, c] = cells[0];
        grid[r][c] = n;
        updateCandidates(grid, candidates, r, c, n);
        progress = true;
      }
    }
  }
  return progress;
}

function findNakedSubset(candidates, cells, size) {
  const empty = cells.filter(([r, c]) => candidates[r][c].size > 0);
  const result = [];
  function combinations(start, combo) {
    if (combo.length === size) {
      const union = new Set();
      for (const [r, c] of combo) {
        for (const n of candidates[r][c]) union.add(n);
      }
      if (union.size === size) {
        result.push({ combo, values: Array.from(union) });
      }
      return;
    }
    for (let i = start; i < empty.length; i++) {
      if (candidates[empty[i][0]][empty[i][1]].size > size) continue;
      combo.push(empty[i]);
      combinations(i + 1, combo);
      combo.pop();
    }
  }
  combinations(0, []);
  return result;
}

function applyNakedSubsets(grid, candidates, size) {
  let progress = false;
  const units = [
    ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => [r, c])),
    ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => [r, c])),
    ...Array.from({ length: 9 }, (_, b) => {
      const br = Math.floor(b / 3) * 3;
      const bc = (b % 3) * 3;
      return Array.from({ length: 9 }, (_, i) => [br + Math.floor(i / 3), bc + (i % 3)]);
    }),
  ];

  for (const unit of units) {
    const subsets = findNakedSubset(candidates, unit, size);
    for (const { combo, values } of subsets) {
      for (const [r, c] of unit) {
        if (!combo.some(([cr, cc]) => cr === r && cc === c) && grid[r][c] === 0) {
          for (const n of values) {
            if (candidates[r][c].has(n)) {
              candidates[r][c].delete(n);
              progress = true;
            }
          }
        }
      }
    }
  }
  return progress;
}

function applyHiddenSubsets(grid, candidates, size) {
  let progress = false;
  const units = [
    ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => [r, c])),
    ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => [r, c])),
    ...Array.from({ length: 9 }, (_, b) => {
      const br = Math.floor(b / 3) * 3;
      const bc = (b % 3) * 3;
      return Array.from({ length: 9 }, (_, i) => [br + Math.floor(i / 3), bc + (i % 3)]);
    }),
  ];

  for (const unit of units) {
    for (let comboSize = 2; comboSize <= size; comboSize++) {
      const empty = unit.filter(([r, c]) => grid[r][c] === 0);
      function combos(start, chosen) {
        if (chosen.length === comboSize) {
          const seen = new Set();
          for (const [r, c] of chosen) {
            for (const n of candidates[r][c]) seen.add(n);
          }
          if (seen.size === comboSize) {
            for (const n of seen) {
              for (const [r, c] of unit) {
                if (!chosen.some(([cr, cc]) => cr === r && cc === c) && grid[r][c] === 0 && candidates[r][c].has(n)) {
                  candidates[r][c].delete(n);
                  progress = true;
                }
              }
            }
          }
          return;
        }
        for (let i = start; i < empty.length; i++) {
          chosen.push(empty[i]);
          combos(i + 1, chosen);
          chosen.pop();
        }
      }
      combos(0, []);
    }
  }
  return progress;
}

function applyPointingSubsets(grid, candidates, size) {
  let progress = false;
  for (let br = 0; br < 9; br += 3) {
    for (let bc = 0; bc < 9; bc += 3) {
      const boxCells = [];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          boxCells.push([br + i, bc + j]);
        }
      }
      for (let n = 1; n <= 9; n++) {
        const cellsWithN = boxCells.filter(([r, c]) => grid[r][c] === 0 && candidates[r][c].has(n));
        if (cellsWithN.length < 2 || cellsWithN.length > size) continue;
        const sameRow = cellsWithN.every(([r]) => r === cellsWithN[0][0]);
        const sameCol = cellsWithN.every(([, c]) => c === cellsWithN[0][1]);
        if (sameRow) {
          const r = cellsWithN[0][0];
          for (let c = 0; c < 9; c++) {
            if (c < bc || c >= bc + 3) {
              if (grid[r][c] === 0 && candidates[r][c].has(n)) {
                candidates[r][c].delete(n);
                progress = true;
              }
            }
          }
        }
        if (sameCol) {
          const c = cellsWithN[0][1];
          for (let r = 0; r < 9; r++) {
            if (r < br || r >= br + 3) {
              if (grid[r][c] === 0 && candidates[r][c].has(n)) {
                candidates[r][c].delete(n);
                progress = true;
              }
            }
          }
        }
      }
    }
  }
  return progress;
}

function findFish(candidates, n, size, rows) {
  const progress = [];
  const primary = rows
    ? Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => [r, c]))
    : Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => [r, c]));

  function combos(start, chosen) {
    if (chosen.length === size) {
      const columns = new Set();
      const allCells = [];
      for (const unit of chosen) {
        const cells = unit.filter(([r, c]) => candidates[r][c].has(n));
        if (cells.length < 2 || cells.length > size) return;
        allCells.push(...cells);
        for (const [r, c] of cells) columns.add(rows ? c : r);
      }
      if (columns.size === size) {
        for (const [r, c] of allCells) {
          const key = rows ? c : r;
          const keep = chosen.some((unit) => unit.some(([ur, uc]) => (rows ? uc : ur) === key));
          if (!keep) {
            progress.push([r, c]);
          }
        }
      }
      return;
    }
    for (let i = start; i < primary.length; i++) {
      chosen.push(primary[i]);
      combos(i + 1, chosen);
      chosen.pop();
    }
  }
  combos(0, []);
  return progress;
}

function applyXWing(grid, candidates) {
  let progress = false;
  for (let n = 1; n <= 9; n++) {
    for (const [r, c] of findFish(candidates, n, 2, true)) {
      if (grid[r][c] === 0 && candidates[r][c].has(n)) {
        candidates[r][c].delete(n);
        progress = true;
      }
    }
    for (const [r, c] of findFish(candidates, n, 2, false)) {
      if (grid[r][c] === 0 && candidates[r][c].has(n)) {
        candidates[r][c].delete(n);
        progress = true;
      }
    }
  }
  return progress;
}

function applySwordfish(grid, candidates) {
  let progress = false;
  for (let n = 1; n <= 9; n++) {
    for (const [r, c] of findFish(candidates, n, 3, true)) {
      if (grid[r][c] === 0 && candidates[r][c].has(n)) {
        candidates[r][c].delete(n);
        progress = true;
      }
    }
    for (const [r, c] of findFish(candidates, n, 3, false)) {
      if (grid[r][c] === 0 && candidates[r][c].has(n)) {
        candidates[r][c].delete(n);
        progress = true;
      }
    }
  }
  return progress;
}

function applyJellyfish(grid, candidates) {
  let progress = false;
  for (let n = 1; n <= 9; n++) {
    for (const [r, c] of findFish(candidates, n, 4, true)) {
      if (grid[r][c] === 0 && candidates[r][c].has(n)) {
        candidates[r][c].delete(n);
        progress = true;
      }
    }
    for (const [r, c] of findFish(candidates, n, 4, false)) {
      if (grid[r][c] === 0 && candidates[r][c].has(n)) {
        candidates[r][c].delete(n);
        progress = true;
      }
    }
  }
  return progress;
}

function applyXYWing(grid, candidates) {
  let progress = false;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== 0 || candidates[r][c].size !== 2) continue;
      const [x, y] = Array.from(candidates[r][c]).sort((a, b) => a - b);
      const peers = getHouseCells(r, c).filter(([pr, pc]) => !(pr === r && pc === c) && grid[pr][pc] === 0);
      for (const [r2, c2] of peers) {
        if (candidates[r2][c2].size !== 2) continue;
        const cand2 = Array.from(candidates[r2][c2]).sort((a, b) => a - b);
        if (!cand2.includes(x)) continue;
        const other = cand2.find((n) => n !== x);
        if (other === y) continue;
        for (const [r3, c3] of peers) {
          if ((r3 === r2 && c3 === c2) || candidates[r3][c3].size !== 2) continue;
          const cand3 = Array.from(candidates[r3][c3]).sort((a, b) => a - b);
          if (!cand3.includes(x)) continue;
          const other3 = cand3.find((n) => n !== x);
          if (other3 !== other) continue;
          if (!((cand2.includes(x) && cand2.includes(other)) || (cand3.includes(x) && cand3.includes(other)))) continue;

          for (const [tr, tc] of getHouseCells(r2, c2)) {
            if ((tr === r && tc === c) || (tr === r2 && tc === c2) || grid[tr][tc] !== 0) continue;
            if (getHouseCells(r3, c3).some(([hr, hc]) => hr === tr && hc === tc) && candidates[tr][tc].has(other)) {
              candidates[tr][tc].delete(other);
              progress = true;
            }
          }
        }
      }
    }
  }
  return progress;
}

function applyXYZWing(grid, candidates) {
  let progress = false;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== 0 || candidates[r][c].size !== 3) continue;
      const wing = Array.from(candidates[r][c]).sort((a, b) => a - b);
      const peers = getHouseCells(r, c).filter(([pr, pc]) => !(pr === r && pc === c) && grid[pr][pc] === 0);
      for (let i = 0; i < peers.length; i++) {
        const [r1, c1] = peers[i];
        if (candidates[r1][c1].size !== 2) continue;
        const cand1 = Array.from(candidates[r1][c1]).sort((a, b) => a - b);
        for (let j = i + 1; j < peers.length; j++) {
          const [r2, c2] = peers[j];
          if (candidates[r2][c2].size !== 2) continue;
          const cand2 = Array.from(candidates[r2][c2]).sort((a, b) => a - b);
          const union = new Set([...cand1, ...cand2]);
          if (union.size !== 3) continue;
          const intersection = cand1.filter((n) => cand2.includes(n));
          if (intersection.length !== 1) continue;
          const pivot = intersection[0];
          if (!wing.includes(pivot)) continue;
          if (!wing.includes(cand1.find((n) => n !== pivot))) continue;
          if (!wing.includes(cand2.find((n) => n !== pivot))) continue;

          for (const [tr, tc] of getHouseCells(r, c)) {
            if (grid[tr][tc] !== 0) continue;
            if (getHouseCells(r1, c1).some(([hr, hc]) => hr === tr && hc === tc) &&
                getHouseCells(r2, c2).some(([hr, hc]) => hr === tr && hc === tc) &&
                candidates[tr][tc].has(pivot)) {
              candidates[tr][tc].delete(pivot);
              progress = true;
            }
          }
        }
      }
    }
  }
  return progress;
}

function applyLogicalTechnique(grid, candidates, technique) {
  switch (technique) {
    case "nakedSingle": return applyNakedSingles(grid, candidates);
    case "hiddenSingle": return applyHiddenSingles(grid, candidates);
    case "nakedPair": return applyNakedSubsets(grid, candidates, 2);
    case "pointingPair": return applyPointingSubsets(grid, candidates, 2);
    case "hiddenPair": return applyHiddenSubsets(grid, candidates, 2);
    case "nakedTriple": return applyNakedSubsets(grid, candidates, 3);
    case "pointingTriple": return applyPointingSubsets(grid, candidates, 3);
    case "hiddenTriple": return applyHiddenSubsets(grid, candidates, 3);
    case "nakedQuad": return applyNakedSubsets(grid, candidates, 4);
    case "hiddenQuad": return applyHiddenSubsets(grid, candidates, 4);
    case "xWing": return applyXWing(grid, candidates);
    case "swordfish": return applySwordfish(grid, candidates);
    case "jellyfish": return applyJellyfish(grid, candidates);
    case "xyWing": return applyXYWing(grid, candidates);
    case "xyzWing": return applyXYZWing(grid, candidates);
    default: return false;
  }
}

const TECHNIQUE_ORDER = [
  "nakedSingle",
  "hiddenSingle",
  "nakedPair",
  "pointingPair",
  "hiddenPair",
  "nakedTriple",
  "pointingTriple",
  "hiddenTriple",
  "nakedQuad",
  "hiddenQuad",
  "xWing",
  "swordfish",
  "jellyfish",
  "xyWing",
  "xyzWing",
];

function findCellWithFewestCandidates(grid) {
  let best = null;
  let bestCandidates = null;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) {
        const candidates = getCandidates(grid, r, c);
        if (candidates.length === 0) return { r, c, candidates: [] };
        if (!bestCandidates || candidates.length < bestCandidates.length) {
          best = { r, c };
          bestCandidates = candidates;
          if (candidates.length === 1) return { r, c, candidates };
        }
      }
    }
  }
  return best ? { ...best, candidates: bestCandidates } : null;
}

function countSolutions(grid, limit = 2) {
  let count = 0;
  function solve() {
    if (count >= limit) return;
    const next = findCellWithFewestCandidates(grid);
    if (!next) {
      count++;
      return;
    }
    if (next.candidates.length === 0) return;
    const { r, c } = next;
    for (const n of next.candidates) {
      grid[r][c] = n;
      solve();
      grid[r][c] = 0;
      if (count >= limit) return;
    }
  }
  solve();
  return count;
}

// Score based on how much backtracking the MRV solver needs.
// Lower clue counts and more branching produce higher scores.
function computeDifficultyScore(puzzle) {
  const grid = deepCopyBoard(puzzle);
  let guesses = 0;
  let deepest = 0;
  let currentDepth = 0;

  function solve() {
    if (currentDepth > deepest) deepest = currentDepth;
    const next = findCellWithFewestCandidates(grid);
    if (!next) return true;
    if (next.candidates.length === 0) return false;

    if (next.candidates.length > 1) {
      guesses++;
      currentDepth++;
    }
    const { r, c } = next;
    for (const n of next.candidates) {
      grid[r][c] = n;
      if (solve()) return true;
      grid[r][c] = 0;
    }
    if (next.candidates.length > 1) {
      currentDepth--;
    }
    return false;
  }

  solve();
  const clues = puzzle.flat().filter((n) => n !== 0).length;
  const cluePenalty = (81 - clues) * 2;
  return cluePenalty + guesses * 5 + deepest * 3;
}

function ratePuzzle(puzzle) {
  const score = computeDifficultyScore(puzzle);
  if (score < 110) return DIFFICULTY_RATING.hiddenSingle;
  if (score < 160) return DIFFICULTY_RATING.nakedPair;
  if (score < 210) return DIFFICULTY_RATING.hiddenPair;
  if (score < 270) return DIFFICULTY_RATING.nakedTriple;
  if (score < 330) return DIFFICULTY_RATING.hiddenTriple;
  if (score < 400) return DIFFICULTY_RATING.nakedQuad;
  if (score < 500) return DIFFICULTY_RATING.hiddenQuad;
  return DIFFICULTY_RATING.xWing;
}

function techniqueName(rating) {
  const entry = Object.entries(DIFFICULTY_RATING).find(([, v]) => v === rating);
  return entry ? entry[0] : "unknown";
}

function generateFullGrid() {
  const grid = Array.from({ length: 9 }, () => Array(9).fill(0));
  const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  function fill(index) {
    if (index === 81) return true;
    const r = Math.floor(index / 9);
    const c = index % 9;
    const shuffled = nums.slice().sort(() => Math.random() - 0.5);
    for (const n of shuffled) {
      if (isValidPlacement(grid, r, c, n)) {
        grid[r][c] = n;
        if (fill(index + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }
  fill(0);
  return grid;
}

const DIFFICULTY_TARGETS = {
  easy: { minRating: DIFFICULTY_RATING.trivial, maxRating: DIFFICULTY_RATING.hiddenSingle, minClues: 34, maxClues: 38 },
  medium: { minRating: DIFFICULTY_RATING.nakedPair, maxRating: DIFFICULTY_RATING.hiddenPair, minClues: 28, maxClues: 34 },
  hard: { minRating: DIFFICULTY_RATING.nakedTriple, maxRating: DIFFICULTY_RATING.hiddenQuad, minClues: 23, maxClues: 28 },
  "very-hard": { minRating: DIFFICULTY_RATING.xWing, maxRating: Infinity, minClues: 17, maxClues: 24 },
};

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function evenlyDistributedRemovalOrder() {
  // Group cells by 3x3 box, then shuffle each box and interleave them.
  // This prevents clusters of clues in one area of the board.
  const boxCells = Array.from({ length: 9 }, () => []);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      boxCells[box].push([r, c]);
    }
  }
  boxCells.forEach((box) => shuffleArray(box));

  const order = [];
  for (let i = 0; i < 9; i++) {
    for (let box = 0; box < 9; box++) {
      if (boxCells[box][i]) order.push(boxCells[box][i]);
    }
  }
  return order;
}

function removeCellsToTarget(puzzle, minClues) {
  const cells = evenlyDistributedRemovalOrder();
  for (const [r, c] of cells) {
    if (puzzle.flat().filter((n) => n !== 0).length <= minClues) break;
    const backup = puzzle[r][c];
    if (backup === 0) continue;
    puzzle[r][c] = 0;
    const copy = deepCopyBoard(puzzle);
    if (countSolutions(copy, 2) !== 1) {
      puzzle[r][c] = backup;
    }
  }
  return puzzle;
}

function createPuzzle(fullGrid, difficulty, maxAttempts = 30) {
  const target = DIFFICULTY_TARGETS[difficulty];
  if (!target) throw new Error("Unknown difficulty: " + difficulty);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const puzzle = removeCellsToTarget(deepCopyBoard(fullGrid), target.minClues);
    const clues = puzzle.flat().filter((n) => n !== 0).length;
    if (clues > target.maxClues) continue;

    const rating = ratePuzzle(puzzle);
    if (rating >= target.minRating && rating <= target.maxRating) {
      return { puzzle, rating };
    }
  }

  return createPuzzleFallback(fullGrid, target);
}

function createPuzzleFallback(fullGrid, target) {
  let best = null;
  let bestRating = -1;
  for (let attempt = 0; attempt < 20; attempt++) {
    const puzzle = removeCellsToTarget(deepCopyBoard(fullGrid), target.minClues);
    const rating = ratePuzzle(puzzle);
    if (rating > bestRating) {
      best = puzzle;
      bestRating = rating;
    }
  }
  return { puzzle: best, rating: bestRating };
}

function generatePuzzle(difficulty) {
  const solution = generateFullGrid();
  const { puzzle, rating } = createPuzzle(solution, difficulty);
  return { solution, puzzle, rating };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    generatePuzzle,
    ratePuzzle,
    countSolutions,
    techniqueName,
    DIFFICULTY_RATING,
    DIFFICULTY_TARGETS,
    deepCopyBoard,
  };
}

if (typeof self !== "undefined") {
  self.solver = {
    generatePuzzle,
    ratePuzzle,
    countSolutions,
    techniqueName,
    DIFFICULTY_RATING,
    DIFFICULTY_TARGETS,
    deepCopyBoard,
  };
}
