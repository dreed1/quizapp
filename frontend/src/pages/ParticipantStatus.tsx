import React, { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import Leaderboard from '../components/Leaderboard'
import { connect } from '../app/ws'

export default function ParticipantStatus(){
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [leaderboard, setLeaderboard] = useState<[string, number][]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const navigate = useNavigate()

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
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

  return (
    <div style={{ padding: 24 }}>
      <h2>Status</h2>
      <Leaderboard entries={leaderboard} />
    </div>
  )
}
