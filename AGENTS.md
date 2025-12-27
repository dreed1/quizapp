# Agent Working Guide

This repository is structured for Codex CLI agents working on a realtime quiz webapp. Follow these conventions when making changes.

## Scope

These guidelines apply to the entire repository, including `backend/`, `frontend/`, and root-level config.

## Tech Stack

- Frontend: React + TypeScript (Vite)
- Backend: Python (FastAPI + SQLAlchemy)
- Database: Postgres
- Realtime: WebSockets
- Orchestration: Docker Compose

## Coding Conventions

- Keep changes minimal and focused on the task.
- Use TypeScript on the frontend, Pydantic schemas on the backend.
- Prefer async patterns for IO (FastAPI, async SQLAlchemy sessions where used).
- Avoid introducing new dependencies without clear value.
- Keep functions small and composable.
- Don’t add inline comments unless explicitly requested; prefer clear naming.
- Use consistent naming:
  - Files and dirs: `kebab-case` for frontend components, `snake_case` for Python modules.
  - Types/interfaces (TS), classes (Python): `PascalCase`.
  - Variables and functions: `camelCase` (TS), `snake_case` (Python).

## Backend Layout

```
backend/
  app/
    main.py           # FastAPI app, WS endpoints, startup
    db.py             # DB engine/session creation
    models.py         # SQLAlchemy ORM models
    schemas.py        # Pydantic models
    services/
      quiz_manager.py # In-memory rooms/state + scoring
    routers/
      admin.py        # Admin REST endpoints
      participant.py  # Participant REST endpoints
    quiz_files/       # JSON quiz files
  requirements.txt
```

## Frontend Layout

```
frontend/
  src/
    app/
      routes.tsx
      store.ts
      ws.ts          # WebSocket client
    pages/           # Views per PRD
      AdminCreation.tsx
      AdminLobby.tsx
      AdminControl.tsx
      AdminComplete.tsx
      ParticipantLogin.tsx
      ParticipantLobby.tsx
      ParticipantQuestion.tsx
      ParticipantStatus.tsx
      ParticipantComplete.tsx
    components/
      Leaderboard.tsx
      QuestionCard.tsx
    types/
      api.ts
  index.html
  package.json
  vite.config.ts
```

## Data Model (Summary)

Implement models per PRD: Quiz, Question, Participant, Answer, QuizPerformanceRecord, QuestionPerformanceRecord. Quizzes are sourced from `quiz_files` JSON and loaded into DB at room creation.

## Realtime Rules

- Usernames must be unique per room.
- One `admin` (fixed username) controls quiz state.
- Room state changes broadcast over WebSockets to room participants.
- Score = base + time bonus. Time bonus based on ms remaining at answer.

## Testing & Validation

- Use lightweight manual testing via Web UI and WebSocket logs.
- It’s acceptable to auto-create tables on startup in dev.

## Do/Don’t

- Do keep the implementation simple and reliable.
- Don’t change filenames or public contracts unnecessarily.
- Don’t introduce migrations unless required by the task.

## Local Development

Prefer `docker-compose up` to run Postgres, backend, and frontend together. See `README.md` for commands.

