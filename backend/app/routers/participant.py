from __future__ import annotations
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..db import get_db
from ..models import Quiz, Question
import json

router = APIRouter(prefix="/participant", tags=["participant"])

@router.get("/quiz/{quizId}")
def get_quiz(quizId: str, db: Session = Depends(get_db)):
    quiz = db.get(Quiz, quizId)
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    qs = db.query(Question).filter(Question.quizId == quizId).all()
    return {
        "quiz": {
            "quizId": quiz.quizId,
            "title": quiz.title,
            "description": quiz.description,
            "status": quiz.status.value,
            "currentQuestionIndex": quiz.currentQuestionIndex,
            "questionTimeLimitMillis": quiz.questionTimeLimitMillis,
        },
        "questions": [
            {
                "questionId": q.questionId,
                "description": q.description,
                "type": q.type.value,
                "options": json.loads(q.options) if q.options else None,
                "correctAnswer": q.correctAnswer,
            } for q in qs
        ]
    }
