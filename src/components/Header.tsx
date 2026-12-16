
import type { AuthUser, AssignmentNotification } from '../types'

type HeaderProps = {
  user: AuthUser | null
  loading: boolean
  theme: 'light' | 'dark'
  notifications: AssignmentNotification[]
  unreadNotificationIds: string[]
  notificationLoading: boolean
  onNotificationClick: (notification: AssignmentNotification) => void
  onToggleTheme: () => void
  onMyCourses: () => void
  onAdminClick: () => void
  onActivateTeacher: () => void
  onLogout: () => void
  onLogoClick: () => void
}

function formatDueDate(date: string) {
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

function Header({
  user,
  loading,
  theme,
  notifications,
  unreadNotificationIds,
  notificationLoading,
  onNotificationClick,
  onToggleTheme,
  onMyCourses,
  onAdminClick,
  onActivateTeacher,
  onLogout,
  onLogoClick,
}: HeaderProps) {
  const unreadCount = unreadNotificationIds.length

  const roleLabel =
    user?.role === 'admin'
      ? 'Administrator'
      : user?.role === 'teacher'
        ? 'Teacher'
        : 'Student'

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

      {user?.role === 'student' && (
        <details className="notification-details">
          <summary
            className="notification-button"
            aria-label={`การแจ้งเตือนที่ยังไม่อ่าน ${unreadCount} รายการ`}
          >
            <span className="notification-bell">♧</span>

            {unreadCount > 0 && (
              <span className="notification-count">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </summary>

          <div className="notification-menu">
            <div className="notification-heading">
              <strong>การแจ้งเตือน</strong>
              <span>{notifications.length} รายการ</span>
            </div>

            {notificationLoading ? (
              <div className="notification-empty">
                กำลังโหลดการแจ้งเตือน...
              </div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">
                ไม่มีงานใกล้ถึงกำหนดส่ง
              </div>
            ) : (
              <div className="notification-list">
                {notifications.map((notification) => {
                  const isUnread = unreadNotificationIds.includes(
                    notification.id
                  )

                  return (
                    <button
                      key={notification.id}
                      type="button"
                      className={`notification-item ${
                        isUnread ? 'unread' : 'read'
                      }`}
                      onClick={(event) => {
                        event.currentTarget
                          .closest('details')
                          ?.removeAttribute('open')

                        onNotificationClick(notification)
                      }}
                    >
                      {isUnread && (
                        <span className="notification-item-dot" />
                      )}

                      <span className="notification-item-content">
                        <strong>{notification.title}</strong>
                        <span>{notification.course_name}</span>
                        <small>
                          กำหนดส่ง {formatDueDate(notification.due_at)}
                        </small>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </details>
      )}

      {user?.role === 'admin' ? (
        <button
          className="btn"
          type="button"
          onClick={onAdminClick}
        >
          Admin Dashboard
        </button>
      ) : user ? (
        <button
          className="btn"
          type="button"
          onClick={onMyCourses}
        >
          My Courses
        </button>
      ) : null}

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
                <small>{roleLabel}</small>
              </div>

              {user.role === 'student' && (
                <button
                  className="btn w"
                  type="button"
                  onClick={() => {
                    document
                      .querySelector('.profile-details')
                      ?.removeAttribute('open')

                    onActivateTeacher()
                  }}
                >
                  Activate Teacher Account
                </button>
              )}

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
