import React, { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { connect, getRoomInfo } from '../app/ws'

export default function AdminLobby() {
  const { roomId } = useParams()
  const [participants, setParticipants] = useState<string[]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const navigate = useNavigate()
  const [deadline, setDeadline] = useState<number | null>(null)
  const [remaining, setRemaining] = useState<number>(0)
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true)

  useEffect(() => {
    if (!roomId) return
    getRoomInfo(roomId).then((r) => setParticipants(r.participants || []))
    const ws = connect(roomId, 'admin')
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'lobby:update') setParticipants(msg.participants)
      if (msg.type === 'lobby:countdown') setDeadline(msg.until)
      if (msg.type === 'admin:action' && msg.action === 'start') navigate(`/admin/control/${roomId}`)
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId])

  useEffect(() => {
    if (!deadline) return
    const t = setInterval(() => {
      const now = Date.now()/1000
      setRemaining((deadline - now))
      if (now > deadline) clearInterval(t)
    }, 200)
    return () => clearInterval(t)
  }, [deadline])

  // Filter out admin from participants list
  const actualParticipants = participants.filter(p => p !== 'admin')

  return (
    <div className="container" style={{ paddingTop: '3rem', minHeight: '100vh' }}>
      <div className="card animate-fade-in">
        <div className="card-header">
          <h2>Admin Lobby</h2>
          <div className="flex items-center gap-2">
            <span className="badge badge-primary">Room: {roomId}</span>
            <span className="badge">{actualParticipants.length} {actualParticipants.length === 1 ? 'Player' : 'Players'}</span>
          </div>
        </div>

        <div className="mb-6">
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

        <div className="flex items-center gap-4 mt-6" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-neutral-50)', borderRadius: 'var(--radius-lg)' }}>
          <label>
            <input type='checkbox' checked={autoAdvance} onChange={(e)=> setAutoAdvance(e.target.checked)} />
            Auto-advance questions
          </label>
          <button
            className="btn-lg btn-success"
            onClick={() => {
              wsRef.current?.send(JSON.stringify({ type: 'admin:auto_advance', enabled: autoAdvance }));
              wsRef.current?.send(JSON.stringify({ type: 'admin:countdown', seconds: 5 }));
            }}
          >
            Start Quiz
          </button>
        </div>

        {deadline && (
          <div className="countdown-timer mt-6">
            <div className="countdown-label">Quiz starts in</div>
            <div className="countdown-value">{Math.max(0, Math.ceil(remaining))}s</div>
          </div>
        )}
      </div>
    </div>
  )
}
