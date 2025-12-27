import React from 'react'

type Props = {
  prompt: string
  options?: string[]
  selected?: string
  onSelect?: (v: string) => void
  timeLeftMs?: number
  revealCorrect?: boolean
  correctAnswer?: string
}

export default function QuestionCard({ prompt, options, selected, onSelect, timeLeftMs, revealCorrect, correctAnswer }: Props) {
  return (
    <div>
      <h3>{prompt}</h3>
      {typeof timeLeftMs === 'number' && <div>Time left: {Math.max(0, Math.floor(timeLeftMs/1000))}s</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {options?.map((opt) => (
          <button key={opt} disabled={!!selected} onClick={() => onSelect?.(opt)} style={{
            background: selected === opt ? '#def' : undefined,
            border: revealCorrect && correctAnswer === opt ? '2px solid green' : undefined
          }}>
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}
