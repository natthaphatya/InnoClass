
import type { AuthUser } from '../types'

type HeaderProps = {
  user: AuthUser | null
  loading: boolean
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onMyCourses: () => void
  onLogout: () => void
  onLogoClick: () => void
}

function Header({
  user,
  loading,
  theme,
  onToggleTheme,
  onMyCourses,
  onLogout,
  onLogoClick,
}: HeaderProps) {
  return (
    <header className="top">
      <a className="logo" href="#home" onClick={onLogoClick}>
        Inno<span>Class</span>
      </a>

      <div className="theme-toggle" aria-label="เลือกธีม">
        <button
          type="button"
          className={theme === 'light' ? 'active' : ''}
          aria-label="Light mode"
          aria-pressed={theme === 'light'}
          disabled={theme === 'light'}
          onClick={onToggleTheme}
        >
          ☀
        </button>

        <button
          type="button"
          className={theme === 'dark' ? 'active' : ''}
          aria-label="Dark mode"
          aria-pressed={theme === 'dark'}
          disabled={theme === 'dark'}
          onClick={onToggleTheme}
        >
          ☾
        </button>
      </div>

      <button className="btn" type="button" onClick={onMyCourses}>
        My Courses
      </button>

      {user ? (
        <div className="menu-wrap">
          <details className="profile-details">
            <summary className="profile">
              {user.avatarUrl ? (
                <img
                  className="avatar google-avatar"
                  src={user.avatarUrl}
                  alt="Google profile"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="avatar">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              )}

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
                onClick={onLogout}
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
  )
}

export default Header
