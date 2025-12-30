import React from 'react'
export default function AdminComplete(){
  return (
    <div className="container-sm" style={{ paddingTop: '3rem', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="card animate-fade-in" style={{ textAlign: 'center', maxWidth: '500px' }}>
        <div style={{ fontSize: '4rem', marginBottom: 'var(--space-4)' }}>🎉</div>
        <h2>Quiz Complete!</h2>
        <p style={{ fontSize: 'var(--text-lg)', marginBottom: 'var(--space-6)' }}>
          The quiz has ended. Thank you for hosting!
        </p>
        <button
          className="btn-lg"
          onClick={async ()=>{
            try{
              const HTTP = (import.meta as any).env.VITE_BACKEND_HTTP || 'http://localhost:8000';
              const roomId = (location.pathname.split('/').pop()||'');
              await fetch(`${HTTP}/admin/close/${roomId}`, { method: 'POST' });
              alert('Room closed successfully');
            }catch(e){
              console.error(e);
              alert('Error closing room');
            }
          }}
        >
          Close Room
        </button>
      </div>
    </div>
  )
}
