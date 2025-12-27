import React, { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { connect, getRoomInfo } from '../app/ws'

export default function AdminLobby() {
  const { roomId } = useParams()
  const [participants, setParticipants] = useState<string[]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const navigate = useNavigate()
  const sendCountdown = (secs: number) => wsRef.current?.send(JSON.stringify({ type: 'admin:countdown', seconds: secs }))

  useEffect(() => {
    if (!roomId) return
    getRoomInfo(roomId).then((r) => setParticipants(r.participants || []))
    const ws = connect(roomId, 'admin')
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'lobby:update') setParticipants(msg.participants)
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId])

  return (
    <div style={{ padding: 24 }}>
      <h2>Admin Lobby</h2>
      <p>Room: {roomId}</p>
      <h3>Players</h3>
      <ul>{participants.map(p => <li key={p}>{p}</li>)}</ul>
      <button onClick={() => sendCountdown(5)}>Send 5s Countdown</button>
      <button onClick={() => navigate(`/admin/control/${roomId}`)}>Begin Quiz</button>
    </div>
  )
}
