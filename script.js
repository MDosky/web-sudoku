const TRANSLATIONS = {
  it: {
    easy: "Facile",
    medium: "Medio",
    hard: "Difficile",
    "very-hard": "Molto difficile",
    "new-game": "Nuova partita",
    undo: "Annulla (z)",
    hint: "Suggerimento (h)",
    notes: "Note (r)",
    options: "Opzioni",
    "number-mode": "Modalità numero",
    "notes-mode": "Modalità note",
    "clear-cell": "Cancella cella (d)",
    "input-hint":
      "Passa sopra una cella e premi <kbd>1–9</kbd>, oppure usa il tastierino. <kbd>r</kbd> attiva le note, <kbd>z</kbd> annulla, <kbd>d</kbd> cancella la cella, <kbd>h</kbd> evidenzia gli errori.",
    "hint-limit-label": "Limite suggerimenti",
    "hint-limit-help": "0 = infinito",
    "highlight-same-number-label": "Evidenzia numeri uguali",
    "auto-candidates-label": "Auto-candidati",
    close: "Chiudi",
    "hint-exhausted": "Suggerimenti esauriti",
    "loading": "Generazione puzzle in corso…",
    statistics: "Statistiche",
    games: "Partite",
    best: "Migliore",
    average: "Media",
    last: "Ultima",
    congratulations: "🎉 Complimenti!",
    "you-solved": "Hai risolto il puzzle",
    "in-time": "in",
    "play-again": "Gioca ancora",
  },
  en: {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    "very-hard": "Very Hard",
    "new-game": "New Game",
    undo: "Undo (z)",
    hint: "Hint (h)",
    notes: "Notes (r)",
    options: "Options",
    "number-mode": "Number mode",
    "notes-mode": "Notes mode",
    "clear-cell": "Clear cell (d)",
    "input-hint":
      "Hover a cell and press <kbd>1–9</kbd>, or use the numpad. <kbd>r</kbd> toggles notes, <kbd>z</kbd> undoes, <kbd>d</kbd> clears the cell, <kbd>h</kbd> highlights mistakes.",
    "hint-limit-label": "Hint limit",
    "hint-limit-help": "0 = unlimited",
    "highlight-same-number-label": "Highlight same numbers",
    "auto-candidates-label": "Auto-candidates",
    close: "Close",
    "hint-exhausted": "No hints left",
    "loading": "Generating puzzle…",
    statistics: "Statistics",
    games: "Games",
    best: "Best",
    average: "Average",
    last: "Last",
    congratulations: "🎉 Congratulations!",
    "you-solved": "You solved the",
    "in-time": "puzzle in",
    "play-again": "Play Again",
  },
};

const STORAGE_KEY = "sudoku-stats";
const LANG_KEY = "sudoku-lang";
const OPTIONS_KEY = "sudoku-options";
const DIFFICULTY_KEY = "sudoku-difficulty";
const STATE_KEY = "sudoku-state";

const boardEl = document.getElementById("board");
const timerEl = document.getElementById("timer");
const modeLabelEl = document.getElementById("mode-label");
const notesBtn = document.getElementById("notes-btn");
const undoBtn = document.getElementById("undo-btn");
const hintBtn = document.getElementById("hint-btn");
const newGameBtn = document.getElementById("new-game-btn");
const optionsBtn = document.getElementById("options-btn");
const optionsModal = document.getElementById("options-modal");
const closeOptionsBtn = document.getElementById("close-options-btn");
const hintLimitInput = document.getElementById("hint-limit");
const highlightSameNumberInput = document.getElementById("highlight-same-number");
const autoCandidatesInput = document.getElementById("auto-candidates");
const loadingOverlay = document.getElementById("loading-overlay");
const evaluateForm = document.getElementById("evaluate-form");
const evaluatePageContentInput = document.getElementById("evaluate-page-content");
const evaluateBtn = document.getElementById("evaluate-btn");
const winModal = document.getElementById("win-modal");
const winDifficultyEl = document.getElementById("win-difficulty");
const winTimeEl = document.getElementById("win-time");
const playAgainBtn = document.getElementById("play-again-btn");
const closeWinBtn = document.getElementById("close-win-btn");
const statsListEl = document.getElementById("stats-list");
const difficultyButtons = document.querySelectorAll(".difficulty button");
const numpadButtons = document.querySelectorAll("#numpad button");
const langButtons = document.querySelectorAll(".language-toggle button");

