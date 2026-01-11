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
    # Send current leaderboard to newly connected/reconnected participant
    # This ensures they have the latest scores when navigating between pages
    if not is_admin:
        await broadcast_leaderboard(roomId)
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
                delay = data.get('delay')
                if delay is not None:
                    room = manager.get_room(roomId)
                    if room:
                        try:
                            room.state['auto_advance_delay'] = int(delay)
                        except Exception:
                            pass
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
            print(f"[ERROR] handle_admin_action: Room {room_id} not found")
            return
        quiz = db.get(Quiz, room.quiz_id)
        if not quiz:
            print(f"[ERROR] handle_admin_action: Quiz {room.quiz_id} not found")
            return

        print(f"[INFO] Admin action '{action}' for room {room_id}")

        # cancel any pending auto-advance/reveal on manual admin actions
        if action in ('next','prev','pause','finish'):
            t = room.state.get('advance_task')
            if t:
                try:
                    t.cancel()
                except Exception:
                    pass
            t2 = room.state.get('reveal_task')
            if t2 and action in ('next','prev','finish'):
                try:
                    t2.cancel()
                except Exception:
                    pass
        if action == 'start':
            quiz.status = QuizStatus.IN_PROGRESS
            quiz.startTime = datetime.utcnow()
            quiz.currentQuestionIndex = 0
        elif action == 'pause':
            quiz.status = QuizStatus.PAUSED
        elif action == 'resume':
            quiz.status = QuizStatus.IN_PROGRESS
        elif action == 'next':
            # advance to next question if any; else mark finished
            from sqlalchemy import func
            total = db.query(func.count(Question.questionId)).filter(Question.quizId == quiz.quizId).scalar() or 0
            if quiz.currentQuestionIndex + 1 < int(total):
                quiz.currentQuestionIndex = max(0, quiz.currentQuestionIndex + 1)
            else:
                quiz.status = QuizStatus.FINISHED
                quiz.endTime = datetime.utcnow()
        elif action == 'prev':
            quiz.currentQuestionIndex = max(0, quiz.currentQuestionIndex - 1)
        elif action == 'finish':
            quiz.status = QuizStatus.FINISHED
            quiz.endTime = datetime.utcnow()
        db.commit()
        print(f"[INFO] Quiz status updated: {quiz.status.value}, question index: {quiz.currentQuestionIndex}")

        # Broadcast leaderboard before other messages so participants receive it before navigating
        if action in ('start', 'next'):
            await broadcast_leaderboard(room_id)
        # schedule next reveal if continuing
        if action in ('start','resume','next') and quiz.status != QuizStatus.FINISHED:
            await schedule_reveal(room_id, quiz.quizId, quiz.currentQuestionIndex, quiz.questionTimeLimitMillis or 20000)
            print(f"[INFO] Scheduled reveal for question {quiz.currentQuestionIndex}")
        # finalize if finished (either explicit finish or exhausted questions)
        if action == 'finish' or quiz.status == QuizStatus.FINISHED:
            await create_performance_records(room_id)
        await manager.broadcast(room_id, {
            'type': 'admin:action',
            'action': ('finish' if quiz.status == QuizStatus.FINISHED else action),
            'quiz': {
                'status': quiz.status.value,
                'currentQuestionIndex': quiz.currentQuestionIndex,
            }
        })
        print(f"[INFO] Broadcast admin:action '{action}' to room {room_id}")
    except Exception as e:
        print(f"[ERROR] handle_admin_action failed: {e}")
        import traceback
        traceback.print_exc()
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
        # reject if not accepting answers for this question
        import time as _t
        if not room.state.get('accepting') or _t.time() > float(room.state.get('accept_until') or 0):
            return
        existing = db.get(Answer, aid)
        remaining = max(0, int((quiz.questionTimeLimitMillis or 0) - elapsed))
        is_correct = str(submitted) == str(q.correctAnswer)
        score = remaining if is_correct else 0
        from datetime import datetime as _dt
        if existing:
            # update answer (allow changing before reveal)
            prev = int(existing.scoreAwarded or 0)
            existing.submittedAnswer = str(submitted)
            existing.isCorrect = is_correct
            existing.scoreAwarded = score
            existing.submissionTime = _dt.utcnow()
            delta = score - prev
        else:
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
            delta = score
        p = db.get(Participant, pid)
        if p:
            p.totalScore = int((p.totalScore or 0) + delta)
            p.lastAnswerTime = _dt.utcnow()
        db.commit()
        # broadcast ack
        await manager.broadcast(room_id, {
            'type': 'answer:received',
            'name': name,
            'questionId': question_id,
            'submittedAnswer': str(submitted),
            'isCorrect': bool(is_correct),
            'scoreAwarded': int(score),
        })
        await broadcast_leaderboard(room_id)

        # Broadcast answer count for current question
        await broadcast_answer_count(room_id, question_id)

        # If all non-admin participants have answered this question, trigger early reveal
        room = manager.get_room(room_id)
        if room and room.state.get('accepting'):
            names = [n for n, c in room.connections.items() if not c.is_admin]
            from .models import Answer as Ans
            count = db.query(Ans).filter(Ans.questionId == question_id, Ans.participantId.in_([f"{room_id}:{n}" for n in names])).count()
            if count >= len(names) and len(names) > 0:
                await trigger_reveal_now(room_id, question_id)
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
            # Skip admin from leaderboard
            if n == 'admin':
                continue
            pid = f"{room_id}:{n}"
            p = db.get(Participant, pid)
            if p:
                entries.append((n, int(p.totalScore or 0)))
        entries.sort(key=lambda x: x[1], reverse=True)
        await manager.broadcast(room_id, {'type': 'leaderboard:update', 'entries': entries})
    finally:
        db.close()


