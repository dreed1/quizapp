import { useStore } from './store'

const HTTP = import.meta.env.VITE_BACKEND_HTTP || 'http://localhost:8000'
const WS = import.meta.env.VITE_BACKEND_WS || 'ws://localhost:8000'

export function connect(roomId: string, name: string) {
  const ws = new WebSocket(`${WS.replace('http', 'ws')}/ws/${roomId}?name=${encodeURIComponent(name)}`)
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'lobby:update') {
        useStore.getState().setStateFromServer({ participants: msg.participants })
      }
      if (msg.type === 'client:event') {
        // handle other events or admin actions
        console.log('event', msg)
      }
    } catch {}
  }
  ws.onopen = () => console.log('ws open')
  ws.onclose = () => console.log('ws closed')
  return ws
}

export async function listQuizzes(): Promise<string[]> {
  const res = await fetch(`${HTTP}/admin/quizzes`)
  return res.json()
}

export async function createRoom(fileName: string, adminName: string): Promise<{roomId: string, quizId: string}> {
  const res = await fetch(`${HTTP}/admin/room?fileName=${encodeURIComponent(fileName)}&adminName=${encodeURIComponent(adminName)}`, { method: 'POST' })
  if (!res.ok) throw new Error('Failed to create room')
  return res.json()
}

export async function getRoomInfo(roomId: string) {
  const res = await fetch(`${HTTP}/admin/room/${roomId}`)
  return res.json()
}
