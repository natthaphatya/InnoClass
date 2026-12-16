
import { useEffect, useState } from 'react'
import Header from './components/Header'
import Dashboard from './pages/Dashboard'
import CourseDetail from './pages/CourseDetail'
import AssignmentForm from './pages/AssignmentForm'
import Login from './pages/Login'
import AdminDashboard from './pages/AdminDashboard'
import TeacherActivation from './pages/TeacherActivation'
import StudentGuide from './pages/StudentGuide'
import useAuth from './hooks/useAuth'
import useCourses from './hooks/useCourses'
import { supabase } from './lib/supabaseClient'
import './App.css'

import type {
  Course,
  Assignment,
  AssignmentNotification,
  View,
} from './types'

function getInitialView(): View {
  const hash = window.location.hash

  if (hash === '#login') return 'login'
  if (hash === '#teacher-activation') return 'teacher-activation'
  if (hash === '#admin') return 'admin'

  return 'home'
}

function App() {
  const {
    user,
    loading,
    error: authError,
    setError: setAuthError,
    loginWithGoogle,
    refreshProfile,
    logout: authLogout,
  } = useAuth()

  const {
    courses,
    loading: courseLoading,
    error: courseError,
    joinCourse,
  } = useCourses(user)

  const [darkMode, setDarkMode] = useState(false)
  const [view, setView] = useState<View>(getInitialView())
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)

  const [canManageSelectedCourse, setCanManageSelectedCourse] =
    useState(false)
  const [permissionLoading, setPermissionLoading] = useState(false)

  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [assignmentLoading, setAssignmentLoading] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const [assignmentRefresh, setAssignmentRefresh] = useState(0)

  const [assignmentPage, setAssignmentPage] = useState(false)
  const [selectedAssignment, setSelectedAssignment] =
    useState<Assignment | null>(null)

  const [notifications, setNotifications] = useState<
    AssignmentNotification[]
  >([])
  const [unreadNotificationIds, setUnreadNotificationIds] = useState<
    string[]
  >([])
  const [notificationLoading, setNotificationLoading] = useState(false)

  // เปิด/ปิดหน้าคู่มือนักศึกษา
  const [studentGuideOpen, setStudentGuideOpen] = useState(false)

  useEffect(() => {
    if (!loading && view === 'admin' && user?.role !== 'admin') {
      setView('home')
      window.location.hash = 'home'
    }
  }, [loading, user?.role, view])

  useEffect(() => {
    if (
      !loading &&
      view === 'teacher-activation' &&
      (!user || user.role === 'admin')
    ) {
      const destination: View = user ? 'home' : 'login'

      setView(destination)
      window.location.hash = destination
    }
  }, [loading, user, view])

  // ตรวจสอบสิทธิ์จัดการรายวิชา
  // Admin จัดการได้ทุกวิชา
  // Teacher เจ้าของวิชาจัดการได้
  // Co-teacher จัดการได้เฉพาะวิชาที่ได้รับมอบหมาย
  // Student ไม่มีสิทธิ์จัดการ
  useEffect(() => {
    let mounted = true

    async function checkCoursePermission() {
      if (!user || !selectedCourse) {
        setCanManageSelectedCourse(false)
        setPermissionLoading(false)
        return
      }

      if (user.role === 'admin') {
        setCanManageSelectedCourse(true)
        setPermissionLoading(false)
        return
      }

      if (user.role !== 'teacher') {
        setCanManageSelectedCourse(false)
        setPermissionLoading(false)
        return
      }

      if (selectedCourse.teacher_id === user.id) {
        setCanManageSelectedCourse(true)
        setPermissionLoading(false)
        return
      }

      setCanManageSelectedCourse(false)
      setPermissionLoading(true)

      const { data, error } = await supabase
        .from('course_teachers')
        .select('course_id')
        .eq('course_id', selectedCourse.id)
        .eq('teacher_id', user.id)
        .maybeSingle()

      if (!mounted) return

      setCanManageSelectedCourse(!error && Boolean(data))
      setPermissionLoading(false)
    }

    void checkCoursePermission()

    return () => {
      mounted = false
    }
  }, [
    user?.id,
    user?.role,
    selectedCourse?.id,
    selectedCourse?.teacher_id,
  ])

  // โหลดงานของรายวิชา
  // Admin และ Teacher ดูงานทั้งหมดได้
  // Student ดูเฉพาะงานที่เผยแพร่แล้ว
  useEffect(() => {
    let mounted = true

    async function loadAssignments() {
      if (!selectedCourse || !user) {
        setAssignments([])
        setAssignmentLoading(false)
        return
      }

      setAssignmentLoading(true)
      setAssignmentError('')

      let query = supabase
        .from('assignments')
        .select(`
          id,
          title,
          description,
          max_score,
          due_at,
          published,
          sort_order
        `)
        .eq('course_id', selectedCourse.id)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })

      if (user.role === 'student') {
        query = query.eq('published', true)
      }

      const { data, error } = await query

      if (!mounted) return

      if (error) {
        setAssignmentError(error.message)
        setAssignments([])
      } else {
        setAssignments(
          (data ?? []).map((item) => ({
            ...item,
            sort_order: item.sort_order ?? 0,
          })) as Assignment[]
        )
      }

      setAssignmentLoading(false)
    }

    void loadAssignments()

    return () => {
      mounted = false
    }
  }, [
    selectedCourse?.id,
    user?.id,
    user?.role,
    assignmentRefresh,
  ])

  // โหลดการแจ้งเตือนของนักศึกษา
  useEffect(() => {
    let mounted = true

    async function loadNotifications() {
      if (!user || user.role !== 'student' || courseLoading) {
        setNotifications([])
        setUnreadNotificationIds([])
        setNotificationLoading(false)
        return
      }

      const courseIds = courses.map((course) => course.id)

      if (courseIds.length === 0) {
        setNotifications([])
        setUnreadNotificationIds([])
        setNotificationLoading(false)
        return
      }

      setNotificationLoading(true)

      const storageKey = `innoclass_read_notifications_${user.id}`
      let readIds: string[] = []

      try {
        const saved = localStorage.getItem(storageKey)
        const parsed = saved ? JSON.parse(saved) : []

        if (Array.isArray(parsed)) {
          readIds = parsed.filter(
            (id): id is string => typeof id === 'string'
          )
        }
      } catch {
        readIds = []
      }

      const now = new Date()
      const threeDaysLater = new Date(
        now.getTime() + 3 * 24 * 60 * 60 * 1000
      )

      const { data, error } = await supabase
        .from('assignments')
        .select('id, course_id, title, due_at')
        .in('course_id', courseIds)
        .eq('published', true)
        .not('due_at', 'is', null)
        .gt('due_at', now.toISOString())
        .lte('due_at', threeDaysLater.toISOString())
        .order('due_at', { ascending: true })

      if (!mounted) return

      if (error) {
        console.error('Load notifications error:', error.message)
        setNotifications([])
        setUnreadNotificationIds([])
        setNotificationLoading(false)
        return
      }

      const { data: scoreData, error: scoreError } = await supabase
        .from('scores')
        .select('assignment_id')
        .eq('student_id', user.id)

      if (!mounted) return

      if (scoreError) {
        console.error('Load student scores error:', scoreError.message)
        setNotificationLoading(false)
        return
      }

      const gradedIds = new Set(
        (scoreData ?? []).map((score) => score.assignment_id)
      )

      const courseNames = new Map(
        courses.map((course) => [course.id, course.name])
      )

      const result: AssignmentNotification[] = (data ?? [])
        .filter((item) => !gradedIds.has(item.id))
        .map((item) => ({
          id: item.id,
          course_id: item.course_id,
          course_name: courseNames.get(item.course_id) ?? 'Unknown course',
          title: item.title,
          due_at: item.due_at ?? '',
        }))
        .filter((item) => item.due_at !== '')

      const unreadIds = result
        .filter((item) => !readIds.includes(item.id))
        .map((item) => item.id)

      if (mounted) {
        setNotifications(result)
        setUnreadNotificationIds(unreadIds)
        setNotificationLoading(false)
      }
    }

    void loadNotifications()

    const handleFocus = () => {
      void loadNotifications()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadNotifications()
      }
    }

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    const intervalId = window.setInterval(() => {
      void loadNotifications()
    }, 60 * 1000)

    return () => {
      mounted = false
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.clearInterval(intervalId)
    }
  }, [user?.id, user?.role, courses, courseLoading])

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme')

    if (savedTheme === 'dark') {
      setDarkMode(true)
    }
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      darkMode ? 'dark' : 'light'
    )

    localStorage.setItem('theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  useEffect(() => {
    const handleHashChange = () => {
      const nextView = getInitialView()

      setView(nextView)
      setSelectedCourse(null)
      setAssignmentPage(false)
      setSelectedAssignment(null)
      setStudentGuideOpen(false)
      setAuthError('')
      window.scrollTo(0, 0)
    }

    window.addEventListener('hashchange', handleHashChange)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [setAuthError])

  function navigate(destination: View) {
    if (destination === 'course') return

    if (window.location.hash !== `#${destination}`) {
      window.location.hash = destination
    } else {
      setView(destination)
    }
  }

  function openAdmin() {
    if (user?.role !== 'admin') return

    setStudentGuideOpen(false)
    setSelectedCourse(null)
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setView('admin')
    navigate('admin')
    window.scrollTo(0, 0)
  }

  function openTeacherActivation() {
    if (user?.role !== 'student') return

    setStudentGuideOpen(false)
    setSelectedCourse(null)
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setView('teacher-activation')
    navigate('teacher-activation')
    window.scrollTo(0, 0)
  }

  function openCourse(course: Course) {
    if (!user) return

    setStudentGuideOpen(false)
    setSelectedCourse(course)
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setAssignmentError('')
    setView('course')
    window.scrollTo(0, 0)
  }

  // เปิดรายวิชาจากหน้า Admin Dashboard
  async function openCourseById(courseId: string) {
    if (user?.role !== 'admin') return

    const existingCourse = courses.find(
      (course) => course.id === courseId
    )

    if (existingCourse) {
      openCourse(existingCourse)
      return
    }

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
      .eq('id', courseId)
      .maybeSingle()

    if (error || !data) {
      setAssignmentError(
        error?.message || 'ไม่พบรายวิชาที่ต้องการเปิด'
      )
      return
    }

    openCourse(data as Course)
  }

  function openNotification(notification: AssignmentNotification) {
    const course = courses.find(
      (item) => item.id === notification.course_id
    )

    if (!course) return

    openCourse(course)
  }

  function markNotificationAsRead(
    notification: AssignmentNotification
  ) {
    if (!user) return

    const storageKey = `innoclass_read_notifications_${user.id}`
    let readIds: string[] = []

    try {
      const saved = localStorage.getItem(storageKey)
      const parsed = saved ? JSON.parse(saved) : []

      if (Array.isArray(parsed)) {
        readIds = parsed.filter(
          (id): id is string => typeof id === 'string'
        )
      }
    } catch {
      readIds = []
    }

    if (!readIds.includes(notification.id)) {
      readIds.push(notification.id)
      localStorage.setItem(storageKey, JSON.stringify(readIds))
    }

    setUnreadNotificationIds((current) =>
      current.filter((id) => id !== notification.id)
    )

    openNotification(notification)
  }

  function backToCourses() {
    setSelectedCourse(null)
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setCanManageSelectedCourse(false)
    setView('home')
    navigate('home')
    window.scrollTo(0, 0)
  }

  function openCreateAssignment() {
    if (!canManageSelectedCourse || permissionLoading) return

    setSelectedAssignment(null)
    setAssignmentPage(true)
    window.scrollTo(0, 0)
  }

  function openEditAssignment(assignment: Assignment) {
    if (!canManageSelectedCourse || permissionLoading) return

    setSelectedAssignment(assignment)
    setAssignmentPage(true)
    window.scrollTo(0, 0)
  }

  function backToCourse() {
    setAssignmentPage(false)
    setSelectedAssignment(null)
    window.scrollTo(0, 0)
  }

  function goToMyCourses() {
    setStudentGuideOpen(false)
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setSelectedCourse(null)
    setCanManageSelectedCourse(false)
    setView('home')
    navigate('home')

    window.setTimeout(() => {
      document.getElementById('courses')?.scrollIntoView({
        behavior: 'smooth',
      })
    }, 0)
  }

  async function logout() {
    const success = await authLogout()

    if (!success) return

    setStudentGuideOpen(false)
    setSelectedCourse(null)
    setAssignments([])
    setNotifications([])
    setUnreadNotificationIds([])
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setCanManageSelectedCourse(false)
    setView('home')
    navigate('home')
  }

  async function handleTeacherActivated() {
    await refreshProfile()
  }

  function openStudentGuide() {
    if (user?.role !== 'student') return

    setStudentGuideOpen(true)
    window.scrollTo(0, 0)
  }

  function closeStudentGuide() {
    setStudentGuideOpen(false)
    window.scrollTo(0, 0)
  }

  return (
    <div className="app">
      <Header
        user={user}
        loading={loading}
        theme={darkMode ? 'dark' : 'light'}
        notifications={notifications}
        unreadNotificationIds={unreadNotificationIds}
        notificationLoading={notificationLoading}
        onNotificationClick={markNotificationAsRead}
        onToggleTheme={() => setDarkMode(!darkMode)}
        onLogoClick={() => {
          setStudentGuideOpen(false)
          setAssignmentPage(false)
          setSelectedAssignment(null)
          setSelectedCourse(null)
          setCanManageSelectedCourse(false)
          setView('home')
          navigate('home')
        }}
        onMyCourses={goToMyCourses}
        onAdminClick={openAdmin}
        onActivateTeacher={openTeacherActivation}
        onLogout={logout}
      />

      {user?.role === 'student' && studentGuideOpen ? (
        <StudentGuide onBack={closeStudentGuide} />
      ) : view === 'admin' && user?.role === 'admin' ? (
        <AdminDashboard onOpenCourse={openCourseById} />
      ) : view === 'teacher-activation' &&
        user &&
        user.role !== 'admin' ? (
        <TeacherActivation
          onBack={() => {
            setView('home')
            navigate('home')
            window.scrollTo(0, 0)
          }}
          onActivated={handleTeacherActivated}
        />
      ) : assignmentPage &&
        selectedCourse &&
        canManageSelectedCourse &&
        !permissionLoading ? (
        <AssignmentForm
          course={selectedCourse}
          assignment={selectedAssignment}
          assignments={assignments}
          roleLabel={user?.role === 'admin' ? 'ADMIN' : 'TEACHER'}
          onBack={backToCourse}
          onSaved={() => {
            setAssignmentRefresh((current) => current + 1)
            backToCourse()
          }}
        />
      ) : view === 'course' && selectedCourse ? (
        <CourseDetail
          user={user}
          course={selectedCourse}
          assignments={assignments}
          loading={assignmentLoading || permissionLoading}
          error={assignmentError}
          canManageCourse={canManageSelectedCourse}
          onBack={backToCourses}
          onAssignmentCreated={() => {
            setAssignmentRefresh((current) => current + 1)
          }}
          onCreateAssignment={openCreateAssignment}
          onEditAssignment={openEditAssignment}
        />
      ) : view === 'home' ? (
        <Dashboard
          user={user}
          courses={courses}
          loading={loading}
          courseLoading={courseLoading}
          courseError={courseError}
          onOpenCourse={openCourse}
          onJoinCourse={joinCourse}
        />
      ) : (
        <Login
          loading={loading}
          error={authError}
          onGoogleLogin={loginWithGoogle}
        />
      )}

      {user?.role === 'student' && !studentGuideOpen && (
        <button
          type="button"
          className="student-guide-floating-button"
          onClick={openStudentGuide}
          aria-label="เปิดคู่มือการใช้งาน"
        >
          <span aria-hidden="true">?</span>
          <span>User Guide</span>
        </button>
      )}
    </div>
  )
}

export default App
