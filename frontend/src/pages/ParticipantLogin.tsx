import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function ParticipantLogin() {
  const [name, setName] = useState('')
  const [roomId, setRoomId] = useState('')
  const navigate = useNavigate()

  return (
    <div style={{ padding: 24 }}>
      <h2>Login</h2>
      <input placeholder="Room ID" value={roomId} onChange={e => setRoomId(e.target.value)} />
      <input placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
      <button disabled={!name || !roomId} onClick={() => navigate(`/lobby/${roomId}?name=${encodeURIComponent(name)}`)}>Join</button>
    </div>
  )
}
