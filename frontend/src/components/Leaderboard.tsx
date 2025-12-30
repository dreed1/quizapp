import React from 'react'

export default function Leaderboard({ entries }: { entries: [string, number][] }) {
  const getMedalEmoji = (rank: number) => {
    if (rank === 0) return '🥇'
    if (rank === 1) return '🥈'
    if (rank === 2) return '🥉'
    return null
  }

  return (
    <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-neutral-50)' }}>
      <h3 style={{ marginBottom: 'var(--space-4)' }}>Leaderboard</h3>
      {entries.length === 0 ? (
        <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginBottom: 0 }}>No scores yet</p>
      ) : (
        <ol style={{ paddingLeft: 0, listStyle: 'none', margin: 0 }}>
          {entries.map(([name, score], idx) => {
            const medal = getMedalEmoji(idx)
            return (
              <li
                key={name}
                className="card"
                style={{
                  padding: 'var(--space-3)',
                  marginBottom: 'var(--space-2)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: idx < 3 ? 'var(--color-primary-50)' : 'white'
                }}
              >
                <div className="flex items-center gap-3">
                  <span style={{
                    fontSize: 'var(--text-lg)',
                    fontWeight: 'var(--font-bold)',
                    color: 'var(--color-neutral-400)',
                    minWidth: '30px'
                  }}>
                    {medal || `${idx + 1}.`}
                  </span>
                  <span style={{
                    fontWeight: idx < 3 ? 'var(--font-bold)' : 'var(--font-medium)',
                    fontSize: 'var(--text-base)'
                  }}>
                    {name}
                  </span>
                </div>
                <span style={{
                  color: 'var(--color-primary-600)',
                  fontWeight: 'var(--font-bold)',
                  fontSize: 'var(--text-lg)'
                }}>
                  {score}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
