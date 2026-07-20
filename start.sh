#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT=8081

if command -v python3 >/dev/null 2>&1; then
    echo "Starting Sudoku on http://localhost:${PORT}"
    python3 -m http.server "$PORT"
elif command -v python >/dev/null 2>&1; then
    echo "Starting Sudoku on http://localhost:${PORT}"
    python -m http.server "$PORT"
elif command -v node >/dev/null 2>&1; then
    echo "Starting Sudoku on http://localhost:${PORT}"
    npx -y http-server -p "$PORT" .
else
    echo "Error: python3, python, or node is required to run the local server." >&2
    exit 1
fi
