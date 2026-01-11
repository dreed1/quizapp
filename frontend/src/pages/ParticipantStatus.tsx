import React, { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import Leaderboard from '../components/Leaderboard'
import { connect, getRoomInfo } from '../app/ws'

export default function ParticipantStatus(){
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [leaderboard, setLeaderboard] = useState<[string, number][]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const [lastReveal, setLastReveal] = useState<{questionId: string, correctAnswer: string, description?: string} | null>(null)
  const [lastAnswer, setLastAnswer] = useState<{questionId: string, submittedAnswer: string} | null>(null)
  const navigate = useNavigate()
  const [countdown, setCountdown] = useState<{until: number, message: string} | null>(null)
  const [remaining, setRemaining] = useState<number>(0)

  useEffect(() => {
    if (!roomId || !name) return
    const ws = connect(roomId, name)
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'admin:action' && msg.action === 'next') {
        navigate(`/q/${roomId}?name=${encodeURIComponent(name)}`)
      }
      if (msg.type === 'admin:action' && msg.action === 'finish') {
        navigate(`/complete/${roomId}?name=${encodeURIComponent(name)}`)
      }
      if (msg.type === 'leaderboard:update') {
        setLeaderboard(msg.entries || [])
      }
      if (msg.type === 'question:reveal') {
        setLastReveal({ questionId: msg.questionId, correctAnswer: msg.correctAnswer, ...(msg.stats? {stats: msg.stats}: {}), ...(msg.distribution? {distribution: msg.distribution}: {}) })
        try { if (roomId) sessionStorage.setItem(`lastReveal:${roomId}`, JSON.stringify({ questionId: msg.questionId, correctAnswer: msg.correctAnswer })) } catch {}
      }
      if (msg.type === 'status:countdown') {
        setCountdown({ until: msg.until, message: msg.message })
      }
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

  useEffect(() => {
    if (!countdown) return
    const t = setInterval(() => {
      const now = Date.now() / 1000
      setRemaining(countdown.until - now)
      if (now > countdown.until) clearInterval(t)
    }, 100)
    return () => clearInterval(t)
  }, [countdown])

  useEffect(() => {
    // Load last reveal from storage and enrich with description
    (async () => {
      if (!roomId) return
      try {
        const raw = sessionStorage.getItem(`lastReveal:${roomId}`)
        if (!raw) return
        const lr = JSON.parse(raw)
        const info = await getRoomInfo(roomId)
        const HTTP = (import.meta as any).env.VITE_BACKEND_HTTP || 'http://localhost:8000'
        const res = await fetch(`${HTTP}/participant/quiz/${info.quizId}`)
        const data = await res.json()
        const q = (data.questions || []).find((x: any) => x.questionId === lr.questionId)
        setLastReveal({ ...lr, description: q?.description })
      } catch {}
    })()
  }, [roomId])

  useEffect(() => {
    // Load last answer from storage
    if (!roomId) return
    try {
      const raw = sessionStorage.getItem(`lastAnswer:${roomId}`)
      if (!raw) return
      const la = JSON.parse(raw)
      setLastAnswer(la)
    } catch {}
  }, [roomId])

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '2rem', minHeight: '100vh' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)' }}>
        <div>
          <div className="card animate-fade-in">
            <div className="card-header">
              <h2>Waiting for Next Question</h2>
              <p style={{ marginBottom: 0 }}>The host will advance to the next question shortly</p>
            </div>

            {lastReveal && (
              <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-neutral-50)' }}>
                <h3 style={{ fontSize: 'var(--text-lg)', marginBottom: 'var(--space-3)' }}>Previous Question</h3>
                <div style={{ marginBottom: 'var(--space-3)' }}>
                  <div style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-medium)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-1)' }}>
                    Question
                  </div>
                  <div style={{ fontSize: 'var(--text-base)', color: 'var(--color-text-primary)' }}>
                    {lastReveal.description || lastReveal.questionId}
                  </div>
                </div>
                {lastAnswer && lastAnswer.questionId === lastReveal.questionId && (
                  <div style={{ marginBottom: 'var(--space-3)' }}>
                    <div style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-medium)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-1)' }}>
                      Your Answer
                    </div>
                    <div style={{
                      fontSize: 'var(--text-lg)',
                      fontWeight: 'var(--font-bold)',
                      color: lastAnswer.submittedAnswer === lastReveal.correctAnswer ? 'var(--color-success-600)' : 'var(--color-error-600)'
                    }}>
                      {lastAnswer.submittedAnswer}
                      {lastAnswer.submittedAnswer === lastReveal.correctAnswer ? ' ✓' : ' ✗'}
                    </div>
                  </div>
                )}
                <div style={{ marginBottom: (lastReveal as any).stats ? 'var(--space-3)' : 0 }}>
                  <div style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-medium)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-1)' }}>
                    Correct Answer
                  </div>
                  <div style={{ fontSize: 'var(--text-lg)', fontWeight: 'var(--font-bold)', color: 'var(--color-success-600)' }}>
                    {lastReveal.correctAnswer}
                  </div>
                </div>
                {(lastReveal as any).stats && (
                  <div className="alert alert-success">
                    <div style={{ fontSize: 'var(--text-sm)' }}>
                      <strong>{(lastReveal as any).stats.correctCount}</strong> out of <strong>{(lastReveal as any).stats.totalAnswers}</strong> players answered correctly
                    </div>
                  </div>
                )}
              </div>
            )}

            {countdown && remaining > 0 ? (
              <div className="countdown-timer mt-4">
                <div className="countdown-label">{countdown.message} in</div>
                <div className="countdown-value">{Math.max(0, Math.ceil(remaining))}s</div>
              </div>
            ) : (
              <div className="alert" style={{ backgroundColor: 'var(--color-primary-50)', borderColor: 'var(--color-primary-200)', marginTop: 'var(--space-4)' }}>
                <p style={{ marginBottom: 0, color: 'var(--color-primary-700)', fontWeight: 'var(--font-medium)' }}>
                  ⏳ Waiting for the next question...
                </p>
              </div>
            )}
          </div>
        </div>

        <div>
          <Leaderboard entries={leaderboard} />
        </div>
      </div>
    </div>
  )
}
