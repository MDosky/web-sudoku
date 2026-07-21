// Benchmark and validation for the Sudoku generator/solver.
// Run with: node benchmark.js

const { performance } = require("perf_hooks");
const { generatePuzzle, ratePuzzle, countSolutions, techniqueName } = require("./solver.js");

function runBenchmark(runsPerDifficulty = 10) {
  console.log(`\n=== Benchmark: ${runsPerDifficulty} runs per difficulty ===\n`);

  const difficulties = ["easy", "medium", "hard", "very-hard"];
  for (const difficulty of difficulties) {
    let totalTime = 0;
    let minClues = 81;
    let maxClues = 0;
    let minRating = Infinity;
    let maxRating = -1;
    let allUnique = true;

    for (let i = 0; i < runsPerDifficulty; i++) {
      const start = performance.now();
      const { solution, puzzle, rating } = generatePuzzle(difficulty);
      const elapsed = performance.now() - start;
      totalTime += elapsed;

      const clues = puzzle.flat().filter((n) => n !== 0).length;
      minClues = Math.min(minClues, clues);
      maxClues = Math.max(maxClues, clues);
      minRating = Math.min(minRating, rating);
      maxRating = Math.max(maxRating, rating);

      const unique = countSolutions(puzzle.map((row) => [...row]), 2) === 1;
      if (!unique) {
        allUnique = false;
        console.warn(`  Non-unique puzzle generated for ${difficulty}`);
      }

      if (i === 0) {
        console.log(`  ${difficulty}: first run ${elapsed.toFixed(2)} ms, rating=${techniqueName(rating)}, clues=${clues}`);
      }
    }

    console.log(
      `${difficulty.padEnd(10)} avg=${(totalTime / runsPerDifficulty).toFixed(2)} ms ` +
      `clues=${minClues}-${maxClues} rating=${techniqueName(minRating)}..${techniqueName(maxRating)} unique=${allUnique}`
    );
  }
}

runBenchmark(10);
