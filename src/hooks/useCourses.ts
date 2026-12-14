
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { AuthUser, Course } from '../types'

function useCourses(user: AuthUser | null) {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  async function joinCourse(joinCode: string) {
    const code = joinCode.trim().toUpperCase()

    if (!code) {
      return { error: 'กรุณากรอกรหัสรายวิชา' }
    }

    const { error } = await supabase.rpc('join_course_by_code', {
      p_join_code: code,
    })

    if (error) {
      return { error: error.message }
    }

    setRefreshKey((current) => current + 1)

    return { error: null }
  }

  function refreshCourses() {
    setRefreshKey((current) => current + 1)
  }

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
            .select(`
              id,
              name,
              description,
              teacher_id,
              join_code,
              enrollment_open
            `)
            .eq('teacher_id', user.id)
            .order('created_at', { ascending: true })

          if (!mounted) return

          if (error) {
            setError(error.message)
            setCourses([])
          } else {
            setCourses((data ?? []) as Course[])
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
                .select(`
                  id,
                  name,
                  description,
                  teacher_id,
                  join_code,
                  enrollment_open
                `)
                .in('id', courseIds)

              if (!mounted) return

              if (error) {
                setError(error.message)
                setCourses([])
              } else {
                setCourses((data ?? []) as Course[])
              }
            }
          }
        }
      } catch (err) {
        if (!mounted) return

        setError(
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดในการโหลดรายวิชา'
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
  }, [user?.id, user?.role, refreshKey])

  return {
    courses,
    loading,
    error,
    joinCourse,
    refreshCourses,
  }
}

export default useCourses
