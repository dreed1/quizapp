# Realtime Quiz App

Full-stack realtime quiz webapp with FastAPI + Postgres backend and React + TypeScript frontend. WebSockets drive live quiz state and scoring.

## Quickstart

- Prereqs: Docker + Docker Compose
- Run: `docker-compose up --build`
- Frontend: http://localhost:5173
- Backend: http://localhost:8000/docs

## Dev Notes

- Quizzes live in `backend/app/quiz_files/*.json`.
- Admin logs in with the reserved username `admin`.
- Usernames are unique per room.



## Migrations

Dev auto-creates tables at startup. For schema changes in shared environments, use Alembic:

- One-time setup already included under `backend/alembic`.
- To run migrations inside the backend container:

```
docker compose exec backend alembic -c alembic.ini upgrade head
```

Example migration included: add `orderIndex` to `questions`.
