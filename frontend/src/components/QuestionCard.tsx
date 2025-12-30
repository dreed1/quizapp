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
  const timeLeftSeconds = typeof timeLeftMs === 'number' ? Math.max(0, Math.floor(timeLeftMs/1000)) : null
  const progressPercent = typeof timeLeftMs === 'number' ? Math.max(0, Math.min(100, (timeLeftMs / 20000) * 100)) : 100

  return (
    <div className="card" style={{ padding: 'var(--space-6)' }}>
      <div className="card-header" style={{ paddingBottom: 'var(--space-4)' }}>
        <h3 style={{ fontSize: 'var(--text-2xl)', marginBottom: 'var(--space-3)' }}>{prompt}</h3>
        {timeLeftSeconds !== null && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <span style={{ fontSize: 'var(--text-sm)', fontWeight: 'var(--font-semibold)', color: timeLeftSeconds < 5 ? 'var(--color-error-600)' : 'var(--color-text-secondary)' }}>
                Time remaining: {timeLeftSeconds}s
              </span>
            </div>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: timeLeftSeconds < 5 ? 'var(--color-error-500)' : 'var(--color-primary-500)'
                }}
              />
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-3)' }}>
        {options?.map((opt) => {
          const isSelected = selected === opt
          const isCorrectAnswer = revealCorrect && correctAnswer === opt
          const isWrongAnswer = revealCorrect && selected === opt && correctAnswer !== opt

          return (
            <button
              key={opt}
              disabled={!!selected}
              onClick={() => onSelect?.(opt)}
              className={isCorrectAnswer ? 'btn-success' : isWrongAnswer ? 'btn-error' : isSelected ? '' : 'btn-secondary'}
              style={{
                padding: 'var(--space-4)',
                fontSize: 'var(--text-lg)',
                minHeight: '80px',
                border: isSelected && !revealCorrect ? '3px solid var(--color-primary-600)' : undefined,
                backgroundColor: isSelected && !revealCorrect ? 'var(--color-primary-50)' : undefined,
                color: isSelected && !revealCorrect ? 'var(--color-primary-700)' : undefined,
                position: 'relative' as const,
                overflow: 'hidden'
              }}
            >
              {opt}
              {isCorrectAnswer && <span style={{ marginLeft: 'var(--space-2)' }}>✓</span>}
              {isWrongAnswer && <span style={{ marginLeft: 'var(--space-2)' }}>✗</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
