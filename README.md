# Realtime Quiz App

Full‑stack realtime quiz webapp built with FastAPI (Python), Postgres, and React + TypeScript. WebSockets power rooms, lobby, and quiz control in real time.

- Backend: FastAPI + SQLAlchemy, WebSockets
- Frontend: React + Vite + TypeScript
- DB: Postgres
- Orchestration: Docker Compose

Reserved admin username: `admin` (configurable via env).

## Repository Layout

- `backend/`
  - `app/`
    - `main.py` — FastAPI app, WebSocket endpoint, quiz control
    - `models.py` — SQLAlchemy ORM models (Quiz, Question, Participant, Answer, QPR models)
    - `routers/` — Admin and Participant REST routes
    - `services/quiz_manager.py` — in‑memory rooms + broadcast
    - `quiz_files/` — JSON quiz templates loaded at room creation
  - `requirements.txt`, `Dockerfile`
- `frontend/`
  - `src/pages/` — views per PRD
  - `src/app/` — routes and WebSocket client
  - `components/` — UI building blocks
  - `package.json`, `vite.config.ts`, `Dockerfile`
- `docker-compose.yml` — runs db, backend, frontend
- `AGENTS.md` — contributor conventions

## Prerequisites

- Docker + Docker Compose
- Optional (local runs): Node 20+, Python 3.11+, Postgres 16+

## Quickstart (Docker Compose)

1) From repo root:

```bash
docker-compose up --build
```

2) Open:
- Frontend: http://localhost:5173
- Backend docs: http://localhost:8000/docs

3) Flow:
- Go to `/admin/create`, pick a quiz JSON, click Create → room created.
- Share roomId with participants; they join from `/` with unique names.
- Admin controls the quiz from `/admin/control/:roomId`.

## Environment Variables

Backend (container):
- `DATABASE_URL` (default inside compose: `postgresql+psycopg2://quiz:quiz@db:5432/quiz`)
- `QUIZ_ADMIN_USERNAME` (default `admin`)
- `CORS_ORIGINS` (default `http://localhost:5173`)

Frontend (container):
- `VITE_BACKEND_HTTP` (default `http://localhost:8000`)
- `VITE_BACKEND_WS` (default `ws://localhost:8000`)

## Database & Migrations (Alembic)

Dev uses auto‑create on startup. For shared/devops environments, use Alembic migrations.

- Alembic config lives in `backend/alembic/` with a sample migration adding `orderIndex` to `questions`.
- Run migrations (inside backend container):

```bash
docker compose exec backend alembic -c alembic.ini upgrade head
```

- Create a new migration (optional; inside backend container):

```bash
docker compose exec backend bash -lc "alembic -c alembic.ini revision -m 'your message'"
# Edit the generated file in backend/alembic/versions/...
# Then apply it:
docker compose exec backend alembic -c alembic.ini upgrade head
```

If you started the stack before `orderIndex` existed, either run the provided migration, or reset the db volume:

```bash
docker compose down
docker volume rm $(docker volume ls -q | grep quizApp_db_data || true)
docker compose up --build
```

## Running Without Docker (advanced)

Backend:
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=postgresql+psycopg2://quiz:quiz@localhost:5432/quiz
export QUIZ_ADMIN_USERNAME=admin
uvicorn app.main:app --reload --port 8000
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

Ensure Postgres is running and DATABASE_URL points to a reachable DB.

## Creating/Loading Quizzes

- Place quiz JSON files in `backend/app/quiz_files/`.
- Admin view lists available files. Creating a room loads the quiz into the DB and creates a unique session ID so multiple rooms can reuse the same file safely.
- JSON schema (simplified):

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

Notes:
- TRUE_FALSE questions may omit `options`; the UI renders TRUE/FALSE automatically.
- `correctAnswer` is compared as a string.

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
- Server opens an accepting window per question and ignores late submissions.
- After the time limit, server broadcasts the correct answer and optional auto‑advances.

## Deployment

Basic docker approach:
- Build images and run behind a reverse proxy (Caddy, Nginx, Traefik).
- Provide a managed Postgres (or run Postgres with backups managed).
- Set env vars (see above), set `CORS_ORIGINS` to your frontend origin, and expose:
  - Backend HTTP and WS (e.g., `https://api.example.com`, `wss://api.example.com`)
  - Frontend static site (e.g., `https://quiz.example.com`)

Example (rough) production commands:
```bash
# Build images
docker build -t quiz-backend:prod ./backend
docker build -t quiz-frontend:prod ./frontend
# Run with your own compose or k8s manifests; ensure DATABASE_URL points to prod DB
```

Considerations:
- Enable HTTPS for WebSocket (WSS) in production.
- Put the backend behind a proxy that supports WebSocket upgrades.
- Configure CORS and `VITE_BACKEND_HTTP` / `VITE_BACKEND_WS` accordingly.
- Run Alembic migrations on deploy.

## Troubleshooting

- Can’t create room: ensure quiz file exists in `backend/app/quiz_files` and backend has read access.
- WebSocket closes immediately: ensure you pass `?name=...` and that the name is unique in the room.
- CORS issues: check `CORS_ORIGINS` on backend and Vite’s `VITE_BACKEND_*` envs on frontend.
- DB schema mismatch: run Alembic migrations or reset the dev volume.

## Sample Quiz Files

- `backend/app/quiz_files/sample_company_trivia.json` — Included example
- `backend/app/quiz_files/simple_quiz.json` — Simple 4‑question quiz (two TRUE/FALSE, two MC)

Enjoy!
