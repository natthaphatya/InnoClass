import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import type { AuthUser, Course } from '../types'
import { supabase } from '../lib/supabaseClient'

type CourseRankingRow = {
  student_id: string
  display_name: string | null
  avatar_url: string | null
  total_score: number
  ranking: number
}

type DashboardProps = {
  user: AuthUser | null
  courses: Course[]
  loading: boolean
  courseLoading: boolean
  courseError: string
  onOpenCourse: (course: Course) => void
  onJoinCourse: (
    joinCode: string
  ) => Promise<{ error: string | null }>
}

function Dashboard({
  user,
  courses,
  loading,
  courseLoading,
  courseError,
  onOpenCourse,
  onJoinCourse,
}: DashboardProps) {
  const [joinModalOpen, setJoinModalOpen] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinMessage, setJoinMessage] = useState('')
  const [joinError, setJoinError] = useState('')
  const [rankingCourse, setRankingCourse] = useState<Course | null>(null)
  const [rankingRows, setRankingRows] = useState<CourseRankingRow[]>([])
  const [rankingLoading, setRankingLoading] = useState(false)
  const [rankingError, setRankingError] = useState('')

  useEffect(() => {
    if (!joinModalOpen) return

    function handleEscape(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape' && !joining) {
        setJoinModalOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [joinModalOpen, joining])

  useEffect(() => {
    if (!rankingCourse) return

    function handleEscape(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') {
        setRankingCourse(null)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [rankingCourse])

  async function openRanking(course: Course) {
    setRankingCourse(course)
    setRankingRows([])
    setRankingError('')
    setRankingLoading(true)

    const { data, error } = await supabase.rpc(
      'get_course_ranking_with_avatar',
      {
        p_course_id: course.id,
      }
    )

    if (error) {
      setRankingError(error.message)
      setRankingRows([])
    } else {
      setRankingRows((data ?? []) as CourseRankingRow[])
    }

    setRankingLoading(false)
  }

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

  function RankingAvatar({
    name,
    avatarUrl,
  }: {
    name: string
    avatarUrl: string | null
  }) {
    return avatarUrl ? (
      <img
        className="ranking-avatar"
        src={avatarUrl}
        alt={`รูปโปรไฟล์ ${name}`}
        referrerPolicy="no-referrer"
        onError={(e) => {
          e.currentTarget.style.display = 'none'
        }}
      />
    ) : (
      <span className="ranking-avatar ranking-avatar-fallback">
        {name.charAt(0).toUpperCase() || '?'}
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

  async function handleJoinCourse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    setJoinMessage('')
    setJoinError('')

    const code = joinCode.trim().toUpperCase()

    if (!code) {
      setJoinError('กรุณากรอกรหัสรายวิชา')
      return
    }

    setJoining(true)

    try {
      const result = await onJoinCourse(code)

      if (result.error) {
        setJoinError(result.error)
      } else {
        setJoinMessage('เข้าร่วมรายวิชาเรียบร้อยแล้ว')
        setJoinCode('')

        setTimeout(() => {
          setJoinModalOpen(false)
          setJoinMessage('')
        }, 1000)
      }
    } catch {
      setJoinError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setJoining(false)
    }
  }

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

                <div className="course-head-actions">
                  <span className="course-count">
                    {`${courses.length} courses`}
                  </span>

                  {user.role === 'student' && (
                    <button
                      type="button"
                      className="btn primary join-open-btn"
                      onClick={() => {
                        setJoinError('')
                        setJoinMessage('')
                        setJoinModalOpen(true)
                      }}
                    >
                      + Join Course
                    </button>
                  )}
                </div>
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
                  <h3>ยังไม่มีรายวิชา</h3>
                  <p>
                    {user.role === 'teacher'
                      ? 'รายวิชาที่คุณสร้างจะแสดงที่นี่'
                      : 'เข้าร่วมรายวิชาด้วยรหัสที่ได้รับจากอาจารย์'}
                  </p>
                </div>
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
                        <button
                          type="button"
                          className="ranking-open-btn"
                          onClick={(e) => {
                            e.stopPropagation()
                            void openRanking(course)
                          }}
                          onKeyDown={(e) => e.stopPropagation()}
                          aria-label={`ดูอันดับรายวิชา ${course.name}`}
                        >
                          Ranking
                        </button>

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

          {rankingCourse && (
            <div
              className="ranking-modal-overlay"
              onClick={() => setRankingCourse(null)}
            >
              <section
                className="ranking-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ranking-modal-title"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="ranking-modal-close"
                  aria-label="ปิดหน้าต่าง"
                  onClick={() => setRankingCourse(null)}
                >
                  ×
                </button>

                <div className="eyebrow">COURSE LEADERBOARD</div>
                <h2 id="ranking-modal-title">Ranking</h2>
                <p className="ranking-modal-description">
                  {rankingCourse.name} · คะแนนจริงตั้งแต่ 80 คะแนนขึ้นไป
                </p>

                {rankingLoading ? (
                  <div className="ranking-state">
                    กำลังโหลดอันดับ...
                  </div>
                ) : rankingError ? (
                  <div className="alert" role="alert">
                    โหลดอันดับไม่สำเร็จ: {rankingError}
                  </div>
                ) : rankingRows.length === 0 ? (
                  <div className="ranking-state">
                    ยังไม่มีนักศึกษาที่มีคะแนนถึง 80 คะแนน
                  </div>
                ) : (
                  <div className="ranking-table-wrap">
                    <table className="ranking-table">
                      <thead>
                        <tr>
                          <th>อันดับ</th>
                          <th>ชื่อนักศึกษา</th>
                          <th className="ranking-score-heading">คะแนน</th>
                        </tr>
                      </thead>

                      <tbody>
                        {rankingRows.map((row) => {
                          const name =
                            row.display_name || 'ไม่ระบุชื่อ'

                          return (
                            <tr key={row.student_id}>
                              <td className="ranking-position">
                                {row.ranking}
                              </td>

                              <td>
                                <div className="ranking-student">
                                  <RankingAvatar
                                    name={name}
                                    avatarUrl={row.avatar_url}
                                  />

                                  <span>{name}</span>
                                </div>
                              </td>

                              <td className="ranking-score">
                                {Number(row.total_score).toLocaleString(
                                  'th-TH',
                                  { maximumFractionDigits: 2 }
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {joinModalOpen && user.role === 'student' && (
            <div
              className="join-modal-overlay"
              onClick={() => {
                if (!joining) setJoinModalOpen(false)
              }}
            >
              <section
                className="join-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="join-modal-title"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="join-modal-close"
                  aria-label="Close"
                  disabled={joining}
                  onClick={() => setJoinModalOpen(false)}
                >
                  ×
                </button>

                <div className="join-modal-icon">+</div>

                <div className="eyebrow">COURSE ENROLLMENT</div>

                <h2 id="join-modal-title">
                  Join a Course
                </h2>

                <p className="join-modal-description">
                  กรอกรหัสรายวิชาที่ได้รับจากอาจารย์
                  เพื่อเข้าร่วมชั้นเรียน
                </p>

                <form onSubmit={handleJoinCourse}>
                  <label
                    className="join-modal-label"
                    htmlFor="join-course-code"
                  >
                    Course Code
                  </label>

                  <input
                    id="join-course-code"
                    type="text"
                    className="join-modal-input"
                    placeholder="เช่น CS69"
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value.toUpperCase())
                      setJoinError('')
                      setJoinMessage('')
                    }}
                    maxLength={30}
                    autoComplete="off"
                    autoFocus
                    disabled={joining}
                  />

                  {joinError && (
                    <div className="alert" role="alert">
                      {joinError}
                    </div>
                  )}

                  {joinMessage && (
                    <div className="join-success" role="status">
                      {joinMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn primary join-modal-submit"
                    disabled={joining || !joinCode.trim()}
                  >
                    {joining ? 'กำลังเข้าร่วม...' : 'Join Course'}
                  </button>
                </form>

                <button
                  type="button"
                  className="join-modal-cancel"
                  disabled={joining}
                  onClick={() => setJoinModalOpen(false)}
                >
                  ยกเลิก
                </button>
              </section>
            </div>
          )}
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