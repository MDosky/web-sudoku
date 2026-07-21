// Web Worker for Sudoku puzzle generation.
// Offloads the CPU-heavy generation/rating from the main thread.

importScripts("solver.js");

self.onmessage = function (e) {
  const { difficulty, id } = e.data;
  const result = self.solver.generatePuzzle(difficulty);
  self.postMessage({ id, ...result });
};
