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

  return (
    <div style={{ padding: 24 }}>
      <h2>Admin Lobby</h2>
      <p>Room: {roomId}</p>
      <h3>Players</h3>
      <ul>{participants.map(p => <li key={p}>{p}</li>)}</ul>
      <div style={{marginTop: 12, display:'flex', alignItems:'center', gap:12}}>
        <label style={{display:'inline-flex', alignItems:'center', gap:6}}><input type='checkbox' checked={autoAdvance} onChange={(e)=> setAutoAdvance(e.target.checked)} /> Auto-advance</label>
        <button onClick={() => { wsRef.current?.send(JSON.stringify({ type: 'admin:auto_advance', enabled: autoAdvance })); wsRef.current?.send(JSON.stringify({ type: 'admin:countdown', seconds: 5 })); }}>Start Quiz</button>
      </div>
      {deadline && (<div style={{marginTop:16, padding: 12, border:'2px solid #333', textAlign:'center'}}><div style={{fontSize: 18, fontWeight: 600}}>Quiz starts in</div><div style={{fontSize: 48, fontWeight: 800, lineHeight: 1}}>{Math.max(0, Math.ceil(remaining))}s</div></div>)}
    </div>
  )
}
