import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import '../styles/global.css'
import AdminCreation from '../pages/AdminCreation'
import AdminLobby from '../pages/AdminLobby'
import AdminControl from '../pages/AdminControl'
import AdminComplete from '../pages/AdminComplete'
import ParticipantLogin from '../pages/ParticipantLogin'
import ParticipantLobby from '../pages/ParticipantLobby'
import ParticipantQuestion from '../pages/ParticipantQuestion'
import ParticipantStatus from '../pages/ParticipantStatus'
import ParticipantComplete from '../pages/ParticipantComplete'

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/create" element={<AdminCreation/>} />
        <Route path="/admin/lobby/:roomId" element={<AdminLobby/>} />
        <Route path="/admin/control/:roomId" element={<AdminControl/>} />
        <Route path="/admin/complete/:roomId" element={<AdminComplete/>} />
        <Route path="/" element={<ParticipantLogin/>} />
        <Route path="/lobby/:roomId" element={<ParticipantLobby/>} />
        <Route path="/q/:roomId" element={<ParticipantQuestion/>} />
        <Route path="/status/:roomId" element={<ParticipantStatus/>} />
        <Route path="/complete/:roomId" element={<ParticipantComplete/>} />
        <Route path="*" element={<Navigate to="/"/>} />
      </Routes>
    </BrowserRouter>
  )
}

const root = createRoot(document.getElementById('root')!)
root.render(<AppRoutes/>)