let currentLang = "it";
let initialBoard = [];
let solution = [];
let board = [];
let notes = [];
let history = [];
let selectedIndex = -1;
let notesMode = false;
let currentDifficulty = "easy";
let timerInterval = null;
let secondsElapsed = 0;
let gameWon = false;
let timerStarted = false;
let hintsUsed = 0;
let options = {
  hintLimit: 0,
  highlightSameNumber: true,
  autoCandidates: false,
};
let worker = null;
let pendingGameId = 0;
let lastHintBoardHash = "";

function t(key) {
  return TRANSLATIONS[currentLang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
}

function loadOptions() {
  try {
    const saved = JSON.parse(localStorage.getItem(OPTIONS_KEY));
    if (saved) {
      options.hintLimit = saved.hintLimit ?? 0;
      options.highlightSameNumber = saved.highlightSameNumber ?? true;
      options.autoCandidates = saved.autoCandidates ?? false;
    }
  } catch {
    // ignore
  }
}

function saveOptions() {
  localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
}

function serializeNotes(notesGrid) {
  return notesGrid.map((row) => row.map((set) => Array.from(set)));
}

function deserializeNotes(notesGrid) {
  return notesGrid.map((row) => row.map((arr) => new Set(arr)));
}

function saveGameState() {
  if (!initialBoard.length || !solution.length) return;
  const state = {
    initialBoard,
    solution,
    board,
    notes: serializeNotes(notes),
    currentDifficulty,
    secondsElapsed,
    hintsUsed,
    notesMode,
  };
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function loadGameState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STATE_KEY));
    if (!saved) return null;
    if (
      !Array.isArray(saved.notes) ||
      saved.notes.length !== 9 ||
      !saved.notes.every((row) => Array.isArray(row) && row.length === 9)
    ) {
      clearGameState();
      return null;
    }
    return {
      initialBoard: saved.initialBoard,
      solution: saved.solution,
      board: saved.board,
      notes: deserializeNotes(saved.notes),
      currentDifficulty: saved.currentDifficulty || "easy",
      secondsElapsed: saved.secondsElapsed || 0,
      hintsUsed: saved.hintsUsed || 0,
      notesMode: saved.notesMode || false,
    };
  } catch {
    return null;
  }
}

function clearGameState() {
  localStorage.removeItem(STATE_KEY);
}

function deepCopyBoard(src) {
  return src.map((row) => [...row]);
}

