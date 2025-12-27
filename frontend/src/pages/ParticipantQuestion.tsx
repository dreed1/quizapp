import React, { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import QuestionCard from '../components/QuestionCard'
import { connect, getRoomInfo } from '../app/ws'

export default function ParticipantQuestion(){
  const { roomId } = useParams()
  const [sp] = useSearchParams()
  const name = sp.get('name') || ''
  const [selected, setSelected] = useState<string | undefined>()
  const [timeLeft, setTimeLeft] = useState<number>(20000)
  const [limit, setLimit] = useState<number>(20000)
  const [question, setQuestion] = useState<{ questionId: string, description: string, options?: string[]; type?: string } | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const navigate = useNavigate()
  const [reveal, setReveal] = useState<{questionId: string, correctAnswer: string} | null>(null)
  const [reveal, setReveal] = useState<{questionId: string, correctAnswer: string} | null>(null)

  useEffect(() => {
    const start = Date.now()
    const t = setInterval(() => setTimeLeft(limit - (Date.now()-start)), 250)
    return () => clearInterval(t)
  }, [limit])

  useEffect(() => {
    (async () => {
      if (!roomId) return
      const info = await getRoomInfo(roomId)
      const res = await fetch(`${(import.meta as any).env.VITE_BACKEND_HTTP || 'http://localhost:8000'}/participant/quiz/${info.quizId}`)
      const data = await res.json()
      const idx = data.quiz.currentQuestionIndex || 0
      setLimit(data.quiz.questionTimeLimitMillis || 20000)
      let q = data.questions[idx]
      if (q && !q.options && q.type === "TRUE_FALSE") {
        q = { ...q, options: ["TRUE","FALSE"] }
      }
      setQuestion(q)
    })()
  }, [roomId])

  useEffect(() => {
    if (!roomId || !name) return
    const ws = connect(roomId, name)
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'admin:action' && (msg.action === 'next' || msg.action === 'finish')) {
        navigate(`/status/${roomId}?name=${encodeURIComponent(name)}`)
      }
      if (msg.type === 'question:reveal') {
        setReveal({ questionId: msg.questionId, correctAnswer: msg.correctAnswer })
        try {
          if (roomId) sessionStorage.setItem(`lastReveal:${roomId}`, JSON.stringify({ questionId: msg.questionId, correctAnswer: msg.correctAnswer }))
        } catch {}
      }
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId, name])

  return (
    <div style={{ padding: 24 }}>
      <h2>Question</h2>
      {question && (
        <QuestionCard prompt={question.description} options={question.options || undefined} selected={selected} onSelect={(opt) => {
            if (selected) return
            setSelected(opt)
            const elapsed = limit - Math.max(0, Math.floor(timeLeft))
            wsRef.current?.send(JSON.stringify({ type: 'answer:submit', questionId: (question as any).questionId, submittedAnswer: opt, elapsedMillis: elapsed }))
          }} timeLeftMs={timeLeft} revealCorrect={!!reveal} correctAnswer={reveal?.correctAnswer} />
      )}
    </div>
  )
}
