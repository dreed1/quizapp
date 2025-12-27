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
      if (msg.type === 'question:reveal') {
        setLastReveal({ questionId: msg.questionId, correctAnswer: msg.correctAnswer, ...(msg.stats? {stats: msg.stats}: {}), ...(msg.distribution? {distribution: msg.distribution}: {}) })
        try { if (roomId) sessionStorage.setItem(`lastReveal:${roomId}`, JSON.stringify({ questionId: msg.questionId, correctAnswer: msg.correctAnswer })) } catch {}
      }
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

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

  return (
    <div style={{ padding: 24 }}>
      <h2>Status</h2>
      {lastReveal && (
        <div style={{ padding: 12, border: '1px solid #ccc', marginBottom: 12 }}>
          <div><strong>Previous Question:</strong> {lastReveal.description || lastReveal.questionId}</div>
          <div><strong>Correct Answer:</strong> {lastReveal.correctAnswer}</div>
          { (lastReveal as any).stats && <div><strong>Answered Correctly:</strong> {(lastReveal as any).stats.correctCount} / {(lastReveal as any).stats.totalAnswers}</div> }
        </div>
      )}
      <Leaderboard entries={leaderboard} />
    </div>
  )
}