function deepCopyNotes(src) {
  return src.map((row) => row.map((set) => new Set(set)));
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function startTimer() {
  if (timerStarted) return;
  stopTimer();
  timerStarted = true;
  secondsElapsed = secondsElapsed || 0;
  timerEl.textContent = formatTime(secondsElapsed);
  timerInterval = setInterval(() => {
    secondsElapsed += 1;
    timerEl.textContent = formatTime(secondsElapsed);
    if (secondsElapsed % 6 === 0) {
      saveGameState();
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function getStats() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveStats(stats) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
}

function recordWin(difficulty, timeSeconds) {
  const stats = getStats();
  const key = difficulty;
  const current = stats[key] || { games: 0, best: null, total: 0, last: null };
  current.games += 1;
  current.total += timeSeconds;
  current.last = timeSeconds;
  if (current.best === null || timeSeconds < current.best) {
    current.best = timeSeconds;
  }
  stats[key] = current;
  saveStats(stats);
  renderStats();
}

function renderStats() {
  const stats = getStats();
  statsListEl.innerHTML = "";
  for (const [key, meta] of Object.entries(DIFFICULTY_LABELS)) {
    const s = stats[key] || { games: 0, best: null, total: 0, last: null };
    const avg = s.games > 0 ? Math.round(s.total / s.games) : null;
    const card = document.createElement("div");
    card.className = "stat-card";
    card.innerHTML = `
      <h3>${t(key)}</h3>
      <p><strong>${t("games")}:</strong> ${s.games}</p>
      <p><strong>${t("best")}:</strong> ${s.best !== null ? formatTime(s.best) : "—"}</p>
      <p><strong>${t("average")}:</strong> ${avg !== null ? formatTime(avg) : "—"}</p>
      <p><strong>${t("last")}:</strong> ${s.last !== null ? formatTime(s.last) : "—"}</p>
    `;
    statsListEl.appendChild(card);
  }
}

const DIFFICULTY_LABELS = {
  easy: "easy",
  medium: "medium",
  hard: "hard",
  "very-hard": "very-hard",
};

function indexToRowCol(index) {
  return { r: Math.floor(index / 9), c: index % 9 };
}

function rowColToIndex(r, c) {
  return r * 9 + c;
}

function buildSudokuSolutionsPayload() {
  const cellIds = [];
  for (let i = 1; i <= 81; i++) {
    cellIds.push(`C${i}`);
  }

  const cells = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const index = rowColToIndex(r, c);
      const id = cellIds[index];
      const value = String(board[r][c] !== 0 ? board[r][c] : "");
      const fixed = initialBoard[r][c] !== 0;
      const noteSet = notes[r][c];

      const candidates = [];
      for (let n = 1; n <= 9; n++) {
        const candidateId = `${id}_${n}`;
        const hasNote = noteSet.has(n);
        candidates.push({
          candidate: {
            id: candidateId,
            edited: false,
            value: hasNote ? String(n) : "",
          },
        });
      }

      cells.push({
        cell: {
          id,
          value,
          locked: fixed,
          edited: true,
          candidates,
        },
      });
    }
  }

  return {
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
    },
    grid: {
      selectedCell: "",
      cells,
      history: [],
      viewedHints: "",
      editCandidateMode: false,
    },
    puzzleInfo: {
      selectedPuzzleId: "",
      activePuzzleId: "",
    },
    preferences: {
      general: {
        displayTooltips: true,
        cellHighlighting: false,
        stayPutAfterEdit: false,
      },
      partialSolving: {
        nakedSingles: false,
        nakedPairs: false,
        nakedTriples: false,
        nakedQuads: false,
        hiddenSingles: false,
        hiddenPairs: false,
        hiddenTriples: false,
        hiddenQuads: false,
        pointingPairs: false,
        pointingTriples: false,
        xWing: false,
        swordfish: false,
        jellyfish: false,
        xyWing: false,
        xyzWing: false,
      },
    },
  };
}

function setNotesMode(active) {
  notesMode = active;
  notesBtn.classList.toggle("active", notesMode);
  modeLabelEl.classList.toggle("notes", notesMode);
  modeLabelEl.textContent = notesMode ? t("notes-mode") : t("number-mode");
  saveGameState();
}

function toggleNotesMode() {
  setNotesMode(!notesMode);
}

function selectCell(index) {
  selectedIndex = index;
  render();
}

function pushHistory() {
  history.push({
    board: deepCopyBoard(board),
    notes: deepCopyNotes(notes),
  });
}

function undo() {
  if (history.length === 0) return;
  const state = history.pop();
  board = state.board;
  notes = state.notes;
  gameWon = false;
  saveGameState();
  render();
}

function hashBoard(boardGrid) {
  return boardGrid.map((row) => row.join("")).join("");
}

function updateHintButtonState() {
  const exhausted = options.hintLimit > 0 && hintsUsed >= options.hintLimit;
  hintBtn.disabled = exhausted;
  hintBtn.classList.toggle("disabled", exhausted);
}

function showHint() {
  if (gameWon) return false;
  if (options.hintLimit > 0 && hintsUsed >= options.hintLimit) {
    alert(t("hint-exhausted"));
    return false;
  }

  const cells = boardEl.querySelectorAll(".cell");
  let found = false;
  cells.forEach((cell, i) => {
    const { r, c } = indexToRowCol(i);
    const value = board[r][c];
    const fixed = initialBoard[r][c] !== 0;
    if (value !== 0 && !fixed && value !== solution[r][c]) {
      found = true;
      cell.classList.remove("hint-flash");
      void cell.offsetWidth; // restart animation
      cell.classList.add("hint-flash");
    }
  });

  if (found) {
    const currentHash = hashBoard(board);
    if (currentHash !== lastHintBoardHash) {
      hintsUsed++;
      lastHintBoardHash = currentHash;
      updateHintButtonState();
      saveGameState();
    }
  }
  return found;
}

function clearNotesForNumber(r, c, n) {
  for (let i = 0; i < 9; i++) {
    notes[r][i].delete(n);
    notes[i][c].delete(n);
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      notes[br + i][bc + j].delete(n);
    }
  }
}

