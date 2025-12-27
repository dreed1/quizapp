from __future__ import annotations
from pydantic import BaseModel
from typing import List, Optional
from enum import Enum

class QuizStatus(str, Enum):
    LOBBY = "LOBBY"
    IN_PROGRESS = "IN_PROGRESS"
    PAUSED = "PAUSED"
    FINISHED = "FINISHED"

class QuestionType(str, Enum):
    TRUE_FALSE = "TRUE_FALSE"
    MULTIPLE_CHOICE = "MULTIPLE_CHOICE"

class QuestionIn(BaseModel):
    questionId: str
    description: str
    type: QuestionType
    options: Optional[List[str]] = None
    correctAnswer: str

class QuizCreate(BaseModel):
    quizId: str
    title: str
    description: Optional[str] = None
    status: QuizStatus = QuizStatus.LOBBY
    currentQuestionIndex: int = 0
    questions: List[QuestionIn]
    questionTimeLimitMillis: int = 30000

class QuizOut(BaseModel):
    quizId: str
    title: str
    description: Optional[str]
    status: QuizStatus
    currentQuestionIndex: int
    questionTimeLimitMillis: int

class ParticipantLogin(BaseModel):
    name: str

class RoomState(BaseModel):
    quiz: QuizOut
    participants: list[str]
    leaderboard: list[tuple[str, int]]

class AnswerIn(BaseModel):
    questionId: str
    submittedAnswer: str
    elapsedMillis: int
