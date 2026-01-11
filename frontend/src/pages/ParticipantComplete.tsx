import React, { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import Leaderboard from '../components/Leaderboard'
import { connect } from '../app/ws'

type QPR = {
  qprId: string
  questionId: string
  submittedAnswer: string
  isCorrect: boolean
  scoreAwarded: number
  submissionTime: number
}

const getOrdinalSuffix = (num: number) => {
  const j = num % 10
  const k = num % 100
  if (j === 1 && k !== 11) return 'st'
  if (j === 2 && k !== 12) return 'nd'
  if (j === 3 && k !== 13) return 'rd'
  return 'th'
}

export default function ParticipantComplete(){
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [total, setTotal] = useState(0)
  const [qprs, setQprs] = useState<QPR[]>([])
  const [leaderboard, setLeaderboard] = useState<[string, number][]>([])
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    (async () => {
      if (!roomId || !name) return
      const HTTP = (import.meta as any).env.VITE_BACKEND_HTTP || 'http://localhost:8000'
      const res = await fetch(`${HTTP}/participant/performance/${roomId}?name=${encodeURIComponent(name)}`)
      if (!res.ok) return
      const data = await res.json()
      setTotal(data.totalScore || 0)
      setQprs(data.questionPerformanceRecords || [])
    })()
  }, [roomId, name])

  useEffect(() => {
    if (!roomId || !name) return
    const ws = connect(roomId, name)
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'leaderboard:update') {
        setLeaderboard(msg.entries || [])
      }
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

  const userRank = leaderboard.findIndex(([n]) => n === name) + 1

  return (
    <div className="container" style={{ paddingTop: '3rem', paddingBottom: '3rem', minHeight: '100vh' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--space-6)', maxWidth: '1200px', margin: '0 auto' }}>
        <div className="card animate-fade-in">
          <div style={{ textAlign: 'center', marginBottom: 'var(--space-6)' }}>
            <div style={{ fontSize: '4rem', marginBottom: 'var(--space-3)' }}>🎉</div>
            <h2>Quiz Complete!</h2>
            <div style={{
              fontSize: '3rem',
              fontWeight: 'var(--font-extrabold)',
              color: 'var(--color-primary-600)',
              marginTop: 'var(--space-4)'
            }}>
              {total} points
            </div>
            {userRank > 0 && (
              <div style={{
                fontSize: 'var(--text-xl)',
                fontWeight: 'var(--font-semibold)',
                color: 'var(--color-text-secondary)',
                marginTop: 'var(--space-2)'
              }}>
                {userRank === 1 && '🥇 1st Place!'}
                {userRank === 2 && '🥈 2nd Place!'}
                {userRank === 3 && '🥉 3rd Place!'}
                {userRank > 3 && `${userRank}${getOrdinalSuffix(userRank)} Place`}
              </div>
            )}
          </div>

        <div>
          <h3 style={{ marginBottom: 'var(--space-4)' }}>Your Performance</h3>
          {qprs.length === 0 ? (
            <div className="alert" style={{ backgroundColor: 'var(--color-neutral-100)', borderColor: 'var(--color-neutral-300)' }}>
              <p style={{ marginBottom: 0, color: 'var(--color-text-secondary)' }}>No questions answered</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {qprs.map((r, idx) => (
                <div
                  key={r.qprId}
                  className="card"
                  style={{
                    padding: 'var(--space-4)',
                    backgroundColor: r.isCorrect ? 'var(--color-success-50)' : 'var(--color-error-50)',
                    borderLeft: `4px solid ${r.isCorrect ? 'var(--color-success-500)' : 'var(--color-error-500)'}`
                  }}
                >
                  <div className="flex justify-between items-start gap-4" style={{ marginBottom: 'var(--space-2)' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontSize: 'var(--text-sm)',
                        fontWeight: 'var(--font-semibold)',
                        color: 'var(--color-text-secondary)',
                        marginBottom: 'var(--space-1)'
                      }}>
                        Question {idx + 1}
                      </div>
                      <div style={{
                        fontSize: 'var(--text-base)',
                        fontWeight: 'var(--font-medium)',
                        color: 'var(--color-text-primary)',
                        marginBottom: 'var(--space-2)'
                      }}>
                        {r.questionId}
                      </div>
                      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                        Your answer: <span style={{ fontWeight: 'var(--font-semibold)' }}>{r.submittedAnswer}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{
                        fontSize: '2rem',
                        marginBottom: 'var(--space-1)'
                      }}>
                        {r.isCorrect ? '✓' : '✗'}
                      </div>
                      <span className={`badge ${r.isCorrect ? 'badge-success' : 'badge-error'}`}>
                        +{r.scoreAwarded} pts
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

          <div className="alert" style={{
            backgroundColor: 'var(--color-primary-50)',
            borderColor: 'var(--color-primary-200)',
            marginTop: 'var(--space-6)',
            textAlign: 'center'
          }}>
            <p style={{ marginBottom: 0, color: 'var(--color-primary-700)', fontWeight: 'var(--font-medium)' }}>
              Thanks for playing! 🎊
            </p>
          </div>
        </div>

        <div>
          <Leaderboard entries={leaderboard} highlightName={name} />
        </div>
      </div>
    </div>
  )
}
