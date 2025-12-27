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
    <div style={{ padding: 24 }}>
      <h2>Admin: Create Room</h2>
      <div>
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Select a quiz</option>
          {files.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
        <button disabled={!selected} onClick={async () => {
          const { roomId } = await createRoom(selected, 'admin')
          navigate(`/admin/lobby/${roomId}`)
        }}>Create</button>
      </div>
    </div>
  )
}
