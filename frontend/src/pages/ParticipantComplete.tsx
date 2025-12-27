import React from 'react'
import Leaderboard from '../components/Leaderboard'

export default function ParticipantComplete(){
  return (
    <div style={{ padding: 24 }}>
      <h2>Quiz Complete</h2>
      <p>Summary coming soon.</p>
      <Leaderboard entries={[]} />
    </div>
  )
}
