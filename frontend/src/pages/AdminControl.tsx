import React, { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { connect } from '../app/ws'

export default function AdminControl() {
  const { roomId } = useParams()
  const wsRef = useRef<WebSocket | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [leaderboard, setLeaderboard] = useState<[string, number][]>([])
  const [responses, setResponses] = useState<{name:string, questionId:string, submittedAnswer:string, isCorrect:boolean, scoreAwarded:number}[]>([])
  const [countdown, setCountdown] = useState<number>(5)
  const [autoAdvance, setAutoAdvance] = useState<boolean>(false)
  const [autoDelay, setAutoDelay] = useState<number>(6)
  const [lastStats, setLastStats] = useState<any>(null)
  const [logExpanded, setLogExpanded] = useState<boolean>(false)
  const [answerCount, setAnswerCount] = useState<{answeredCount: number, totalParticipants: number} | null>(null)

  useEffect(() => {
    if (!roomId) return
    const ws = connect(roomId, 'admin')
    ws.onmessage = (ev) => {
      setLog((l) => [...l, ev.data])
      try {
        const msg = JSON.parse(ev.data)
        if (msg.type === "leaderboard:update") setLeaderboard(msg.entries || [])
        if (msg.type === "admin:auto_advance") { setAutoAdvance(!!msg.enabled); if (typeof msg.delay === 'number') setAutoDelay(msg.delay) }
        if (msg.type === "question:reveal") setLastStats(msg)
        if (msg.type === "answer:received") setResponses(prev => {
          const rest = prev.filter(r => !(r.name===msg.name && r.questionId===msg.questionId))
          return [...rest, { name: msg.name, questionId: msg.questionId, submittedAnswer: msg.submittedAnswer, isCorrect: !!msg.isCorrect, scoreAwarded: (msg.scoreAwarded||0) }]
        })
        if (msg.type === "answer:count") setAnswerCount({ answeredCount: msg.answeredCount, totalParticipants: msg.totalParticipants })
      } catch {}
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId])

  const send = (action: string) => wsRef.current?.send(JSON.stringify({ type: 'admin:action', action }))
  const adjust = () => {
    const name = prompt('Adjust score for name:')
    const deltaStr = prompt('Delta (e.g., +50 or -25):')
    if (!name || !deltaStr) return
    const delta = parseInt(deltaStr, 10)
    wsRef.current?.send(JSON.stringify({ type: 'admin:adjust', name, delta }))
  }

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '2rem', minHeight: '100vh' }}>
      <div className="card animate-fade-in">
        <div className="card-header">
          <h2>Admin Control Panel</h2>
        </div>

        {/* Control Buttons */}
        <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-neutral-50)', marginBottom: 'var(--space-6)' }}>
          <h4 style={{ marginBottom: 'var(--space-3)', fontSize: 'var(--text-base)' }}>Quiz Controls</h4>
          <div className="flex gap-2" style={{ flexWrap: 'wrap', marginBottom: 'var(--space-4)' }}>
            <button className="btn-success" onClick={() => send('start')}>Start</button>
            <button className="btn-secondary" onClick={() => send('pause')}>Pause</button>
            <button className="btn-secondary" onClick={() => send('resume')}>Resume</button>
            <button className="btn-secondary" onClick={() => send('prev')}>Previous</button>
            <button className="btn-secondary" onClick={() => send('next')}>Next</button>
            <button className="btn-error" onClick={() => send('finish')}>Finish</button>
            <button className="btn-secondary" onClick={adjust}>Adjust Score</button>
          </div>

          <div className="flex gap-4 items-center" style={{ flexWrap: 'wrap' }}>
            <div className="flex items-center gap-2">
              <input style={{width:80}} type="number" value={countdown} onChange={e=>setCountdown(parseInt(e.target.value||'0',10))} />
              <button className="btn-sm" onClick={() => wsRef.current?.send(JSON.stringify({ type: 'admin:countdown', seconds: countdown }))}>
                Countdown
              </button>
            </div>

            <label>
              <input type='checkbox' checked={autoAdvance} onChange={(e)=>{ setAutoAdvance(e.target.checked); wsRef.current?.send(JSON.stringify({ type: 'admin:auto_advance', enabled: e.target.checked, delay: autoDelay }))}}/>
              Auto-advance
            </label>

            <div className="flex items-center gap-2">
              <span style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-medium)' }}>Delay (s):</span>
              <input style={{width:70}} type='number' min={0} value={autoDelay} onChange={(e)=>{ const v = parseInt(e.target.value||'0',10); setAutoDelay(v); wsRef.current?.send(JSON.stringify({ type: 'admin:auto_advance', enabled: autoAdvance, delay: v })) }} />
            </div>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-neutral-50)', marginBottom: 'var(--space-6)' }}>
          <h3 style={{ marginBottom: 'var(--space-3)' }}>Leaderboard</h3>
          {leaderboard.length === 0 ? (
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>No scores yet</p>
          ) : (
            <ol style={{ paddingLeft: 'var(--space-5)' }}>
              {leaderboard.map(([n,s], idx) => (
                <li key={n} style={{ marginBottom: 'var(--space-2)', fontSize: 'var(--text-base)' }}>
                  <span style={{ fontWeight: idx < 3 ? 'var(--font-bold)' : 'var(--font-medium)' }}>
                    {n}
                  </span>
                  <span style={{ color: 'var(--color-primary-600)', fontWeight: 'var(--font-semibold)', marginLeft: 'var(--space-2)' }}>
                    {s} pts
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Activity Log - Collapsible */}
        <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-neutral-50)', marginBottom: 'var(--space-6)' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: logExpanded ? 'var(--space-3)' : 0,
              cursor: 'pointer',
              userSelect: 'none'
            }}
            onClick={() => setLogExpanded(!logExpanded)}
          >
            <h3 style={{ marginBottom: 0 }}>Activity Log</h3>
            <button
              className="btn-sm btn-secondary"
              style={{ fontSize: 'var(--text-sm)' }}
            >
              {logExpanded ? '▼ Collapse' : '▶ Expand'}
            </button>
          </div>
          {logExpanded && (
            <div style={{ maxHeight: '400px', overflowY: 'auto', backgroundColor: 'white', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-3)' }}>
              <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{log.join('\n')}</pre>
            </div>
          )}
        </div>

        {/* Responses Table */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
            <h3 style={{ marginBottom: 0 }}>Current Question Responses</h3>
            {answerCount && (
              <div className="badge" style={{
                fontSize: 'var(--text-base)',
                padding: 'var(--space-2) var(--space-4)',
                backgroundColor: answerCount.answeredCount === answerCount.totalParticipants ? 'var(--color-success-100)' : 'var(--color-primary-100)',
                color: answerCount.answeredCount === answerCount.totalParticipants ? 'var(--color-success-700)' : 'var(--color-primary-700)',
                border: `2px solid ${answerCount.answeredCount === answerCount.totalParticipants ? 'var(--color-success-400)' : 'var(--color-primary-400)'}`
              }}>
                {answerCount.answeredCount === answerCount.totalParticipants && '✓ '}
                {answerCount.answeredCount} / {answerCount.totalParticipants} answered
              </div>
            )}
          </div>
          {responses.length === 0 ? (
            <div className="alert" style={{ backgroundColor: 'var(--color-neutral-100)', borderColor: 'var(--color-neutral-300)' }}>
              <p style={{ marginBottom: 0, color: 'var(--color-text-secondary)' }}>No responses yet</p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Answer</th>
                  <th>Correct</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {responses.map(r => (
                  <tr key={r.name}>
                    <td style={{ fontWeight: 'var(--font-medium)' }}>{r.name}</td>
                    <td>{r.submittedAnswer}</td>
                    <td>
                      {r.isCorrect ? (
                        <span className="badge badge-success">Yes</span>
                      ) : (
                        <span className="badge badge-error">No</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 'var(--font-semibold)', color: 'var(--color-primary-600)' }}>
                      +{r.scoreAwarded}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