function inputNumber(index, n) {
  if (gameWon) return;
  const { r, c } = indexToRowCol(index);
  if (initialBoard[r][c] !== 0) return;

  startTimer();
  pushHistory();

  if (notesMode) {
    if (board[r][c] !== 0) {
      board[r][c] = 0;
    }
    const set = notes[r][c];
    if (set.has(n)) {
      set.delete(n);
    } else {
      set.add(n);
    }
  } else {
    if (board[r][c] === n) {
      board[r][c] = 0;
    } else {
      board[r][c] = n;
      notes[r][c].clear();
      clearNotesForNumber(r, c, n);
    }
  }

  saveGameState();
  render();
  checkWin();
}

function clearCell(index) {
  if (gameWon) return;
  const { r, c } = indexToRowCol(index);
  if (initialBoard[r][c] !== 0) return;

  startTimer();
  pushHistory();
  board[r][c] = 0;
  saveGameState();
  render();
}

function checkWin() {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] !== solution[r][c]) return;
    }
  }
  gameWon = true;
  stopTimer();
  clearGameState();
  recordWin(currentDifficulty, secondsElapsed);
  winDifficultyEl.textContent = t(currentDifficulty);
  winTimeEl.textContent = formatTime(secondsElapsed);
  winModal.classList.remove("hidden");
}

function render() {
  boardEl.innerHTML = "";
  const { r: sr, c: sc } =
    selectedIndex >= 0 ? indexToRowCol(selectedIndex) : { r: -1, c: -1 };
  const selectedValue =
    selectedIndex >= 0 ? board[sr][sc] : 0;

  for (let i = 0; i < 81; i++) {
    const { r, c } = indexToRowCol(i);
    const value = board[r][c];
    const fixed = initialBoard[r][c] !== 0;
    const isSelected = i === selectedIndex;
    const isSameRow = r === sr;
    const isSameCol = c === sc;
    const isSameBox =
      Math.floor(r / 3) === Math.floor(sr / 3) &&
      Math.floor(c / 3) === Math.floor(sc / 3);
    const isSameNumber =
      options.highlightSameNumber && value !== 0 && value === selectedValue;
    const isWrong = value !== 0 && value !== solution[r][c];

    const cell = document.createElement("div");
    cell.className = "cell";
    if (isSelected) cell.classList.add("selected");
    else if (isSameNumber) cell.classList.add("same-number");
    else if (isSameRow || isSameCol || isSameBox) cell.classList.add("highlight");

    if (value !== 0) {
      const span = document.createElement("span");
      span.className = "cell-value";
      span.textContent = value;
      cell.classList.add(fixed ? "fixed" : "user");
      if (!fixed && isWrong) cell.classList.add("error");
      cell.appendChild(span);
    } else {
      const notesGrid = document.createElement("div");
      notesGrid.className = "notes-grid";
      for (let n = 1; n <= 9; n++) {
        const note = document.createElement("span");
        note.className = "note";
        if (notes[r][c].has(n)) {
          note.textContent = n;
        }
        notesGrid.appendChild(note);
      }
      cell.appendChild(notesGrid);
    }

    cell.addEventListener("mouseenter", () => {
      selectCell(i);
      boardEl.focus();
    });
    cell.addEventListener("mousedown", (e) => {
      e.preventDefault();
      selectCell(i);
      boardEl.focus();
    });

    boardEl.appendChild(cell);
  }
}

