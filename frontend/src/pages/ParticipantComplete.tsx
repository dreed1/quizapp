import React, { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'

type QPR = {
  qprId: string
  questionId: string
  submittedAnswer: string
  isCorrect: boolean
  scoreAwarded: number
  submissionTime: number
}

export default function ParticipantComplete(){
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [total, setTotal] = useState(0)
  const [qprs, setQprs] = useState<QPR[]>([])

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

  return (
    <div style={{ padding: 24 }}>
      <h2>Quiz Complete</h2>
      <p>Total Score: {total}</p>
      <h3>Questions</h3>
      <ul>
        {qprs.map((r) => (
          <li key={r.qprId}>
            <div><strong>{r.questionId}</strong> — You answered: {r.submittedAnswer} {r.isCorrect ? '✓' : '✗'} (+{r.scoreAwarded})</div>
          </li>
        ))}
      </ul>
    </div>
  )
}
