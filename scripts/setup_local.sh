#!/usr/bin/env bash
set -euo pipefail

# Local setup script (no Docker):
# - Ensures Python venv + backend deps
# - Ensures Postgres DB/user (best-effort)
# - Runs Alembic migrations
# - Installs frontend deps
# - Optionally starts backend and frontend dev servers

DB_USER="quiz"
DB_PASS="quiz"
DB_NAME="quiz"
PG_HOST="localhost"
PG_PORT="5432"
START_SERVERS="false"
BACKEND_PORT="8000"
FRONTEND_PORT="5173"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --db-user) DB_USER="$2"; shift 2;;
    --db-pass) DB_PASS="$2"; shift 2;;
    --db-name) DB_NAME="$2"; shift 2;;
    --pg-host) PG_HOST="$2"; shift 2;;
    --pg-port) PG_PORT="$2"; shift 2;;
    --start) START_SERVERS="true"; shift;;
    -h|--help)
      cat << USAGE
Usage: $0 [options]
  --db-user <user>       Postgres user (default: quiz)
  --db-pass <pass>       Postgres password (default: quiz)
  --db-name <db>         Postgres database (default: quiz)
  --pg-host <host>       Postgres host (default: localhost)
  --pg-port <port>       Postgres port (default: 5432)
  --start                Start backend and frontend dev servers
USAGE
      exit 0
      ;;
    *) echo "Unknown arg: $1" >&2; exit 1;;
  esac
done

require() { command -v "$1" >/dev/null 2>&1 || { echo "Error: $1 not found" >&2; exit 1; }; }

require python3
require psql || true
require node
require npm

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

# 1) Backend venv + deps
cd "$BACKEND_DIR"
if [[ ! -d .venv ]]; then
  echo "[backend] Creating virtualenv"
  python3 -m venv .venv
fi
# shellcheck disable=SC1091
source .venv/bin/activate
python -m pip install --upgrade pip >/dev/null
pip install -r requirements.txt

# 2) Ensure Postgres DB/user (best-effort)
DB_URL="postgresql+psycopg2://${DB_USER}:${DB_PASS}@${PG_HOST}:${PG_PORT}/${DB_NAME}"
export DATABASE_URL="$DB_URL"
export QUIZ_ADMIN_USERNAME="admin"
export CORS_ORIGINS="http://localhost:${FRONTEND_PORT}"

if command -v psql >/dev/null 2>&1; then
  echo "[db] Ensuring role ${DB_USER} and database ${DB_NAME} (connecting as postgres)"
  set +e
  psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -tc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" 2>/dev/null | grep -q 1 || \
    psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -c "CREATE USER \"${DB_USER}\" WITH PASSWORD '${DB_PASS}';" 2>/dev/null
  psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -tc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" 2>/dev/null | grep -q 1 || \
    psql -h "$PG_HOST" -p "$PG_PORT" -U postgres -c "CREATE DATABASE \"${DB_NAME}\" OWNER \"${DB_USER}\";" 2>/dev/null
  set -e
else
  echo "[db] psql not found; skipping DB/user creation. Ensure ${DB_NAME} exists and ${DB_USER} can connect."
fi

# 3) Migrations
if command -v alembic >/dev/null 2>&1; then
  echo "[alembic] Upgrading to head"
  alembic -c alembic.ini upgrade head || true
else
  echo "[alembic] Installing Alembic"
  pip install alembic
  alembic -c alembic.ini upgrade head || true
fi

deactivate

# 4) Frontend deps
cd "$FRONTEND_DIR"
npm install

# 5) Frontend env (.env.local)
if [[ ! -f .env.local ]]; then
  cat > .env.local <<ENV
VITE_BACKEND_HTTP=http://localhost:${BACKEND_PORT}
VITE_BACKEND_WS=ws://localhost:${BACKEND_PORT}
ENV
fi

# 6) Guidance or start servers
cat << INFO

Setup complete.
- Backend venv: ${BACKEND_DIR}/.venv
- DATABASE_URL: ${DB_URL}
- Frontend .env.local created (if absent)

To run manually:
  # Backend
  cd ${BACKEND_DIR} && source .venv/bin/activate \
    && uvicorn app.main:app --reload --port ${BACKEND_PORT}

  # Frontend
  cd ${FRONTEND_DIR} && npm run dev -- --port ${FRONTEND_PORT}
INFO

if [[ "$START_SERVERS" == "true" ]]; then
  echo "Starting backend and frontend... (Ctrl+C to stop)"
  # Start backend
  (cd "$BACKEND_DIR" && source .venv/bin/activate && \
    uvicorn app.main:app --reload --port "$BACKEND_PORT") &
  B_PID=$!
  # Start frontend
  (cd "$FRONTEND_DIR" && npm run dev -- --port "$FRONTEND_PORT") &
  F_PID=$!
  trap 'echo; echo "Shutting down..."; kill $B_PID $F_PID 2>/dev/null || true; wait $B_PID $F_PID 2>/dev/null || true; exit 0' INT TERM
  wait $B_PID $F_PID
fi
