# Realtime Quiz App (Local Dev)

Realtime quiz webapp with FastAPI (Python) + Postgres + React/TypeScript. Realtime is powered by WebSockets. This guide shows how to run everything locally without Docker/Compose.

- Backend: FastAPI + SQLAlchemy + WebSockets (Uvicorn)
- Frontend: React + Vite + TypeScript
- Database: Postgres 16+

Reserved admin username: `admin` (configurable via env).

## Repository Layout

- `backend/`
  - `app/`
    - `main.py` — FastAPI app, WebSocket endpoint, quiz control
    - `models.py` — ORM models (Quiz, Question, Participant, Answer, QuizPerformanceRecord, QuestionPerformanceRecord)
    - `routers/` — Admin/Participant REST endpoints
    - `services/quiz_manager.py` — in‑memory rooms + broadcast
    - `quiz_files/` — JSON quiz templates
  - `requirements.txt` — Python deps
  - `alembic/` — Alembic migrations (configured via `alembic.ini`)
- `frontend/`
  - `src/pages/` — UI views per PRD
  - `src/app/` — routes and WebSocket client
  - `components/` — shared UI
  - `package.json`, `vite.config.ts`
- `AGENTS.md` — contributor conventions

## Prerequisites

- Python 3.11+
- Node.js 20+ and npm
- Postgres 16+ installed locally


## Quick Start (Bash Script)

- One-shot local setup (creates venv, installs deps, ensures DB, runs Alembic, installs frontend):

```bash
make setup
# or directly
./scripts/setup_local.sh
```

- Start both servers after setup:

```bash
./scripts/setup_local.sh --start
# or
make start
```

- Apply migrations later:

```bash
make migrate
```

## No Docker

- docker-compose is removed; this repo runs locally without containers.
- Use the scripts/Makefile above for repeatable setup and runs.

## Troubleshooting: Postgres Role/DB

- If setup fails with `role "quiz" does not exist`, create it manually:

```bash
psql -U postgres -h localhost -p 5432 -c "CREATE ROLE quiz WITH LOGIN PASSWORD 'quiz';"
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE quiz OWNER quiz;"
```

Then re-run `make setup`.

## Postgres Setup

1) Start Postgres locally (via Homebrew, services, etc.).
2) Create a database and user (example):

```bash
psql -U postgres -c "CREATE USER quiz WITH PASSWORD 'quiz';"
psql -U postgres -c "CREATE DATABASE quiz OWNER quiz;"
```

3) Verify connection string (default used by backend):

```
postgresql+psycopg2://quiz:quiz@localhost:5432/quiz
```

## Backend: Run Locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Configure env (adjust as needed)
export DATABASE_URL=postgresql+psycopg2://quiz:quiz@localhost:5432/quiz
export QUIZ_ADMIN_USERNAME=admin
export CORS_ORIGINS=http://localhost:5173

# Apply DB migrations (recommended)
alembic -c alembic.ini upgrade head

# Start API
uvicorn app.main:app --reload --port 8000
```

- API docs: http://localhost:8000/docs
- WebSocket endpoint: `ws://localhost:8000/ws/{roomId}?name=YourName`

## Frontend: Run Locally

```bash
cd frontend
npm install
# Optionally create .env.local with:
# VITE_BACKEND_HTTP=http://localhost:8000
# VITE_BACKEND_WS=ws://localhost:8000
npm run dev
```

- App: http://localhost:5173

## Creating/Loading Quizzes

- Place quiz JSON files in `backend/app/quiz_files/`.
- Admin view lists files. Creating a room loads the quiz into DB and creates a unique session ID so multiple rooms can reuse the same template.
- TRUE_FALSE questions may omit `options`; UI renders TRUE/FALSE.

JSON template (simplified):

```json
{
  "quizId": "your-template-id",
  "title": "Title",
  "description": "...",
  "status": "LOBBY",
  "currentQuestionIndex": 0,
  "questionTimeLimitMillis": 20000,
  "questions": [
    {"questionId":"q1","description":"...","type":"TRUE_FALSE","options":null,"correctAnswer":"TRUE"},
    {"questionId":"q2","description":"...","type":"MULTIPLE_CHOICE","options":["A","B"],"correctAnswer":"A"}
  ]
}
```

## Migrations (Alembic)

- Config: `backend/alembic.ini`
- Upgrade to latest:

```bash
cd backend
source .venv/bin/activate
alembic -c alembic.ini upgrade head
```

- Create a new migration:

```bash
cd backend
source .venv/bin/activate
alembic -c alembic.ini revision -m "describe change"
# Edit the generated file under backend/alembic/versions/
# Then apply:
alembic -c alembic.ini upgrade head
```

## Running the App (Flow)

- Admin: `/admin/create` → select a quiz file → Create room → Lobby shows players → Control to start/pause/next/finish.
- Participants: `/` → enter roomId + unique name → Lobby → Questions → Status → Complete.

## WebSocket Events (overview)

Client → Server:
- `admin:action { action: 'start'|'pause'|'resume'|'next'|'prev'|'finish' }`
- `admin:adjust { name, delta }`
- `admin:countdown { seconds }` — broadcasts to lobby and auto‑starts when done
- `admin:auto_advance { enabled }` — auto‑advance after reveal
- `answer:submit { questionId, submittedAnswer, elapsedMillis }`

Server → Clients:
- `lobby:update { participants }`
- `lobby:countdown { until, seconds }`
- `admin:action { action, quiz: { status, currentQuestionIndex } }`
- `leaderboard:update { entries: [ [name, score], ... ] }`
- `question:reveal { questionId, correctAnswer, stats: { totalAnswers, correctCount }, distribution: { [answer]:count } }`
- `answer:received { name, questionId, submittedAnswer, isCorrect, scoreAwarded }`
- `admin:auto_advance { enabled }`
- `room:closed`

## Scoring & Deadlines

- Score = remaining milliseconds (if correct) else 0.
- Server enforces an accepting window per question; late submissions are ignored.
- After the time limit, server broadcasts the correct answer; optional auto‑advance.

## Deployment (Non‑Docker)

- Backend: run Uvicorn/Gunicorn behind Nginx/Caddy with WebSocket upgrade support. Set env vars for `DATABASE_URL`, `QUIZ_ADMIN_USERNAME`, `CORS_ORIGINS`.
- Frontend: `npm run build` and serve the `dist/` directory from a static host or your reverse proxy.
- Database: managed Postgres instance. Run Alembic migrations on deploy.

## Sample Quiz Files

- `backend/app/quiz_files/sample_company_trivia.json` — General example
- `backend/app/quiz_files/simple_quiz.json` — Simple quiz with 4 easy questions

Enjoy!
