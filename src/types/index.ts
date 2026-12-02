export type Role = 'student' | 'teacher'

export type AuthUser = {
  id: string
  email: string
  name: string
  avatarUrl: string
  role: Role
}

export type Course = {
  id: string
  name: string
  description: string | null
  teacher_id: string
}

export type Assignment = {
  id: string
  title: string
  description: string | null
  max_score: number
  due_at: string | null
  published: boolean
}

export type View = 'home' | 'login' | 'course'
