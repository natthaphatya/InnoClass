
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type Student = {
  name: string
  score: number
  you?: boolean
}

function App() {
  const [user, setUser] = useState<string | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [page, setPage] = useState(0)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [view, setView] = useState(
    window.location.hash === '#login' ? 'login' : 'home'
  )

  const names = [
    'Mia', 'Noah', 'Lena', 'Arun', 'Nina', 'Kai',
    'Ava', 'Leo', 'Zoe', 'Ian', 'Sara', 'Theo',
  ]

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

  useEffect(() => {
    const handleHashChange = () => {
      setView(window.location.hash === '#login' ? 'login' : 'home')
      window.scrollTo(0, 0)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const students: Student[] = Array.from({ length: 47 }, (_, i) => ({
    name: `${names[i % 12]} ${String.fromCharCode(65 + (i * 7) % 26)}.`,
    score: Math.round(98 - (i * 2) % 5 - i * 1.5),
  }))

  if (user) {
    students.push({ name: 'You', score: 81, you: true })
  }

  students.sort((a, b) => b.score - a.score)

  const pageSize = 10
  const maxPage = Math.max(0, Math.ceil(students.length / pageSize) - 1)
  const currentPage = Math.min(page, maxPage)
  const visibleStudents = students.slice(
    currentPage * pageSize,
    currentPage * pageSize + pageSize
  )

  function navigate(destination: string) {
    window.location.hash = destination
  }

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEmailError('')
    setPasswordError('')

    const cleanEmail = email.trim()

    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setEmailError('That email doesn’t look right. Check for an @ and a full domain.')
    }

    if (password.length < 6) {
      setPasswordError('Your password needs at least 6 characters.')
    }

    if (
      /^\S+@\S+\.\S+$/.test(cleanEmail) &&
      password.length >= 6
    ) {
      login(cleanEmail.split('@')[0])
    }
  }

  function login(name: string) {
    setUser(name)
    setPassword('')
    setPage(0)
    navigate('home')
  }

  function logout() {
    setUser(null)
    setPage(0)
    navigate('home')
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
                <span className="avatar">
                  {user.charAt(0).toUpperCase()}
                </span>
                {user} ▾
              </summary>
              <div className="menu">
                <div className="who">
                  <b>{user}</b>
                  <small>Student</small>
                </div>
                <button className="btn w" type="button" onClick={logout}>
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
          <section className="panel welcome">
            <div>
              <div className="eyebrow">For students</div>
              <h1 id="wt">
                {user ? `Welcome back, ${user}` : 'Welcome to InnoClass'}
              </h1>
              <p>
                A place to learn. Explore courses and see where you stand
                on the university leaderboard.
              </p>
            </div>

            <div className="stats">
              {user ? (
                <>
                  <div className="stat">
                    <b>81<span className="stat-total">/100</span></b>
                    <small>My score</small>
                  </div>
                  <div className="stat">
                    <b>#12</b>
                    <small>Rank</small>
                  </div>
                </>
              ) : (
                <a className="btn primary" href="#login">
                  Log in to see your score
                </a>
              )}
            </div>
          </section>

          <div className="grid">
            <section className="panel" id="courses">
              <div className="head">
                <h2>My Courses</h2>
              </div>

              <div className="course">
                <div className="num">01</div>
                <div>
                  <h3>Innovation and Creativity</h3>
                  <div className="meta">
                    {user ? '60% complete' : 'No prerequisites'}
                  </div>
                  {user && (
                    <div
                      className="bar"
                      role="progressbar"
                      aria-valuenow={60}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Course progress"
                    >
                      <i />
                    </div>
                  )}
                </div>
                {user ? (
                  <button
                    className="btn primary"
                    type="button"
                    onClick={() => alert('หน้ารายละเอียดรายวิชาจะพัฒนาในขั้นตอนถัดไป')}
                  >
                    Continue
                  </button>
                ) : (
                  <a className="btn" href="#login">Log in</a>
                )}
              </div>
            </section>

            <aside className="panel">
              <h2>Leaderboard</h2>
              <div className="meta leaderboard-meta">
                Innovation and Creativity · Score out of 100
              </div>

              <table>
                <tbody>
                  {visibleStudents.map((student, index) => {
                    const rank = currentPage * pageSize + index + 1
                    return (
                      <tr
                        key={student.name}
                        className={[
                          student.you ? 'you' : '',
                          rank === 1 ? 'top1' : '',
                        ].join(' ')}
                      >
                        <td className="r">{rank}</td>
                        <td>{student.name}</td>
                        <td className="s">{student.score}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              <div className="pager">
                <span>
                  {currentPage * pageSize + 1}–
                  {currentPage * pageSize + visibleStudents.length}
                  {' / '}{students.length}
                </span>

                <div>
                  <button
                    className="btn icon-btn"
                    type="button"
                    aria-label="Previous page"
                    disabled={currentPage === 0}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    ‹
                  </button>
                  <button
                    className="btn icon-btn"
                    type="button"
                    aria-label="Next page"
                    disabled={currentPage === maxPage}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    ›
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </main>
      ) : (
        <section className="login">
          <div className="panel card">
            <div className="eyebrow">InnoClass</div>
            <h1>Log in</h1>
            <p className="sub">
              Welcome back. Pick up where you left off.
            </p>

            <div className="alert" role="note">
              Demo: use any email and a password with 6 or more characters.
            </div>

            <form onSubmit={handleLogin} noValidate>
              <div className="field">
                <label htmlFor="email">Email</label>
                <div className="input">
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@university.edu"
                    value={email}
                    aria-invalid={!!emailError}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {emailError && <p className="err">{emailError}</p>}
              </div>

              <div className="field">
                <label htmlFor="pw">Password</label>
                <div className="input">
                  <input
                    id="pw"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="At least 6 characters"
                    value={password}
                    aria-invalid={!!passwordError}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    className="eye"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    👁
                  </button>
                </div>
                {passwordError && <p className="err">{passwordError}</p>}
              </div>

              <div className="row">
                <input
                  type="checkbox"
                  id="remember"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <label htmlFor="remember">Remember me</label>
              </div>

              <button className="btn primary w" type="submit">
                Log in
              </button>
            </form>

            <div className="or">or continue with</div>

            <button
              className="btn w"
              type="button"
              onClick={() => login('Google User')}
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.7 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
                <path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z" />
                <path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.3-5.6l-7.5-5.8c-2 1.4-4.7 2.2-7.8 2.2-6.3 0-11.6-4.1-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
              </svg>
              Continue with Google
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

export default App