function applyTranslations() {
  document.documentElement.lang = currentLang;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (TRANSLATIONS[currentLang][key] !== undefined) {
      el.innerHTML = TRANSLATIONS[currentLang][key];
    }
  });

  undoBtn.textContent = t("undo");
  hintBtn.textContent = t("hint");
  notesBtn.textContent = t("notes");
  optionsBtn.textContent = t("options");
  document.getElementById("clear-btn").textContent = t("clear-cell");

  setNotesMode(notesMode);
  renderStats();

  langButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === currentLang);
  });
}

function setLanguage(lang) {
  if (!TRANSLATIONS[lang]) return;
  currentLang = lang;
  localStorage.setItem(LANG_KEY, lang);
  applyTranslations();
}

function showLoading() {
  if (loadingOverlay) {
    loadingOverlay.classList.remove("hidden");
    loadingOverlay.querySelector(".loading-text").textContent = t("loading");
  }
  boardEl.setAttribute("aria-busy", "true");
}

function hideLoading() {
  if (loadingOverlay) loadingOverlay.classList.add("hidden");
  boardEl.setAttribute("aria-busy", "false");
}

function initWorker() {
  try {
    worker = new Worker("worker.js");
    worker.onmessage = (e) => {
      const { id, solution: newSolution, puzzle } = e.data;
      if (id !== pendingGameId) return;
      hideLoading();
      setupGame(newSolution, puzzle);
      if (selectedIndex < 0) {
        selectCell(0);
      }
    };
    worker.onerror = (err) => {
      console.error("Worker error:", err);
      hideLoading();
    };
  } catch (err) {
    console.error("Could not start worker:", err);
    worker = null;
  }
}

function computeInitialCandidates() {
  const candidates = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => new Set())
  );
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] !== 0 || initialBoard[r][c] !== 0) continue;
      const used = new Set();
      for (let i = 0; i < 9; i++) {
        used.add(board[r][i]);
        used.add(board[i][c]);
      }
      const br = Math.floor(r / 3) * 3;
      const bc = Math.floor(c / 3) * 3;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          used.add(board[br + i][bc + j]);
        }
      }
      used.delete(0);
      for (let n = 1; n <= 9; n++) {
        if (!used.has(n)) candidates[r][c].add(n);
      }
    }
  }
  return candidates;
}

function setupGame(newSolution, newInitialBoard) {
  solution = newSolution;
  initialBoard = newInitialBoard;
  board = deepCopyBoard(initialBoard);
  notes = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => new Set())
  );
  if (options.autoCandidates) {
    notes = computeInitialCandidates();
  }
  history = [];
  gameWon = false;
  timerStarted = false;
  hintsUsed = 0;
  lastHintBoardHash = "";
  updateHintButtonState();
  selectedIndex = -1;
  setNotesMode(false);
  stopTimer();
  secondsElapsed = 0;
  timerEl.textContent = "00:00";
  winModal.classList.add("hidden");
  clearGameState();

  difficultyButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.difficulty === currentDifficulty);
  });

  render();
  boardEl.focus();
}

function restoreGame(state) {
  solution = state.solution;
  initialBoard = state.initialBoard;
  board = state.board;
  notes = state.notes;
  currentDifficulty = state.currentDifficulty;
  secondsElapsed = state.secondsElapsed;
  hintsUsed = state.hintsUsed;
  updateHintButtonState();
  selectedIndex = -1;
  history = [];
  gameWon = false;
  timerStarted = false;
  stopTimer();
  timerEl.textContent = formatTime(secondsElapsed);
  winModal.classList.add("hidden");

  setNotesMode(state.notesMode);
  startTimer();

  difficultyButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.difficulty === currentDifficulty);
  });

  render();
  boardEl.focus();
}

function newGame(difficulty) {
  currentDifficulty = difficulty;
  localStorage.setItem(DIFFICULTY_KEY, difficulty);
  pendingGameId++;
  showLoading();

  if (worker) {
    worker.postMessage({ difficulty, id: pendingGameId });
  } else {
    // Synchronous fallback if workers are unavailable.
    const script = document.createElement("script");
    script.src = "solver.js";
    script.onload = () => {
      const result = self.solver.generatePuzzle(difficulty);
      hideLoading();
      setupGame(result.solution, result.puzzle);
      script.remove();
    };
    document.head.appendChild(script);
  }
}

