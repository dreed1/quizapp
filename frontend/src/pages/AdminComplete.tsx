import React from 'react'
export default function AdminComplete(){
  return (
    <div style={{ padding: 24 }}>
      <h2>Admin Completion</h2>
      <p>Room closed.</p>
      <button onClick={async ()=>{
        try{
          const HTTP = (import.meta as any).env.VITE_BACKEND_HTTP || 'http://localhost:8000';
          const roomId = (location.pathname.split('/').pop()||'');
          await fetch(`${HTTP}/admin/close/${roomId}`, { method: 'POST' });
          alert('Room closed');
        }catch(e){ console.error(e);}
      }}>Close Room</button>
    </div>
  )
}
