from __future__ import annotations
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from .routers import admin as admin_router
from .routers import participant as participant_router
from .services.quiz_manager import manager
from .db import Base, engine
from .db import SessionLocal
from .models import Quiz, Question, Participant, Answer, QuizStatus
from sqlalchemy.orm import Session
from datetime import datetime
import os
import asyncio

app = FastAPI(title="Realtime Quiz API")

origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def _create_tables():
    Base.metadata.create_all(bind=engine)

app.include_router(admin_router.router)
app.include_router(participant_router.router)

QUIZ_ADMIN_USERNAME = os.getenv("QUIZ_ADMIN_USERNAME", "admin")

@app.websocket("/ws/{roomId}")
async def websocket_endpoint(websocket: WebSocket, roomId: str):
    params = websocket.query_params
    name = params.get("name")
    if not name:
        await websocket.close(code=1008)
        return
    is_admin = name == QUIZ_ADMIN_USERNAME
    ok = await manager.register(roomId, websocket, name, is_admin)
    if not ok:
        await websocket.close(code=1008)
        return
    # Ensure participant record exists for this quiz session
    db: Session = SessionLocal()
    try:
        room = manager.get_room(roomId)
        if room:
            quiz_id = room.quiz_id
            pid = f"{roomId}:{name}"
            from sqlalchemy import select
            if not db.get(Participant, pid):
                db.add(Participant(participantId=pid, quizId=quiz_id, name=name, totalScore=0))
                db.commit()
    finally:
        db.close()
    try:
        while True:
            data = await websocket.receive_json()
            if not isinstance(data, dict):
                continue
            if data.get('type') == 'admin:action' and manager.is_admin(roomId, name):
                await handle_admin_action(roomId, data.get('action'))
                continue
            if data.get('type') == 'admin:countdown' and manager.is_admin(roomId, name):
                try:
                    secs = int(data.get('seconds') or 5)
                except Exception:
                    secs = 5
                await broadcast_countdown(roomId, secs)
                continue
            if data.get('type') == 'admin:adjust' and manager.is_admin(roomId, name):
                target = data.get('name')
                delta = int(data.get('delta') or 0)
                await adjust_score(roomId, target, delta)
                continue
            if data.get('type') == 'admin:auto_advance' and manager.is_admin(roomId, name):
                enabled = bool(data.get('enabled'))
                await set_auto_advance(roomId, enabled)
                continue
            if data.get('type') == 'answer:submit':
                await handle_answer(roomId, name, data)
                continue
            await manager.broadcast(roomId, {'type': 'client:event', 'from': name, **data})
    except WebSocketDisconnect:
        await manager.unregister(roomId, name)


async def handle_admin_action(room_id: str, action: str | None):
    if not action:
        return
    db: Session = SessionLocal()
    try:
        room = manager.get_room(room_id)
        if not room:
            return
        quiz = db.get(Quiz, room.quiz_id)
        if not quiz:
            return
        if action == 'start':
            quiz.status = QuizStatus.IN_PROGRESS
            quiz.startTime = datetime.utcnow()
            quiz.currentQuestionIndex = 0
        elif action == 'pause':
            quiz.status = QuizStatus.PAUSED
        elif action == 'resume':
            quiz.status = QuizStatus.IN_PROGRESS
        elif action == 'next':
            quiz.currentQuestionIndex = max(0, quiz.currentQuestionIndex + 1)
        elif action == 'prev':
            quiz.currentQuestionIndex = max(0, quiz.currentQuestionIndex - 1)
        elif action == 'finish':
            quiz.status = QuizStatus.FINISHED
            quiz.endTime = datetime.utcnow()
        db.commit()
        if action in ('start','resume','next'):
            await schedule_reveal(room_id, quiz)
        if action == 'finish':
            await create_performance_records(room_id)
        await manager.broadcast(room_id, {
            'type': 'admin:action',
            'action': action,
            'quiz': {
                'status': quiz.status.value,
                'currentQuestionIndex': quiz.currentQuestionIndex,
            }
        })
    finally:
        db.close()

