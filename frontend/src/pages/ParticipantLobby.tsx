import React, { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { connect } from '../app/ws'

export default function ParticipantLobby() {
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [participants, setParticipants] = useState<string[]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!roomId || !name) return
    const ws = connect(roomId, name)
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'lobby:update') setParticipants(msg.participants)
      if (msg.type === 'admin:action' && msg.action === 'start') {
        navigate(`/q/${roomId}?name=${encodeURIComponent(name)}`)
      }
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

  return (
    <div style={{ padding: 24 }}>
      <h2>Lobby</h2>
      <p>Room: {roomId}</p>
      <h3>Participants</h3>
      <ul>{participants.map(p => <li key={p}>{p}</li>)}</ul>
    </div>
  )
}
