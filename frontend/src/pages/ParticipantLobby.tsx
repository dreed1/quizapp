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

  return (
    <div style={{ padding: 24 }}>
      <h2>Lobby</h2>
      <p>Room: {roomId}</p>
      <h3>{quizTitle}</h3>
      <p>{quizDesc}</p>
      {deadline && (<div style={{marginTop:16, padding: 12, border:'2px solid #333', textAlign:'center'}}><div style={{fontSize: 18, fontWeight: 600}}>Quiz starts in</div><div style={{fontSize: 48, fontWeight: 800, lineHeight: 1}}>{Math.max(0, Math.ceil(remaining))}s</div></div>)}
      <h3>Participants</h3>
      <ul>{participants.map(p => <li key={p}>{p}</li>)}</ul>
    </div>
  )
}