async def adjust_score(room_id: str, target_name: str | None, delta: int):
    if not target_name:
        return
    db: Session = SessionLocal()
    try:
        room = manager.get_room(room_id)
        if not room:
            return
        pid = f"{room_id}:{target_name}"
        p = db.get(Participant, pid)
        if not p:
            return
        p.totalScore = int((p.totalScore or 0) + delta)
        db.commit()
        await broadcast_leaderboard(room_id)
    finally:
        db.close()

async def handle_answer(room_id: str, name: str, data: dict):
    question_id = data.get('questionId')
    submitted = data.get('submittedAnswer')
    elapsed = int(data.get('elapsedMillis') or 0)
    if not question_id or submitted is None:
        return
    db: Session = SessionLocal()
    try:
        room = manager.get_room(room_id)
        if not room:
            return
        quiz = db.get(Quiz, room.quiz_id)
        q = db.get(Question, question_id)
        if not quiz or not q:
            return
        pid = f"{room_id}:{name}"
        aid = f"{pid}:{question_id}"
        existing = db.get(Answer, aid)
        if existing:
            return
        remaining = max(0, int((quiz.questionTimeLimitMillis or 0) - elapsed))
        is_correct = str(submitted) == str(q.correctAnswer)
        score = remaining if is_correct else 0
        from datetime import datetime as _dt
        ans = Answer(
            answerId=aid,
            participantId=pid,
            questionId=question_id,
            submittedAnswer=str(submitted),
            isCorrect=is_correct,
            scoreAwarded=score,
            submissionTime=_dt.utcnow(),
        )
        db.add(ans)
        p = db.get(Participant, pid)
        if p:
            p.totalScore = int((p.totalScore or 0) + score)
            p.lastAnswerTime = _dt.utcnow()
        db.commit()
        await broadcast_leaderboard(room_id)
    finally:
        db.close()

async def broadcast_leaderboard(room_id: str):
    db: Session = SessionLocal()
    try:
        room = manager.get_room(room_id)
        if not room:
            return
        names = list(room.connections.keys())
        entries = []
        for n in names:
            pid = f"{room_id}:{n}"
            p = db.get(Participant, pid)
            if p:
                entries.append((n, int(p.totalScore or 0)))
        entries.sort(key=lambda x: x[1], reverse=True)
        await manager.broadcast(room_id, {'type': 'leaderboard:update', 'entries': entries})
    finally:
        db.close()


async def create_performance_records(room_id: str):
    # Create final performance records for each participant in room
    db: Session = SessionLocal()
    try:
        room = manager.get_room(room_id)
        if not room:
            return
        quiz_id = room.quiz_id
        from .models import QuizPerformanceRecord, QuestionPerformanceRecord, Answer as Ans
        # For each connection name, persist performance using existing answers
        for name in list(room.connections.keys()):
            pid = f"{room_id}:{name}"
            perf_id = f"perf:{pid}"
            # Sum score and collect answers
            answers = db.query(Ans).filter(Ans.participantId == pid).all()
            total = sum(a.scoreAwarded or 0 for a in answers)
            qprs = []
            for a in answers:
                qpr = QuestionPerformanceRecord(
                    qprId=f"qpr:{a.answerId}",
                    performanceId=perf_id,
                    questionId=a.questionId,
                    submittedAnswer=a.submittedAnswer,
                    isCorrect=a.isCorrect,
                    scoreAwarded=int(a.scoreAwarded or 0),
                    submissionTime=float(a.submissionTime.timestamp()),
                )
                qprs.append(qpr)
            # Upsert QuizPerformanceRecord
            existing = db.get(QuizPerformanceRecord, perf_id)
            if not existing:
                existing = QuizPerformanceRecord(
                    performanceId=perf_id,
                    quizId=quiz_id,
                    participantID=pid,
                    totalScore=int(total),
                )
                db.add(existing)
            else:
                existing.totalScore = int(total)
            # Save QPRs
            for qpr in qprs:
                if not db.get(QuestionPerformanceRecord, qpr.qprId):
                    db.add(qpr)
        db.commit()
    finally:
        db.close()



