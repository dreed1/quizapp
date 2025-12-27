import React from 'react'

export default function Leaderboard({ entries }: { entries: [string, number][] }) {
  return (
    <div>
      <h3>Leaderboard</h3>
      <ol>
        {entries.map(([name, score]) => (
          <li key={name}>{name}: {score}</li>
        ))}
      </ol>
    </div>
  )
}
