
import type { KeyboardEvent } from 'react'
import type { AuthUser, Course } from '../types'

type DashboardProps = {
  user: AuthUser | null
  courses: Course[]
  loading: boolean
  courseLoading: boolean
  courseError: string
  onOpenCourse: (course: Course) => void
}

function Dashboard({
  user,
  courses,
  loading,
  courseLoading,
  courseError,
  onOpenCourse,
}: DashboardProps) {
  function Avatar() {
    return user?.avatarUrl ? (
      <img
        className="account-avatar google-avatar"
        src={user.avatarUrl}
        alt="Google profile"
        referrerPolicy="no-referrer"
      />
    ) : (
      <span className="account-avatar">
        {user?.name.charAt(0).toUpperCase()}
      </span>
    )
  }

  function handleCourseKeyDown(
    e: KeyboardEvent<HTMLElement>,
    course: Course
  ) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onOpenCourse(course)
    }
  }

  const showDemoCourse =
    user?.role === 'student' &&
    courses.length === 0 &&
    !courseLoading &&
    !courseError

  return (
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
                  {showDemoCourse
                    ? '1 demo course'
                    : `${courses.length} courses`}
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
                user.role === 'student' ? (
                  <div className="course-list">
                    <article className="course">
                      <div className="num">01</div>

                      <div className="course-info">
                        <h3>Innovation</h3>

                        <div className="meta">
                          แนวคิดสู่นวัตกรรม
                        </div>

                        <div className="meta">
                          Explore ideas, creativity, and innovation.
                        </div>

                        <div className="course-open-hint">
                          รายวิชาตัวอย่างสำหรับแสดงผล
                        </div>
                      </div>

                      <div className="course-action">
                        <span className="course-status">
                          Demo
                        </span>
                      </div>
                    </article>
                  </div>
                ) : (
                  <div className="empty-state">
                    <h3>ยังไม่มีรายวิชา</h3>
                    <p>รายวิชาที่คุณสร้างจะแสดงที่นี่</p>
                  </div>
                )
              ) : (
                <div className="course-list">
                  {courses.map((course, index) => (
                    <article
                      className="course course-clickable"
                      key={course.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`เปิดรายวิชา ${course.name}`}
                      onClick={() => onOpenCourse(course)}
                      onKeyDown={(e) =>
                        handleCourseKeyDown(e, course)
                      }
                    >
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

                        <div className="course-open-hint">
                          คลิกเพื่อดูรายละเอียดรายวิชา
                        </div>
                      </div>

                      <div className="course-action">
                        <span className="course-status">
                          {user.role === 'teacher'
                            ? 'Teaching'
                            : 'Enrolled'}
                        </span>

                        <span
                          className="course-arrow"
                          aria-hidden="true"
                        >
                          →
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <aside className="panel account-panel">
              <div className="eyebrow">Account</div>
              <h2>My Profile</h2>

              <Avatar />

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
            <div className="eyebrow">
              For students and teachers
            </div>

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
  )
}

export default Dashboard
