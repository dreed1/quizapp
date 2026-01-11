import React, { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { connect, getRoomInfo } from '../app/ws'

export default function ParticipantLobby() {
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [participants, setParticipants] = useState<string[]>([])
  const [quizTitle, setQuizTitle] = useState<string>('')
  const [quizDesc, setQuizDesc] = useState<string>('')
  const [deadline, setDeadline] = useState<number | null>(null)
  const [remaining, setRemaining] = useState<number>(0)
  const wsRef = useRef<WebSocket | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!roomId || !name) return
    const ws = connect(roomId, name)
    // fetch quiz meta
    getRoomInfo(roomId).then(async (r) => {
      try {
        const HTTP = (import.meta as any).env.VITE_BACKEND_HTTP || "http://localhost:8000"
        const res = await fetch(`${HTTP}/participant/quiz/${r.quizId}`)
        const data = await res.json()
        setQuizTitle(data.quiz.title)
        setQuizDesc(data.quiz.description || "")
      } catch {}
    })
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'lobby:update') setParticipants(msg.participants)
      if (msg.type === 'lobby:countdown') {
        setDeadline(msg.until)
      }
      if (msg.type === 'admin:action' && msg.action === 'start') {
        navigate(`/q/${roomId}?name=${encodeURIComponent(name)}`)
      }
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

  useEffect(() => {
    if (!deadline) return
    const t = setInterval(() => {
      const now = Date.now()/1000
      setRemaining((deadline - now))
      if (now > deadline) clearInterval(t)
    }, 500)
    return () => clearInterval(t)
  }, [deadline])

  // Filter out admin from participants list
  const actualParticipants = participants.filter(p => p !== 'admin')

  return (
    <div className="container" style={{ paddingTop: '3rem', minHeight: '100vh' }}>
      <div className="card animate-fade-in">
        <div className="card-header">
          <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: 'var(--space-4)' }}>
            <div>
              <h2>{quizTitle || 'Quiz Lobby'}</h2>
              {quizDesc && <p style={{ marginBottom: 0 }}>{quizDesc}</p>}
            </div>
            <div className="flex items-center gap-2">
              <span className="badge badge-primary">Room: {roomId}</span>
              <span className="badge">{actualParticipants.length} {actualParticipants.length === 1 ? 'Player' : 'Players'}</span>
            </div>
          </div>
        </div>

        {deadline && (
          <div className="countdown-timer mb-6">
            <div className="countdown-label">Quiz starts in</div>
            <div className="countdown-value">{Math.max(0, Math.ceil(remaining))}s</div>
          </div>
        )}

        <div>
          <h3>Participants</h3>
          {actualParticipants.length === 0 ? (
            <div className="alert" style={{ backgroundColor: 'var(--color-neutral-100)', borderColor: 'var(--color-neutral-300)' }}>
              <p style={{ marginBottom: 0, color: 'var(--color-text-secondary)' }}>Waiting for players to join...</p>
            </div>
          ) : (
            <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 'var(--space-2)', paddingLeft: 0, listStyle: 'none' }}>
              {actualParticipants.map(p => (
                <li key={p} className="card" style={{ padding: 'var(--space-3)', marginBottom: 0 }}>
                  <span style={{ fontWeight: 'var(--font-medium)' }}>{p}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!deadline && (
          <div className="alert" style={{ backgroundColor: 'var(--color-primary-50)', borderColor: 'var(--color-primary-200)', marginTop: 'var(--space-6)' }}>
            <p style={{ marginBottom: 0, color: 'var(--color-primary-700)', fontWeight: 'var(--font-medium)' }}>
              Waiting for the host to start the quiz...
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
