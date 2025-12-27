from __future__ import annotations
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..db import get_db, Base, engine
from ..models import Quiz, Question, QuestionType, QuizStatus
from ..schemas import QuizCreate, QuizOut
from ..services.quiz_manager import manager
import json, os
from uuid import uuid4

router = APIRouter(prefix="/admin", tags=["admin"])

@router.on_event("startup")
def create_tables():
    Base.metadata.create_all(bind=engine)

@router.get("/quizzes", response_model=List[str])
def list_quiz_files():
    root = os.path.join(os.path.dirname(__file__), "..", "quiz_files")
    folder = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "quiz_files"))
    files = [f for f in os.listdir(folder) if f.endswith(".json")]
    return files

@router.post("/room", response_model=dict)
def create_room(fileName: str, adminName: str, db: Session = Depends(get_db)):
    folder = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "quiz_files"))
    path = os.path.join(folder, fileName)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Quiz file not found")
    with open(path, "r") as f:
        payload = json.load(f)
    quiz_in = QuizCreate(**payload)

    session_quiz_id = f"{quiz_in.quizId}:{uuid4().hex[:8]}"

    quiz = Quiz(
        quizId=session_quiz_id,
        title=quiz_in.title,
        description=quiz_in.description,
        status=quiz_in.status,
        currentQuestionIndex=quiz_in.currentQuestionIndex,
        questionTimeLimitMillis=quiz_in.questionTimeLimitMillis,
    )
    db.merge(quiz)
    for idx, q in enumerate(quiz_in.questions):
        db.merge(Question(
            questionId=q.questionId,
            quizId=session_quiz_id,
            description=q.description,
            type=q.type,
            options=json.dumps(q.options) if q.options else None,
            correctAnswer=q.correctAnswer,
            orderIndex=idx,
        ))
    db.commit()

    room_id = manager.create_room(quiz_id=session_quiz_id, admin_name=adminName)
    return {"roomId": room_id, "quizId": session_quiz_id}

@router.post("/control/{roomId}")
async def admin_control(roomId: str, action: str):
    # Broadcast control action to room
    # Actions: start, pause, resume, next, prev, finish
    await manager.broadcast(roomId, {"type": "admin:action", "action": action})
    return {"ok": True}

@router.get("/room/{roomId}")
def get_room_info(roomId: str):
    room = manager.get_room(roomId)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return {"roomId": roomId, "quizId": room.quiz_id, "participants": list(room.connections.keys())}


@router.post("/close/{roomId}")
def close_room(roomId: str):
    room = manager.get_room(roomId)
    if not room:
        return { 'ok': True }
    # cancel tasks
    for key in ['reveal_task','countdown_task','advance_task']:
        t = room.state.get(key)
        if t:
            try:
                t.cancel()
            except Exception:
                pass
    import asyncio
    asyncio.create_task(manager.broadcast(roomId, { 'type': 'room:closed' }))
    # remove room
    manager.rooms.pop(roomId, None)
    return { 'ok': True }
