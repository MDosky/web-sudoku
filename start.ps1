$ErrorActionPreference = "Stop"
$PORT = 8081
Set-Location $PSScriptRoot

function Start-WithPython3 {
    if (Get-Command python3 -ErrorAction SilentlyContinue) {
        Write-Host "Starting Sudoku on http://localhost:$PORT"
        python3 -m http.server $PORT
        return $true
    }
    return $false
}

function Start-WithPython {
    if (Get-Command python -ErrorAction SilentlyContinue) {
        Write-Host "Starting Sudoku on http://localhost:$PORT"
        python -m http.server $PORT
        return $true
    }
    return $false
}

function Start-WithNode {
    if (Get-Command node -ErrorAction SilentlyContinue) {
        Write-Host "Starting Sudoku on http://localhost:$PORT"
        npx -y http-server -p $PORT .
        return $true
    }
    return $false
}

if (-not (Start-WithPython3)) {
    if (-not (Start-WithPython)) {
        if (-not (Start-WithNode)) {
            Write-Host "Error: python3, python, or node is required to run the local server." -ForegroundColor Red
            exit 1
        }
    }
}
