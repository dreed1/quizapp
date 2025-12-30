import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function ParticipantLogin() {
  const [name, setName] = useState('')
  const [roomId, setRoomId] = useState('')
  const navigate = useNavigate()

  return (
    <div className="container-sm" style={{ paddingTop: '3rem', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="card animate-fade-in" style={{ width: '100%', maxWidth: '450px' }}>
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-6)' }}>
          <div style={{ fontSize: '3rem', marginBottom: 'var(--space-3)' }}>🎯</div>
          <h2>Join Quiz</h2>
          <p style={{ marginBottom: 0 }}>Enter the room code to get started</p>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label style={{ marginBottom: 'var(--space-2)', display: 'block' }}>
              Room Code
            </label>
            <input
              placeholder="Enter room code..."
              value={roomId}
              onChange={e => setRoomId(e.target.value)}
              style={{ textTransform: 'uppercase' }}
            />
          </div>

          <div>
            <label style={{ marginBottom: 'var(--space-2)', display: 'block' }}>
              Your Name
            </label>
            <input
              placeholder="Enter your name..."
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>

          <button
            className="btn-lg"
            disabled={!name || !roomId}
            onClick={() => navigate(`/lobby/${roomId}?name=${encodeURIComponent(name)}`)}
            style={{ marginTop: 'var(--space-2)' }}
          >
            Join Quiz
          </button>
        </div>
      </div>
    </div>
  )
}
