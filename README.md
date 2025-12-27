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

