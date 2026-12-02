
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabaseClient'
import './App.css'

type Role = 'student' | 'teacher'

type AuthUser = {
  id: string
  email: string
  name: string
  avatarUrl: string
  role: Role
}

type Course = {
  id: string
  name: string
  description: string | null
  teacher_id: string
}

type View = 'home' | 'login'

function getInitialView(): View {
  return window.location.hash === '#login' ? 'login' : 'home'
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [darkMode, setDarkMode] = useState(false)
  const [view, setView] = useState<View>(getInitialView)
  const [authError, setAuthError] = useState('')
  const [courseError, setCourseError] = useState('')
  const [loading, setLoading] = useState(true)
  const [courseLoading, setCourseLoading] = useState(false)

  // โหลดข้อมูลบัญชีจาก Supabase และ Google
  useEffect(() => {
    let mounted = true

    async function loadAccount(authUser: {
      id: string
      email?: string
      user_metadata?: Record<string, unknown>
    } | null) {
      if (!authUser) {
        if (mounted) {
          setUser(null)
          setCourses([])
          setLoading(false)
        }
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, role')
        .eq('id', authUser.id)
        .maybeSingle()

      if (!mounted) return

      if (error) {
        setAuthError(`โหลดข้อมูลโปรไฟล์ไม่สำเร็จ: ${error.message}`)
        setLoading(false)
        return
      }

      if (!data) {
        setAuthError('ไม่พบข้อมูลโปรไฟล์ของบัญชีนี้ในระบบ')
        setLoading(false)
        return
      }

      const metadata = authUser.user_metadata ?? {}

      // ใช้ชื่อจาก Google ก่อนชื่อในฐานข้อมูล
      const googleName =
        metadata.full_name ||
        metadata.name ||
        metadata.display_name

      // รูปโปรไฟล์จาก Google
      const googleAvatar =
        metadata.avatar_url ||
        metadata.picture

      const role: Role =
        String(data.role).toLowerCase() === 'teacher'
          ? 'teacher'
          : 'student'

      setUser({
        id: authUser.id,
        email: authUser.email ?? '',
        name:
          (typeof googleName === 'string' && googleName.trim()) ||
          data.display_name ||
          authUser.email?.split('@')[0] ||
          'User',
        avatarUrl:
          typeof googleAvatar === 'string' ? googleAvatar : '',
        role,
      })

      setAuthError('')
      setLoading(false)
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadAccount(session?.user ?? null)
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        setAuthError(error.message)
        setLoading(false)
        return
      }

      void loadAccount(data.session?.user ?? null)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // โหลดรายวิชาตาม Role
  useEffect(() => {
    let mounted = true

    async function loadCourses() {
      if (!user) {
        setCourses([])
        setCourseLoading(false)
        return
      }

      setCourseLoading(true)
      setCourseError('')

      if (user.role === 'teacher') {
        const { data, error } = await supabase
          .from('courses')
          .select('id, name, description, teacher_id')
          .eq('teacher_id', user.id)
          .order('created_at', { ascending: true })

        if (!mounted) return

        if (error) {
          setCourseError(error.message)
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
          setCourseError(enrollmentError.message)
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
              setCourseError(error.message)
              setCourses([])
            } else {
              setCourses(data ?? [])
            }
          }
        }
      }

      if (mounted) setCourseLoading(false)
    }

    void loadCourses()

    return () => {
      mounted = false
    }
  }, [user?.id, user?.role])

  // โหลด Theme
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme')
    if (savedTheme === 'dark') setDarkMode(true)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      darkMode ? 'dark' : 'light'
    )
    localStorage.setItem('theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  // เปลี่ยนหน้า
  useEffect(() => {
    const handleHashChange = () => {
      setView(getInitialView())
      setAuthError('')
      window.scrollTo(0, 0)
    }

    window.addEventListener('hashchange', handleHashChange)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [])

  function navigate(destination: View) {
    window.location.hash = destination
  }

  // Login ด้วย Google
  async function handleGoogleLogin() {
    setAuthError('')
    setLoading(true)

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    })

    if (error) {
      setAuthError(error.message)
      setLoading(false)
    }
  }

  // Logout
  async function logout() {
    setLoading(true)

    const { error } = await supabase.auth.signOut()

    if (error) {
      setAuthError(error.message)
      setLoading(false)
      return
    }

    setUser(null)
    setCourses([])
    setLoading(false)
    navigate('home')
  }

  // รูปโปรไฟล์
  function Avatar({
    size,
  }: {
    size: 'small' | 'large'
  }) {
    const className =
      size === 'small' ? 'avatar' : 'account-avatar'

    return user?.avatarUrl ? (
      <img
        className={`${className} google-avatar`}
        src={user.avatarUrl}
        alt="Google profile"
        referrerPolicy="no-referrer"
      />
    ) : (
      <span className={className}>
        {user?.name.charAt(0).toUpperCase()}
      </span>
    )
  }

  return (
    <div className="app">
      <header className="top">
        <a className="logo" href="#home">
          Inno<span>Class</span>
        </a>

        <button
          className="btn icon-btn"
          type="button"
          aria-label="Toggle dark or light mode"
          title="Toggle dark or light mode"
          onClick={() => setDarkMode(!darkMode)}
        >
          ◐
        </button>

        <button
          className="btn"
          type="button"
          onClick={() => {
            if (user) {
              navigate('home')
              document.getElementById('courses')?.scrollIntoView({
                behavior: 'smooth',
              })
            } else {
              navigate('login')
            }
          }}
        >
          My Courses
        </button>

        {user ? (
          <div className="menu-wrap">
            <details className="profile-details">
              <summary className="profile">
                <Avatar size="small" />
                <span>{user.name}</span> ▾
              </summary>

              <div className="menu">
                <div className="who">
                  <b>{user.name}</b>
                  <small>{user.email}</small>
                  <small>
                    {user.role === 'teacher' ? 'Teacher' : 'Student'}
                  </small>
                </div>

                <button
                  className="btn w"
                  type="button"
                  onClick={logout}
                  disabled={loading}
                >
                  Log out
                </button>
              </div>
            </details>
          </div>
        ) : (
          <a className="btn primary" href="#login">
            Log in
          </a>
        )}
      </header>

      {view === 'home' ? (
        <main id="home">
          {loading ? (
            <section className="panel loading-panel">
              กำลังตรวจสอบบัญชี...
            </section>
          ) : user ? (
            <>
              <section className="panel welcome">
                <div>
                  <div className="eyebrow">
                    {user.role === 'teacher'
                      ? 'Teacher Dashboard'
                      : 'Student Dashboard'}
                  </div>

                  <h1>Welcome back, {user.name}</h1>

                  <p>
                    {user.role === 'teacher'
                      ? 'Manage your course and keep track of your students.'
                      : 'View your courses and follow your learning progress.'}
                  </p>
                </div>

                <div className="role-label">
                  {user.role === 'teacher' ? 'TEACHER' : 'STUDENT'}
                </div>
              </section>

              <div className="dashboard-grid">
                <section className="panel" id="courses">
                  <div className="head">
                    <div>
                      <div className="eyebrow">Learning</div>
                      <h2>
                        {user.role === 'teacher'
                          ? 'My Courses'
                          : 'Enrolled Courses'}
                      </h2>
                    </div>

                    <span className="course-count">
                      {courses.length} courses
                    </span>
                  </div>

                  {courseLoading ? (
                    <div className="empty-state">
                      กำลังโหลดรายวิชา...
                    </div>
                  ) : courseError ? (
                    <div className="alert" role="alert">
                      โหลดรายวิชาไม่สำเร็จ: {courseError}
                    </div>
                  ) : courses.length === 0 ? (
                    <div className="empty-state">
                      <h3>
                        {user.role === 'teacher'
                          ? 'ยังไม่มีรายวิชา'
                          : 'ยังไม่ได้ลงทะเบียนรายวิชา'}
                      </h3>
                      <p>
                        {user.role === 'teacher'
                          ? 'รายวิชาที่คุณสร้างจะแสดงที่นี่'
                          : 'เมื่อคุณได้รับการลงทะเบียนรายวิชา รายวิชาจะปรากฏที่นี่'}
                      </p>
                    </div>
                  ) : (
                    <div className="course-list">
                      {courses.map((course, index) => (
                        <article className="course" key={course.id}>
                          <div className="num">
                            {String(index + 1).padStart(2, '0')}
                          </div>

                          <div className="course-info">
                            <h3>{course.name}</h3>
                            <div className="meta">
                              {course.description ||
                                'No course description'}
                            </div>
                            <div className="meta course-id">
                              Course ID: {course.id}
                            </div>
                          </div>

                          <span className="course-status">
                            {user.role === 'teacher'
                              ? 'Teaching'
                              : 'Enrolled'}
                          </span>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <aside className="panel account-panel">
                  <div className="eyebrow">Account</div>
                  <h2>My Profile</h2>

                  <Avatar size="large" />

                  <h3>{user.name}</h3>
                  <p className="meta">{user.email}</p>

                  <div className="account-role">
                    <span>Account type</span>
                    <b>
                      {user.role === 'teacher' ? 'Teacher' : 'Student'}
                    </b>
                  </div>

                  <div className="account-role">
                    <span>My courses</span>
                    <b>{courses.length}</b>
                  </div>
                </aside>
              </div>
            </>
          ) : (
            <section className="panel welcome">
              <div>
                <div className="eyebrow">For students and teachers</div>

                <h1>Welcome to InnoClass</h1>

                <p>
                  A place to learn, manage courses, and follow academic progress.
                </p>
              </div>

              <a className="btn primary" href="#login">
                Log in to continue
              </a>
            </section>
          )}
        </main>
      ) : (
        <section className="login">
          <div className="panel card">
            <div className="eyebrow">InnoClass</div>

            <h1>Log in</h1>

            <p className="sub">
              Welcome back. Sign in with your Google account.
            </p>

            {authError && (
              <div className="alert" role="alert">
                {authError}
              </div>
            )}

            <button
              className="btn w"
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"
                />
                <path
                  fill="#34A853"
                  d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"
                />
                <path
                  fill="#FBBC05"
                  d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8z"
                />
                <path
                  fill="#EA4335"
                  d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3c1.6-4.8 6.1-8.3 11.4-8.3z"
                />
              </svg>
              {loading ? 'Please wait...' : 'Continue with Google'}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

export default App