async def broadcast_answer_count(room_id: str, question_id: str):
    db: Session = SessionLocal()
    try:
        room = manager.get_room(room_id)
        if not room:
            return
        # Count non-admin participants
        non_admin_names = [n for n, c in room.connections.items() if not c.is_admin]
        total_participants = len(non_admin_names)

        # Count how many have answered this question
        from .models import Answer as Ans
        answered_count = db.query(Ans).filter(
            Ans.questionId == question_id,
            Ans.participantId.in_([f"{room_id}:{n}" for n in non_admin_names])
        ).count()

        await manager.broadcast(room_id, {
            'type': 'answer:count',
            'questionId': question_id,
            'answeredCount': int(answered_count),
            'totalParticipants': int(total_participants)
        })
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
            # Skip admin
            if name == 'admin':
                continue

            pid = f"{room_id}:{name}"
            perf_id = f"perf:{pid}"
            # Sum score and collect answers
            answers = db.query(Ans).filter(Ans.participantId == pid).all()
            total = sum(a.scoreAwarded or 0 for a in answers)

            # Upsert QuizPerformanceRecord first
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

            # Flush to ensure QuizPerformanceRecord exists before creating QPRs
            db.flush()

            # Now create question performance records
            for a in answers:
                qpr_id = f"qpr:{a.answerId}"
                if not db.get(QuestionPerformanceRecord, qpr_id):
                    qpr = QuestionPerformanceRecord(
                        qprId=qpr_id,
                        performanceId=perf_id,
                        questionId=a.questionId,
                        submittedAnswer=a.submittedAnswer,
                        isCorrect=a.isCorrect,
                        scoreAwarded=int(a.scoreAwarded or 0),
                        submissionTime=float(a.submissionTime.timestamp()),
                    )
                    db.add(qpr)

        db.commit()
    except Exception as e:
        print(f"[ERROR] create_performance_records failed: {e}")
        import traceback
        traceback.print_exc()
        db.rollback()
    finally:
        db.close()



async def schedule_reveal(room_id: str, quiz_id: str, question_index: int, time_limit_ms: int):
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
        qs = db.query(Question).filter(Question.quizId == quiz_id).order_by(Question.orderIndex.asc()).all()
        q = None
        if qs and 0 <= question_index < len(qs):
            q = qs[question_index]
        if not q:
            return
        delay = max(0, int(time_limit_ms / 1000))
        async def _reveal():
            try:
                await asyncio.sleep(delay)
                await trigger_reveal_now(room_id, q.questionId)
            except asyncio.CancelledError:
                return
        room.state['accepting'] = True
        import time as _t
        room.state['accept_until'] = _t.time() + max(0, time_limit_ms/1000.0)
        room.state['reveal_task'] = asyncio.create_task(_reveal())
        # Broadcast initial answer count when question starts
        await broadcast_answer_count(room_id, q.questionId)
    finally:
        db.close()


