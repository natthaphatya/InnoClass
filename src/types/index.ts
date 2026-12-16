
export type Role = 'student' | 'teacher' | 'admin'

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
  join_code: string | null
  enrollment_open: boolean
}

export type Assignment = {
  id: string
  title: string
  description: string | null
  max_score: number
  due_at: string | null
  published: boolean
  sort_order: number
}

export type AssignmentNotification = {
  id: string
  course_id: string
  course_name: string
  title: string
  due_at: string
}

export type View =
  | 'home'
  | 'login'
  | 'course'
  | 'admin'
  | 'teacher-activation'
