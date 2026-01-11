import React, { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import QuestionCard from '../components/QuestionCard'
import Leaderboard from '../components/Leaderboard'
import { connect, getRoomInfo } from '../app/ws'

export default function ParticipantQuestion(){
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [selected, setSelected] = useState<string | undefined>()
  const [timeLeft, setTimeLeft] = useState<number>(20000)
  const [limit, setLimit] = useState<number>(20000)
  const [question, setQuestion] = useState<{ questionId: string, description: string, options?: string[]; type?: string } | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const [leaderboard, setLeaderboard] = useState<[string, number][]>([])
  const [lastAck, setLastAck] = useState<{isCorrect:boolean, score:number} | null>(null)
  const navigate = useNavigate()
  const [reveal, setReveal] = useState<{questionId: string, correctAnswer: string} | null>(null)
  const [answerCount, setAnswerCount] = useState<{answeredCount: number, totalParticipants: number} | null>(null)

  useEffect(() => {
    const start = Date.now()
    const t = setInterval(() => setTimeLeft(limit - (Date.now()-start)), 250)
    return () => clearInterval(t)
  }, [limit])

  useEffect(() => {
    (async () => {
      if (!roomId) return
      const info = await getRoomInfo(roomId)
      const res = await fetch(`${(import.meta as any).env.VITE_BACKEND_HTTP || 'http://localhost:8000'}/participant/quiz/${info.quizId}`)
      const data = await res.json()
      const idx = data.quiz.currentQuestionIndex || 0
      setLimit(data.quiz.questionTimeLimitMillis || 20000)
      let q = data.questions[idx]
      if (q && !q.options && q.type === "TRUE_FALSE") {
        q = { ...q, options: ["TRUE","FALSE"] }
      }
      setQuestion(q)
    })()
  }, [roomId])

  useEffect(() => {
    if (!roomId || !name) return
    const ws = connect(roomId, name)
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'leaderboard:update') setLeaderboard(msg.entries || [])
      if (msg.type === 'answer:received' && msg.name === name) setLastAck({ isCorrect: !!msg.isCorrect, score: (msg.scoreAwarded||0) })
      if (msg.type === 'answer:count') setAnswerCount({ answeredCount: msg.answeredCount, totalParticipants: msg.totalParticipants })
      if (msg.type === 'question:reveal') {
        setReveal({ questionId: msg.questionId, correctAnswer: msg.correctAnswer })
        try {
          if (roomId) sessionStorage.setItem(`lastReveal:${roomId}`, JSON.stringify({ questionId: msg.questionId, correctAnswer: msg.correctAnswer }))
        } catch {}
        // Move to status so we are listening for the upcoming 'next'
        navigate(`/status/${roomId}?name=${encodeURIComponent(name)}`)
      }
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '2rem', minHeight: '100vh' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)' }}>
        <div>
          {question && (
            <QuestionCard
              prompt={question.description}
              options={question.options || undefined}
              selected={selected}
              onSelect={(opt) => {
                if (selected) return
                setSelected(opt)
                const elapsed = limit - Math.max(0, Math.floor(timeLeft))
                // Store the participant's answer in sessionStorage
                try {
                  if (roomId) sessionStorage.setItem(`lastAnswer:${roomId}`, JSON.stringify({ questionId: (question as any).questionId, submittedAnswer: opt }))
                } catch {}
                wsRef.current?.send(JSON.stringify({ type: 'answer:submit', questionId: (question as any).questionId, submittedAnswer: opt, elapsedMillis: elapsed }))
              }}
              timeLeftMs={timeLeft}
              revealCorrect={!!reveal}
              correctAnswer={reveal?.correctAnswer}
            />
          )}

          {answerCount && !reveal && (
            <div className="card animate-fade-in" style={{ marginTop: 'var(--space-4)', padding: 'var(--space-3)', backgroundColor: 'var(--color-neutral-50)', textAlign: 'center' }}>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-medium)', color: 'var(--color-text-secondary)' }}>
                <span style={{
                  fontSize: 'var(--text-lg)',
                  fontWeight: 'var(--font-bold)',
                  color: answerCount.answeredCount === answerCount.totalParticipants ? 'var(--color-success-600)' : 'var(--color-primary-600)'
                }}>
                  {answerCount.answeredCount}
                </span>
                <span style={{ margin: '0 var(--space-1)' }}>/</span>
                <span style={{ fontSize: 'var(--text-base)', fontWeight: 'var(--font-semibold)' }}>
                  {answerCount.totalParticipants}
                </span>
                <span style={{ marginLeft: 'var(--space-2)' }}>participants have answered</span>
                {answerCount.answeredCount === answerCount.totalParticipants && (
                  <span style={{ marginLeft: 'var(--space-2)' }}>✓</span>
                )}
              </div>
            </div>
          )}

          {reveal && (
            <div className="card animate-fade-in" style={{ marginTop: 'var(--space-4)', padding: 'var(--space-4)' }}>
              {lastAck ? (
                <div className={`alert ${lastAck.isCorrect ? 'alert-success' : 'alert-error'}`}>
                  <div style={{ fontSize: 'var(--text-lg)', fontWeight: 'var(--font-bold)', marginBottom: 'var(--space-1)' }}>
                    {lastAck.isCorrect ? '🎉 Correct!' : '❌ Incorrect'}
                  </div>
                  {lastAck.isCorrect && (
                    <div style={{ fontSize: 'var(--text-base)' }}>
                      You earned <strong>+{lastAck.score} points</strong>
                    </div>
                  )}
                </div>
              ) : (
                <div className="alert" style={{ backgroundColor: 'var(--color-neutral-100)', borderColor: 'var(--color-neutral-300)' }}>
                  <div style={{ fontWeight: 'var(--font-semibold)', marginBottom: 'var(--space-1)' }}>
                    Correct answer: <span style={{ color: 'var(--color-success-600)' }}>{reveal.correctAnswer}</span>
                  </div>
                  {selected && (
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                      {selected === reveal.correctAnswer ? '✓ You were correct!' : '✗ You were not correct.'}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <Leaderboard entries={leaderboard} />
        </div>
      </div>
    </div>
  )
}
