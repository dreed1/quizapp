import React, { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { connect } from '../app/ws'

export default function AdminControl() {
  const { roomId } = useParams()
  const wsRef = useRef<WebSocket | null>(null)
  const [log, setLog] = useState<string[]>([])

  useEffect(() => {
    if (!roomId) return
    const ws = connect(roomId, 'admin')
    ws.onmessage = (ev) => setLog((l) => [...l, ev.data])
    wsRef.current = ws
    return () => ws.close()
  }, [roomId])

  const send = (action: string) => wsRef.current?.send(JSON.stringify({ type: 'admin:action', action }))

  return (
    <div style={{ padding: 24 }}>
      <h2>Admin Control</h2>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => send('start')}>Start</button>
        <button onClick={() => send('pause')}>Pause</button>
        <button onClick={() => send('resume')}>Resume</button>
        <button onClick={() => send('prev')}>Prev</button>
        <button onClick={() => send('next')}>Next</button>
        <button onClick={() => send('finish')}>Finish</button>
      </div>
      <pre style={{ whiteSpace: 'pre-wrap', marginTop: 16 }}>{log.join('\n')}</pre>
    </div>
  )
}