async def schedule_reveal(room_id: str, quiz: Quiz):
    room = manager.get_room(room_id)
    if not room:
        return
    task = room.state.get('reveal_task')
    if task:
        try:
            task.cancel()
        except Exception:
            pass
    db: Session = SessionLocal()
    try:
        idx = quiz.currentQuestionIndex
        qs = db.query(Question).filter(Question.quizId == quiz.quizId).order_by(Question.orderIndex.asc()).all()
        q = None
        if qs and 0 <= idx < len(qs):
            q = qs[idx]
        if not q:
            return
        delay = max(0, int((quiz.questionTimeLimitMillis or 0) / 1000))
        async def _reveal():
            try:
                await asyncio.sleep(delay)
                room.state['accepting'] = False
                # compute stats and distribution from DB for this question
                from .models import Answer as Ans
                from sqlalchemy import func
                _db = SessionLocal()
                try:
                    total = _db.query(Ans).filter(Ans.questionId == q.questionId, Ans.participantId.like(f"{room_id}:%")).count()
                    correct = _db.query(Ans).filter(Ans.questionId == q.questionId, Ans.participantId.like(f"{room_id}:%"), Ans.isCorrect == True).count()
                    rows = _db.query(Ans.submittedAnswer, func.count(Ans.answerId)).filter(Ans.questionId == q.questionId, Ans.participantId.like(f"{room_id}:%")).group_by(Ans.submittedAnswer).all()
                    distribution = {str(k): int(v) for (k, v) in rows}
                finally:
                    _db.close()
                await manager.broadcast(room_id, {
                    'type': 'question:reveal',
                    'questionId': q.questionId,
                    'correctAnswer': q.correctAnswer,
                    'stats': { 'totalAnswers': int(total), 'correctCount': int(correct) },
                    'distribution': distribution,
                })
                # auto-advance after short delay if enabled
                if room.state.get('auto_advance'):
                    try:
                        adv = room.state.get('advance_task')
                        if adv:
                            adv.cancel()
                    except Exception:
                        pass
                    async def _advance():
                        try:
                            await asyncio.sleep(2)
                            await handle_admin_action(room_id, 'next')
                        except asyncio.CancelledError:
                            return
                    room.state['advance_task'] = asyncio.create_task(_advance())
            except asyncio.CancelledError:
                return
        room.state['accepting'] = True
        import time as _t
        room.state['accept_until'] = _t.time() + max(0, (quiz.questionTimeLimitMillis or 0)/1000.0)
        room.state['reveal_task'] = asyncio.create_task(_reveal())
    finally:
        db.close()


async def broadcast_countdown(room_id: str, secs: int):
    import time as _t
    until = _t.time() + max(0, int(secs))
    await manager.broadcast(room_id, {'type': 'lobby:countdown', 'until': until, 'seconds': int(secs)})
    task = room.state.get('countdown_task')
    if task:
        try:
            task.cancel()
        except Exception:
            pass
    import asyncio as _a
    async def _go():
        try:
            await _a.sleep(int(secs))
            await handle_admin_action(room_id, 'start')
        except _a.CancelledError:
            return
    room.state['countdown_task'] = _a.create_task(_go())


async def set_auto_advance(room_id: str, enabled: bool):
    room = manager.get_room(room_id)
    if not room:
        return
    room.state['auto_advance'] = bool(enabled)
    await manager.broadcast(room_id, {'type': 'admin:auto_advance', 'enabled': bool(enabled)})
