
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { AuthUser, Course } from '../types'

function useCourses(user: AuthUser | null) {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function loadCourses() {
      if (!user) {
        setCourses([])
        setLoading(false)
        setError('')
        return
      }

      setLoading(true)
      setError('')

      try {
        if (user.role === 'teacher') {
          const { data, error } = await supabase
            .from('courses')
            .select('id, name, description, teacher_id')
            .eq('teacher_id', user.id)
            .order('created_at', { ascending: true })

          if (!mounted) return

          if (error) {
            setError(error.message)
            setCourses([])
          } else {
            setCourses(data ?? [])
          }
        } else {
          const { data: enrollments, error: enrollmentError } =
            await supabase
              .from('enrollments')
              .select('course_id')
              .eq('student_id', user.id)

          if (!mounted) return

          if (enrollmentError) {
            setError(enrollmentError.message)
            setCourses([])
          } else {
            const courseIds = (enrollments ?? []).map(
              (item) => item.course_id
            )

            if (courseIds.length === 0) {
              setCourses([])
            } else {
              const { data, error } = await supabase
                .from('courses')
                .select('id, name, description, teacher_id')
                .in('id', courseIds)

              if (!mounted) return

              if (error) {
                setError(error.message)
                setCourses([])
              } else {
                setCourses(data ?? [])
              }
            }
          }
        }
      } catch (err) {
        if (!mounted) return

        setError(
          err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดรายวิชา'
        )
        setCourses([])
      }

      if (mounted) {
        setLoading(false)
      }
    }

    void loadCourses()

    return () => {
      mounted = false
    }
  }, [user?.id, user?.role])

  return {
    courses,
    loading,
    error,
  }
}

export default useCourses
