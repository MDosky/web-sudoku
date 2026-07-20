# Sudoku Web App

A browser-based Sudoku game with notes, undo, hints, timer, and statistics.

## Features

- **Difficulty levels**: Easy, Medium, Hard, Very Hard.
- **Notes mode**: toggle pencil marks inside cells. Press `r` to switch.
- **Undo**: revert moves and restored note states with `z`.
- **Hint**: flash wrong cells red with `h` or the hint button.
- **Clear cell**: remove a value with `d`, `Backspace`, `Delete`, or the `∅` numpad button.
- **Timer**: tracks how long each puzzle takes.
- **Statistics**: per-difficulty games played, best time, average time, and last time stored locally in the browser.
- **Multilingual**: Italian (default) and English, with a language toggle. Choice is persisted.
- **Keyboard and mouse support**: hover a cell and type, use the numpad, or use arrow keys to navigate.

## Controls

| Key | Action |
|-----|--------|
| `1–9` | Enter number or note in selected cell |
| `r` | Toggle notes mode |
| `z` | Undo |
| `d` | Clear selected cell |
| `h` | Highlight wrong cells |
| Arrows | Move selection |
| `Backspace` / `Delete` | Clear selected cell |

## Running locally

### Linux / macOS

```bash
./start.sh
```

Then open http://localhost:8081 in your browser.

### Windows

```powershell
.\start.ps1
```

Then open http://localhost:8081 in your browser.

### Manual

Any static file server works. For example, with Python:

```bash
python3 -m http.server 8081
```

## Files

- `index.html` - page structure
- `styles.css` - styling
- `script.js` - game logic, generator, solver, timer, stats
- `start.sh` - Linux/macOS launcher
- `start.ps1` - Windows launcher

## Adding a language

1. Open `script.js`.
2. Add a new entry to the `TRANSLATIONS` object.
3. Add a corresponding button in `index.html` inside `.language-toggle`.
4. No other code changes are needed.
