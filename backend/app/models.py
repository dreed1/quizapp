from __future__ import annotations
from sqlalchemy import Column, String, Integer, Enum, ForeignKey, Boolean, Text, DateTime, Float
from sqlalchemy.orm import relationship, Mapped, mapped_column
from datetime import datetime
from enum import Enum as PyEnum
from .db import Base

class QuizStatus(str, PyEnum):
    LOBBY = "LOBBY"
    IN_PROGRESS = "IN_PROGRESS"
    PAUSED = "PAUSED"
    FINISHED = "FINISHED"

class QuestionType(str, PyEnum):
    TRUE_FALSE = "TRUE_FALSE"
    MULTIPLE_CHOICE = "MULTIPLE_CHOICE"

class Quiz(Base):
    __tablename__ = "quizzes"
    quizId: Mapped[str] = mapped_column(String, primary_key=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    status: Mapped[QuizStatus] = mapped_column(Enum(QuizStatus), default=QuizStatus.LOBBY)
    currentQuestionIndex: Mapped[int] = mapped_column(Integer, default=0)
    startTime: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    endTime: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    questionTimeLimitMillis: Mapped[int] = mapped_column(Integer, default=30000)

    questions: Mapped[list[Question]] = relationship("Question", back_populates="quiz", cascade="all, delete-orphan")
    participants: Mapped[list[Participant]] = relationship("Participant", back_populates="quiz", cascade="all, delete-orphan")

class Question(Base):
    __tablename__ = "questions"
    questionId: Mapped[str] = mapped_column(String, primary_key=True)
    quizId: Mapped[str] = mapped_column(String, ForeignKey("quizzes.quizId", ondelete="CASCADE"))
    description: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[QuestionType] = mapped_column(Enum(QuestionType), nullable=False)
    options: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON-encoded array
    correctAnswer: Mapped[str] = mapped_column(String, nullable=False)
    orderIndex: Mapped[int] = mapped_column(Integer, default=0)

    quiz: Mapped[Quiz] = relationship("Quiz", back_populates="questions")

class Participant(Base):
    __tablename__ = "participants"
    participantId: Mapped[str] = mapped_column(String, primary_key=True)
    quizId: Mapped[str] = mapped_column(String, ForeignKey("quizzes.quizId", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    totalScore: Mapped[int] = mapped_column(Integer, default=0)
    lastAnswerTime: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    quiz: Mapped[Quiz] = relationship("Quiz", back_populates="participants")
    answers: Mapped[list[Answer]] = relationship("Answer", back_populates="participant", cascade="all, delete-orphan")

class Answer(Base):
    __tablename__ = "answers"
    answerId: Mapped[str] = mapped_column(String, primary_key=True)
    participantId: Mapped[str] = mapped_column(String, ForeignKey("participants.participantId", ondelete="CASCADE"))
    questionId: Mapped[str] = mapped_column(String, ForeignKey("questions.questionId", ondelete="CASCADE"))
    submittedAnswer: Mapped[str] = mapped_column(String, nullable=False)
    isCorrect: Mapped[bool] = mapped_column(Boolean, default=False)
    scoreAwarded: Mapped[int] = mapped_column(Integer, default=0)
    submissionTime: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    participant: Mapped[Participant] = relationship("Participant", back_populates="answers")

class QuizPerformanceRecord(Base):
    __tablename__ = "quiz_performance_records"
    performanceId: Mapped[str] = mapped_column(String, primary_key=True)
    quizId: Mapped[str] = mapped_column(String, ForeignKey("quizzes.quizId", ondelete="CASCADE"))
    participantID: Mapped[str] = mapped_column(String, nullable=False)
    totalScore: Mapped[int] = mapped_column(Integer, default=0)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class QuestionPerformanceRecord(Base):
    __tablename__ = "question_performance_records"
    qprId: Mapped[str] = mapped_column(String, primary_key=True)
    performanceId: Mapped[str] = mapped_column(String, ForeignKey("quiz_performance_records.performanceId", ondelete="CASCADE"))
    questionId: Mapped[str] = mapped_column(String, ForeignKey("questions.questionId", ondelete="CASCADE"))
    submittedAnswer: Mapped[str] = mapped_column(String, nullable=False)
    isCorrect: Mapped[bool] = mapped_column(Boolean, default=False)
    scoreAwarded: Mapped[int] = mapped_column(Integer, default=0)
    submissionTime: Mapped[float] = mapped_column(Float, default=0.0)
