import create from 'zustand'

export type QuizStatus = 'LOBBY' | 'IN_PROGRESS' | 'PAUSED' | 'FINISHED'

export interface QuizOut {
  quizId: string
  title: string
  description?: string
  status: QuizStatus
  currentQuestionIndex: number
  questionTimeLimitMillis: number
}

interface State {
  name: string
  setName: (n: string) => void
  roomId?: string
  setRoomId: (r?: string) => void
  quiz?: QuizOut
  participants: string[]
  leaderboard: [string, number][]
  setStateFromServer: (p: Partial<State>) => void
}

export const useStore = create<State>((set) => ({
  name: '',
  setName: (name) => set({ name }),
  roomId: undefined,
  setRoomId: (roomId) => set({ roomId }),
  quiz: undefined,
  participants: [],
  leaderboard: [],
  setStateFromServer: (p) => set(p as any),
}))
