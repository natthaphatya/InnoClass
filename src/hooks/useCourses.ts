
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { AuthUser, Course } from '../types'

function useCourses(user: AuthUser | null) {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  async function joinCourse(joinCode: string) {
    if (!user || user.role !== 'student') {
      return { error: 'เฉพาะนักศึกษาเท่านั้นที่เข้าร่วมรายวิชาได้' }
    }

    const code = joinCode.trim().toUpperCase()

    if (!code) {
      return { error: 'กรุณากรอกรหัสรายวิชา' }
    }

    const { error } = await supabase.rpc('join_course_by_code', {
      p_join_code: code,
    })

    if (error) return { error: error.message }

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
        // Admin: โหลดรายวิชาทั้งหมด
        if (user.role === 'admin') {
          const { data, error } = await supabase
            .from('courses')
            .select(`
              id,
              name,
              description,
              teacher_id,
              join_code,
              enrollment_open,
              is_archived
            `)
            .order('created_at', { ascending: false })

          if (error) throw error
          if (mounted) setCourses((data ?? []) as Course[])
        }

        // Teacher: รายวิชาที่เป็นเจ้าของและได้รับมอบหมาย
        else if (user.role === 'teacher') {
          const { data: owned, error: ownedError } = await supabase
            .from('courses')
            .select(`
              id,
              name,
              description,
              teacher_id,
              join_code,
              enrollment_open,
              is_archived
            `)
            .eq('teacher_id', user.id)

          if (ownedError) throw ownedError

          const { data: assigned, error: assignedError } = await supabase
            .from('course_teachers')
            .select(`
              courses (
                id,
                name,
                description,
                teacher_id,
                join_code,
                enrollment_open,
                is_archived
              )
            `)
            .eq('teacher_id', user.id)

          if (assignedError) throw assignedError

          const assignedCourses = (assigned ?? [])
            .map((item) => item.courses)
            .filter(Boolean)
            .flat() as Course[]

          const allCourses = [...(owned ?? []), ...assignedCourses]

          const uniqueCourses = Array.from(
            new Map(allCourses.map((course) => [course.id, course])).values()
          )

          if (mounted) setCourses(uniqueCourses as Course[])
        }

        // Student: รายวิชาที่ลงทะเบียน
        else {
          const { data: enrollments, error: enrollmentError } =
            await supabase
              .from('enrollments')
              .select('course_id')
              .eq('student_id', user.id)

          if (enrollmentError) throw enrollmentError

          const courseIds = (enrollments ?? []).map(
            (item) => item.course_id
          )

          if (courseIds.length === 0) {
            if (mounted) setCourses([])
          } else {
            const { data, error } = await supabase
              .from('courses')
              .select(`
                id,
                name,
                description,
                teacher_id,
                join_code,
                enrollment_open,
                is_archived
              `)
              .in('id', courseIds)

            if (error) throw error
            if (mounted) setCourses((data ?? []) as Course[])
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

      if (mounted) setLoading(false)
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
