
import { useEffect, useState } from 'react'
import Header from './components/Header'
import Dashboard from './pages/Dashboard'
import CourseDetail from './pages/CourseDetail'
import AssignmentForm from './pages/AssignmentForm'
import Login from './pages/Login'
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
  return window.location.hash === '#login' ? 'login' : 'home'
}

function App() {
  const {
    user,
    loading,
    error: authError,
    setError: setAuthError,
    loginWithGoogle,
    logout: authLogout,
  } = useAuth()

  const {
    courses,
    loading: courseLoading,
    error: courseError,
    joinCourse,
  } = useCourses(user)

  const [darkMode, setDarkMode] = useState(false)
  const [view, setView] = useState<View>(getInitialView)
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)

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

  // Load assignments for the selected course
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

  // Load notifications for students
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

      // Read previously read notification IDs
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

      // Get published assignments due within the next 3 days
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

      // Get assignments that already have scores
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

      // Keep all ungraded assignments, including those already read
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

      // Only unread assignments show the red indicator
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

  // Load saved theme
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme')

    if (savedTheme === 'dark') {
      setDarkMode(true)
    }
  }, [])

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      darkMode ? 'dark' : 'light'
    )

    localStorage.setItem('theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  // Handle URL hash changes
  useEffect(() => {
    const handleHashChange = () => {
      setView(getInitialView())
      setSelectedCourse(null)
      setAssignmentPage(false)
      setSelectedAssignment(null)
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
    }
  }

  function openCourse(course: Course) {
    setSelectedCourse(course)
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setView('course')
    window.scrollTo(0, 0)
  }

  function openNotification(notification: AssignmentNotification) {
    const course = courses.find(
      (item) => item.id === notification.course_id
    )

    if (!course) return

    openCourse(course)
  }

  // Mark as read without removing the notification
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

    // Remove only the red unread indicator
    setUnreadNotificationIds((current) =>
      current.filter((id) => id !== notification.id)
    )

    // Keep the notification in the list and open its course
    openNotification(notification)
  }

  function backToCourses() {
    setSelectedCourse(null)
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setView('home')
    navigate('home')
    window.scrollTo(0, 0)
  }

  function openCreateAssignment() {
    setSelectedAssignment(null)
    setAssignmentPage(true)
    window.scrollTo(0, 0)
  }

  function openEditAssignment(assignment: Assignment) {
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
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setSelectedCourse(null)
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

    setSelectedCourse(null)
    setAssignments([])
    setNotifications([])
    setUnreadNotificationIds([])
    setAssignmentPage(false)
    setSelectedAssignment(null)
    setView('home')
    navigate('home')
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
          setAssignmentPage(false)
          setSelectedAssignment(null)
          setSelectedCourse(null)
          setView('home')
          navigate('home')
        }}
        onMyCourses={goToMyCourses}
        onLogout={logout}
      />

      {assignmentPage && selectedCourse && user?.role === 'teacher' ? (
        <AssignmentForm
          course={selectedCourse}
          assignment={selectedAssignment}
          assignments={assignments}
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
          loading={assignmentLoading}
          error={assignmentError}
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
    </div>
  )
}

export default App
