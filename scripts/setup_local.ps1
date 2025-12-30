<#
.SYNOPSIS
  Local setup script for Windows PowerShell (no Docker).
.DESCRIPTION
  - Creates Python venv and installs backend deps
  - (Optional) Ensures Postgres DB/user if psql is available
  - Runs Alembic migrations
  - Installs frontend deps and writes .env.local
  - Optionally starts backend (Uvicorn) and frontend (Vite) in new windows
.PARAMETER Start
  Start both dev servers after setup
.PARAMETER DbUser
  Postgres user (default: quiz)
.PARAMETER DbPass
  Postgres password (default: quiz)
.PARAMETER DbName
  Postgres database (default: quiz)
.PARAMETER PgHost
  Postgres host (default: localhost)
.PARAMETER PgPort
  Postgres port (default: 5432)
#>
param(
  [switch]$Start,
  [string]$DbUser = 'quiz',
  [string]$DbPass = 'quiz',
  [string]$DbName = 'quiz',
  [string]$PgHost = 'localhost',
  [string]$PgPort = '5432'
)

$ErrorActionPreference = 'Stop'

function Require($cmd) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    throw "Required command not found: $cmd"
  }
}

Require python
Require npm
# psql optional

$root = (Resolve-Path "$PSScriptRoot\..\").Path
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'

# Backend venv + deps
Push-Location $backend
if (-not (Test-Path '.venv')) {
  Write-Host '[backend] Creating virtualenv'
  python -m venv .venv | Out-Null
}
& .\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip | Out-Null
pip install -r requirements.txt

# Env
$env:DATABASE_URL = "postgresql+psycopg2://$DbUser`:$DbPass@$PgHost`:$PgPort/$DbName"
$env:QUIZ_ADMIN_USERNAME = 'admin'
$env:CORS_ORIGINS = 'http://localhost:5173'

# Ensure DB/user (best-effort)
if (Get-Command psql -ErrorAction SilentlyContinue) {
  Write-Host "[db] Ensuring role $DbUser and database $DbName (connecting as postgres)"
  try { psql -h $PgHost -p $PgPort -U postgres -tc "SELECT 1" | Out-Null } catch {}
  try { psql -h $PgHost -p $PgPort -U postgres -tc "SELECT 1 FROM pg_roles WHERE rolname='${DbUser}'" | Select-String 1 | Out-Null } catch { }
  try { psql -h $PgHost -p $PgPort -U postgres -c "CREATE USER \"$DbUser\" WITH PASSWORD '$DbPass';" | Out-Null } catch {}
  try { psql -h $PgHost -p $PgPort -U postgres -tc "SELECT 1 FROM pg_database WHERE datname='${DbName}'" | Select-String 1 | Out-Null } catch {}
  try { psql -h $PgHost -p $PgPort -U postgres -c "CREATE DATABASE \"$DbName\" OWNER \"$DbUser\";" | Out-Null } catch {}
} else {
  Write-Host '[db] psql not found; skipping DB/user creation.'
}

# Run Alembic migrations
try { alembic -c alembic.ini upgrade head } catch { pip install alembic; alembic -c alembic.ini upgrade head }
Deactivate
Pop-Location

# Frontend deps and env
Push-Location $frontend
npm install
if (-not (Test-Path '.env.local')) {
  @(
    'VITE_BACKEND_HTTP=http://localhost:8000',
    'VITE_BACKEND_WS=ws://localhost:8000'
  ) | Set-Content -NoNewline .env.local
}
Pop-Location

Write-Host "`nSetup complete.`n- Backend venv: $backend/.venv`n- DATABASE_URL: $env:DATABASE_URL`n"
Write-Host 'To run manually:'
Write-Host "  cd backend; . ./.venv/Scripts/Activate.ps1; uvicorn app.main:app --reload --port 8000"
Write-Host "  cd frontend; npm run dev -- --port 5173"

if ($Start) {
  Write-Host 'Starting backend and frontend in new windows...'
  Start-Process powershell -ArgumentList "-NoExit","-Command","cd `"$backend`"; . ./.venv/Scripts/Activate.ps1; uvicorn app.main:app --reload --port 8000"
  Start-Process powershell -ArgumentList "-NoExit","-Command","cd `"$frontend`"; npm run dev -- --port 5173"
}