function handleKey(e) {
  if (selectedIndex < 0) return;

  if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    toggleNotesMode();
    return;
  }

  if (e.key === "z" || e.key === "Z") {
    e.preventDefault();
    undo();
    return;
  }

  if (e.key === "h" || e.key === "H") {
    e.preventDefault();
    showHint();
    return;
  }

  if (e.key >= "1" && e.key <= "9") {
    e.preventDefault();
    inputNumber(selectedIndex, parseInt(e.key, 10));
    return;
  }

  if (e.key === "Backspace" || e.key === "Delete" || e.key === "d" || e.key === "D") {
    e.preventDefault();
    clearCell(selectedIndex);
    return;
  }

  let { r, c } = indexToRowCol(selectedIndex);
  if (e.key === "ArrowUp") r = Math.max(0, r - 1);
  else if (e.key === "ArrowDown") r = Math.min(8, r + 1);
  else if (e.key === "ArrowLeft") c = Math.max(0, c - 1);
  else if (e.key === "ArrowRight") c = Math.min(8, c + 1);
  else return;

  e.preventDefault();
  selectCell(rowColToIndex(r, c));
}

document.addEventListener("keydown", handleKey);

notesBtn.addEventListener("click", toggleNotesMode);
undoBtn.addEventListener("click", undo);
hintBtn.addEventListener("click", showHint);
newGameBtn.addEventListener("click", () => newGame(currentDifficulty));
playAgainBtn.addEventListener("click", () => newGame(currentDifficulty));
closeWinBtn.addEventListener("click", () => winModal.classList.add("hidden"));
winModal.addEventListener("click", (e) => {
  if (e.target === winModal) winModal.classList.add("hidden");
});

document.getElementById("clear-btn").addEventListener("click", () => {
  if (selectedIndex < 0) return;
  clearCell(selectedIndex);
  boardEl.focus();
});

evaluateBtn.addEventListener("click", () => {
  const payload = buildSudokuSolutionsPayload();
  evaluatePageContentInput.value = JSON.stringify(payload);
  evaluateForm.submit();
});

difficultyButtons.forEach((btn) => {
  btn.addEventListener("click", () => newGame(btn.dataset.difficulty));
});

numpadButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (selectedIndex < 0) return;
    const value = parseInt(btn.dataset.value, 10);
    if (value === 0) {
      clearCell(selectedIndex);
    } else {
      inputNumber(selectedIndex, value);
    }
    boardEl.focus();
  });
});

langButtons.forEach((btn) => {
  btn.addEventListener("click", () => setLanguage(btn.dataset.lang));
});

function openOptions() {
  hintLimitInput.value = options.hintLimit;
  highlightSameNumberInput.checked = options.highlightSameNumber;
  autoCandidatesInput.checked = options.autoCandidates;
  optionsModal.classList.remove("hidden");
}

function closeOptions() {
  optionsModal.classList.add("hidden");
}

function applyOptions() {
  const limit = parseInt(hintLimitInput.value, 10);
  options.hintLimit = isNaN(limit) || limit < 0 ? 0 : limit;
  options.highlightSameNumber = highlightSameNumberInput.checked;
  options.autoCandidates = autoCandidatesInput.checked;
  saveOptions();
  render();
}

optionsBtn.addEventListener("click", openOptions);
closeOptionsBtn.addEventListener("click", closeOptions);
optionsModal.addEventListener("click", (e) => {
  if (e.target === optionsModal) closeOptions();
});
hintLimitInput.addEventListener("input", applyOptions);
highlightSameNumberInput.addEventListener("change", applyOptions);
autoCandidatesInput.addEventListener("change", applyOptions);

currentLang = localStorage.getItem(LANG_KEY) || "it";
loadOptions();
applyTranslations();
renderStats();
initWorker();

const savedState = loadGameState();
if (savedState) {
  hideLoading();
  restoreGame(savedState);
  selectCell(0);
} else {
  newGame(localStorage.getItem(DIFFICULTY_KEY) || "easy");
}
