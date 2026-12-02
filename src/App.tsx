
import { useEffect, useState } from 'react'
import Header from './components/Header'
import Dashboard from './pages/Dashboard'
import CourseDetail from './pages/CourseDetail'
import Login from './pages/Login'
import Demo from './pages/Demo'
import useAuth from './hooks/useAuth'
import useCourses from './hooks/useCourses'
import { supabase } from './lib/supabaseClient'
import './App.css'

import type {
  Course,
  Assignment,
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
  } = useCourses(user)

  const [darkMode, setDarkMode] = useState(false)
  const [view, setView] = useState<View>(getInitialView)

  const [selectedCourse, setSelectedCourse] =
    useState<Course | null>(null)

  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [assignmentLoading, setAssignmentLoading] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const [assignmentRefresh, setAssignmentRefresh] = useState(0)

  const [demoMode, setDemoMode] = useState(false)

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
        .select('id, title, description, max_score, due_at, published')
        .eq('course_id', selectedCourse.id)
        .order('created_at', { ascending: false })

      if (user.role === 'student') {
        query = query.eq('published', true)
      }

      const { data, error } = await query

      if (!mounted) return

      if (error) {
        setAssignmentError(error.message)
        setAssignments([])
      } else {
        setAssignments(data ?? [])
      }

      setAssignmentLoading(false)
    }

    void loadAssignments()

    return () => {
      mounted = false
    }
  }, [selectedCourse?.id, user?.id, user?.role, assignmentRefresh])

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
      setView(getInitialView())
      setSelectedCourse(null)
      setDemoMode(false)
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
    window.location.hash = destination
  }

  function openCourse(course: Course) {
    setSelectedCourse(course)
    setDemoMode(false)
    setView('course')
    window.scrollTo(0, 0)
  }

  function backToCourses() {
    setSelectedCourse(null)
    setView('home')
    window.location.hash = 'home'
    window.scrollTo(0, 0)
  }

  async function logout() {
    const success = await authLogout()

    if (!success) return

    setSelectedCourse(null)
    setAssignments([])
    setDemoMode(false)
    setView('home')
    navigate('home')
  }

  return (
    <div className="app">
      <Header
        user={user}
        loading={loading}
        theme={darkMode ? 'dark' : 'light'}
        onToggleTheme={() => setDarkMode(!darkMode)}
        onLogoClick={() => {
          setDemoMode(false)
          setView('home')
          setSelectedCourse(null)
        }}
        onMyCourses={() => {
          setDemoMode(false)

          if (user) {
            setSelectedCourse(null)
            navigate('home')
            document.getElementById('courses')?.scrollIntoView({
              behavior: 'smooth',
            })
          } else {
            navigate('login')
          }
        }}
        onLogout={logout}
      />

      <div className="demo-entry">
        <button
          type="button"
          className="demo-entry-btn"
          onClick={() => {
            setDemoMode((current) => !current)
            setSelectedCourse(null)
            window.scrollTo(0, 0)
          }}
        >
          {demoMode ? 'กลับสู่ระบบจริง' : 'ทดลองใช้งาน Demo'}
        </button>
      </div>

      {demoMode ? (
        <Demo onExit={() => setDemoMode(false)} />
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
        />
      ) : view === 'home' ? (
        <Dashboard
          user={user}
          courses={courses}
          loading={loading}
          courseLoading={courseLoading}
          courseError={courseError}
          onOpenCourse={openCourse}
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
