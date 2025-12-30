import React, { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { connect } from '../app/ws'

export default function AdminControl() {
  const { roomId } = useParams()
  const wsRef = useRef<WebSocket | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [leaderboard, setLeaderboard] = useState<[string, number][]>([])
  const [responses, setResponses] = useState<{name:string, questionId:string, submittedAnswer:string, isCorrect:boolean, scoreAwarded:number}[]>([])
  const [countdown, setCountdown] = useState<number>(5)
  const [autoAdvance, setAutoAdvance] = useState<boolean>(false)
  const [autoDelay, setAutoDelay] = useState<number>(6)
  const [lastStats, setLastStats] = useState<any>(null)

  useEffect(() => {
    if (!roomId) return
    const ws = connect(roomId, 'admin')
    ws.onmessage = (ev) => {
      setLog((l) => [...l, ev.data])
      try {
        const msg = JSON.parse(ev.data)
        if (msg.type === "leaderboard:update") setLeaderboard(msg.entries || [])
        if (msg.type === "admin:auto_advance") { setAutoAdvance(!!msg.enabled); if (typeof msg.delay === 'number') setAutoDelay(msg.delay) }
        if (msg.type === "question:reveal") setLastStats(msg)
        if (msg.type === "answer:received") setResponses(prev => {
          const rest = prev.filter(r => !(r.name===msg.name && r.questionId===msg.questionId))
          return [...rest, { name: msg.name, questionId: msg.questionId, submittedAnswer: msg.submittedAnswer, isCorrect: !!msg.isCorrect, scoreAwarded: (msg.scoreAwarded||0) }]
        })
      } catch {}
    }
    wsRef.current = ws
    return () => ws.close()
  }, [roomId])

  const send = (action: string) => wsRef.current?.send(JSON.stringify({ type: 'admin:action', action }))
  const adjust = () => {
    const name = prompt('Adjust score for name:')
    const deltaStr = prompt('Delta (e.g., +50 or -25):')
    if (!name || !deltaStr) return
    const delta = parseInt(deltaStr, 10)
    wsRef.current?.send(JSON.stringify({ type: 'admin:adjust', name, delta }))
  }

  return (
    <div style={{ padding: 24 }}>
      <h2>Admin Control</h2>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button onClick={() => send('start')}>Start</button>
        <input style={{width:80}} type="number" value={countdown} onChange={e=>setCountdown(parseInt(e.target.value||'0',10))} />
        <button onClick={() => wsRef.current?.send(JSON.stringify({ type: 'admin:countdown', seconds: countdown }))}>Countdown</button>
        <label style={{display:'inline-flex',alignItems:'center',gap:6}}><input type='checkbox' checked={autoAdvance} onChange={(e)=>{ setAutoAdvance(e.target.checked); wsRef.current?.send(JSON.stringify({ type: 'admin:auto_advance', enabled: e.target.checked, delay: autoDelay }))}}/> Auto-advance</label>
        <button onClick={() => send('pause')}>Pause</button>
        <button onClick={() => send('resume')}>Resume</button>
        <button onClick={() => send('prev')}>Prev</button>
        <button onClick={() => send('next')}>Next</button>
        <button onClick={() => send('finish')}>Finish</button>
        <button onClick={adjust}>Adjust Score</button>
        <span>Delay(s): <input style={{width:60}} type='number' min={0} value={autoDelay} onChange={(e)=>{ const v = parseInt(e.target.value||'0',10); setAutoDelay(v); wsRef.current?.send(JSON.stringify({ type: 'admin:auto_advance', enabled: autoAdvance, delay: v })) }} /></span>
      </div>
      <div style={{display:'flex', gap: 24, marginTop: 16}}><div style={{flex:1}}><h3>Log</h3><pre style={{ whiteSpace: 'pre-wrap'}}>{log.join('\n')}</pre></div><div><h3>Leaderboard</h3><ol>{leaderboard.map(([n,s]) => (<li key={n}>{n}: {s}</li>))}</ol></div></div>
    
      <div style={{marginTop:16}}>
        <h3>Responses (current question)</h3>
        <table border={1} cellPadding={6}>
          <thead><tr><th>Name</th><th>Answer</th><th>Correct</th><th>Points</th></tr></thead>
          <tbody>
            {responses.map(r => (<tr key={r.name}><td>{r.name}</td><td>{r.submittedAnswer}</td><td>{r.isCorrect? 'Yes':'No'}</td><td>{r.scoreAwarded}</td></tr>))}
          </tbody>
        </table>
      </div>
</div>
  )
}
