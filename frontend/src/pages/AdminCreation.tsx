import React, { useEffect, useState } from 'react'
import { createRoom, listQuizzes } from '../app/ws'
import { useNavigate } from 'react-router-dom'

export default function AdminCreation() {
  const [files, setFiles] = useState<string[]>([])
  const [selected, setSelected] = useState<string>('')
  const navigate = useNavigate()

  useEffect(() => {
    listQuizzes().then(setFiles)
  }, [])

  return (
    <div className="container-sm" style={{ paddingTop: '3rem', minHeight: '100vh' }}>
      <div className="card animate-fade-in">
        <div className="card-header">
          <h2>Create Quiz Room</h2>
          <p style={{ marginBottom: 0 }}>Select a quiz to start a new room</p>
        </div>
        <div className="flex flex-col gap-4">
          <div>
            <label style={{ marginBottom: 'var(--space-2)', display: 'block' }}>
              Select Quiz
            </label>
            <select value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Choose a quiz...</option>
              {files.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <button
            className="btn-lg"
            disabled={!selected}
            onClick={async () => {
              const { roomId } = await createRoom(selected, 'admin')
              navigate(`/admin/lobby/${roomId}`)
            }}
          >
            Create Room
          </button>
        </div>
      </div>
    </div>
  )
}
