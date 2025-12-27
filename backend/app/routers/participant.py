from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import Quiz, Question
import json

router = APIRouter(prefix="/participant", tags=["participant"])

@router.get("/quiz/{quizId}")
def get_quiz(quizId: str, db: Session = Depends(get_db)):
    quiz = db.get(Quiz, quizId)
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    qs = db.query(Question).filter(Question.quizId == quizId).order_by(Question.orderIndex.asc()).all()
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
                "orderIndex": q.orderIndex,
            } for q in qs
        ]
    }

@router.get("/performance/{roomId}")
def performance(roomId: str, name: str, db: Session = Depends(get_db)):
    from ..models import QuizPerformanceRecord, QuestionPerformanceRecord, Answer, Participant
    pid = f"{roomId}:{name}"
    # Determine quizId from a participant record if present, else return basic
    p = db.get(Participant, pid)
    quizId = p.quizId if p else None
    answers = db.query(Answer).filter(Answer.participantId == pid).all()
    total = sum(a.scoreAwarded or 0 for a in answers)
    questions = {q.questionId: q for q in (db.query(Question).filter(Question.quizId == quizId).all() if quizId else [])}
    def _opts(q):
        import json as _json
        return _json.loads(q.options) if q and q.options else None
    qprs = [
        {
            "qprId": f"qpr:{a.answerId}",
            "questionId": a.questionId,
            "question": questions.get(a.questionId).description if questions.get(a.questionId) else None,
            "correctAnswer": questions.get(a.questionId).correctAnswer if questions.get(a.questionId) else None,
            "submittedAnswer": a.submittedAnswer,
            "isCorrect": a.isCorrect,
            "scoreAwarded": int(a.scoreAwarded or 0),
            "submissionTime": float(a.submissionTime.timestamp()),
            "options": _opts(questions.get(a.questionId)),
        } for a in answers
    ]
    return {
        "participantId": pid,
        "totalScore": int(total),
        "questionPerformanceRecords": qprs,
    }