async def broadcast_countdown(room_id: str, secs: int):
    import time as _t
    until = _t.time() + max(0, int(secs))
    print(f"[INFO] Starting countdown for room {room_id}: {secs} seconds")
    await manager.broadcast(room_id, {'type': 'lobby:countdown', 'until': until, 'seconds': int(secs)})
    room = manager.get_room(room_id)
    if not room:
        print(f"[ERROR] broadcast_countdown: Room {room_id} not found")
        return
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
            print(f"[INFO] Countdown complete for room {room_id}, triggering start")
            await handle_admin_action(room_id, 'start')
        except _a.CancelledError:
            print(f"[INFO] Countdown cancelled for room {room_id}")
            return
        except Exception as e:
            print(f"[ERROR] Countdown task failed: {e}")
            import traceback
            traceback.print_exc()
    room.state['countdown_task'] = _a.create_task(_go())


async def set_auto_advance(room_id: str, enabled: bool):
    room = manager.get_room(room_id)
    if not room:
        return
    room.state['auto_advance'] = bool(enabled)
    if 'auto_advance_delay' not in room.state:
        room.state['auto_advance_delay'] = 6
    await manager.broadcast(room_id, {'type': 'admin:auto_advance', 'enabled': bool(enabled), 'delay': int(room.state['auto_advance_delay'])})



async def trigger_reveal_now(room_id: str, question_id: str):
    room = manager.get_room(room_id)
    if not room:
        return
    # stop accepting answers immediately
    room.state['accepting'] = False
    from .models import Answer as Ans, Question as Q, Quiz as QuizModel
    from sqlalchemy import func
    _db = SessionLocal()
    is_last_question = False
    try:
        q = _db.get(Q, question_id)
        total = _db.query(Ans).filter(Ans.questionId == question_id, Ans.participantId.like(f"{room_id}:%")).count()
        correct = _db.query(Ans).filter(Ans.questionId == question_id, Ans.participantId.like(f"{room_id}:%"), Ans.isCorrect == True).count()
        rows = _db.query(Ans.submittedAnswer, func.count(Ans.answerId)).filter(Ans.questionId == question_id, Ans.participantId.like(f"{room_id}:%")).group_by(Ans.submittedAnswer).all()
        distribution = {str(k): int(v) for (k, v) in rows}

        # Check if this is the last question
        quiz = _db.get(QuizModel, room.quiz_id)
        if quiz:
            total_questions = _db.query(func.count(Q.questionId)).filter(Q.quizId == quiz.quizId).scalar() or 0
            is_last_question = (quiz.currentQuestionIndex + 1) >= total_questions

        await manager.broadcast(room_id, {
            'type': 'question:reveal',
            'questionId': question_id,
            'correctAnswer': q.correctAnswer if q else None,
            'stats': { 'totalAnswers': int(total), 'correctCount': int(correct) },
            'distribution': distribution,
        })
    finally:
        _db.close()

    # If this is the last question, always advance to finish after delay
    # Otherwise, only auto-advance if enabled
    if is_last_question or room.state.get('auto_advance'):
        delay = int(room.state.get('auto_advance_delay') or 6)
        try:
            adv = room.state.get('advance_task')
            if adv:
                adv.cancel()
        except Exception:
            pass

        # Broadcast countdown for next question
        import time as _t
        until = _t.time() + delay
        await manager.broadcast(room_id, {
            'type': 'status:countdown',
            'until': until,
            'seconds': delay,
            'message': 'Quiz complete!' if is_last_question else 'Next question'
        })

        async def _advance():
            try:
                await asyncio.sleep(max(0, delay))
                await handle_admin_action(room_id, 'next')
            except asyncio.CancelledError:
                return
        room.state['advance_task'] = asyncio.create_task(_advance())
