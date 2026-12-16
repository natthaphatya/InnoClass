
import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import type { AuthUser, Course } from '../types'
import { supabase } from '../lib/supabaseClient'

type CourseWithArchive = Course & {
  is_archived?: boolean
  teacher_id?: string
}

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

type CourseAction = 'archive' | 'restore' | 'delete'

function Dashboard({
  user,
  courses,
  loading,
  courseLoading,
  courseError,
  onOpenCourse,
  onJoinCourse,
}: DashboardProps) {
  const [displayCourses, setDisplayCourses] = useState<CourseWithArchive[]>(
    courses as CourseWithArchive[]
  )

  const [archivedCourses, setArchivedCourses] = useState<CourseWithArchive[]>([])
  const [archivedLoading, setArchivedLoading] = useState(false)
  const [archiveError, setArchiveError] = useState('')

  const [pendingCourse, setPendingCourse] = useState<CourseWithArchive | null>(null)
  const [pendingAction, setPendingAction] = useState<CourseAction | null>(null)
  const [courseActionLoading, setCourseActionLoading] = useState(false)
  const [courseActionError, setCourseActionError] = useState('')

  const [joinModalOpen, setJoinModalOpen] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinMessage, setJoinMessage] = useState('')
  const [joinError, setJoinError] = useState('')

  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [courseName, setCourseName] = useState('')
  const [courseDescription, setCourseDescription] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createMessage, setCreateMessage] = useState('')

  const [rankingCourse, setRankingCourse] = useState<Course | null>(null)
  const [rankingRows, setRankingRows] = useState<CourseRankingRow[]>([])
  const [rankingLoading, setRankingLoading] = useState(false)
  const [rankingError, setRankingError] = useState('')

  const isAdmin = user?.role === 'admin'
  const isTeacher = user?.role === 'teacher'
  const canManageCourses = isAdmin || isTeacher

  const activeCourses = displayCourses.filter(
    (course) => !course.is_archived
  )

  useEffect(() => {
    setDisplayCourses(courses as CourseWithArchive[])
  }, [courses])

  async function loadArchivedCourses() {
    if (!user || !canManageCourses) {
      setArchivedCourses([])
      return
    }

    setArchivedLoading(true)
    setArchiveError('')

    let query = supabase
      .from('courses')
      .select('*')
      .eq('is_archived', true)

    if (isTeacher) {
      query = query.eq('teacher_id', user.id)
    }

    const { data, error } = await query.order('created_at', {
      ascending: false,
    })

    if (error) {
      setArchiveError(error.message)
      setArchivedCourses([])
    } else {
      setArchivedCourses((data ?? []) as CourseWithArchive[])
    }

    setArchivedLoading(false)
  }

  useEffect(() => {
    void loadArchivedCourses()
  }, [user?.id, user?.role])

  useEffect(() => {
    if (!joinModalOpen && !createModalOpen && !pendingCourse) return

    function handleEscape(e: globalThis.KeyboardEvent) {
      if (
        e.key === 'Escape' &&
        !joining &&
        !creating &&
        !courseActionLoading
      ) {
        setJoinModalOpen(false)
        setCreateModalOpen(false)
        setPendingCourse(null)
        setPendingAction(null)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [
    joinModalOpen,
    createModalOpen,
    pendingCourse,
    joining,
    creating,
    courseActionLoading,
  ])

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

  // Admin จัดการได้ทุกวิชา
  // Teacher จัดการได้เฉพาะวิชาที่ตัวเองเป็นเจ้าของ
  function canManageCourse(course: CourseWithArchive) {
    if (isAdmin) return true
    return isTeacher && course.teacher_id === user?.id
  }

  function openCourseAction(
    course: CourseWithArchive,
    action: CourseAction
  ) {
    if (!canManageCourse(course)) return

    setPendingCourse(course)
    setPendingAction(action)
    setCourseActionError('')
  }

  async function confirmCourseAction() {
    if (!pendingCourse || !pendingAction) return

    if (!canManageCourse(pendingCourse)) {
      setCourseActionError('คุณไม่มีสิทธิ์จัดการรายวิชานี้')
      return
    }

    setCourseActionLoading(true)
    setCourseActionError('')

    if (pendingAction === 'delete') {
      const { error } = await supabase.rpc('delete_course', {
        p_course_id: pendingCourse.id,
      })

      if (error) {
        setCourseActionError(error.message)
        setCourseActionLoading(false)
        return
      }

      setDisplayCourses((previous) =>
        previous.filter((course) => course.id !== pendingCourse.id)
      )

      setArchivedCourses((previous) =>
        previous.filter((course) => course.id !== pendingCourse.id)
      )

      setPendingCourse(null)
      setPendingAction(null)
      setCourseActionLoading(false)
      return
    }

    const rpcName =
      pendingAction === 'archive'
        ? 'archive_course'
        : 'restore_course'

    const { error } = await supabase.rpc(rpcName, {
      p_course_id: pendingCourse.id,
    })

    if (error) {
      setCourseActionError(error.message)
      setCourseActionLoading(false)
      return
    }

    if (pendingAction === 'archive') {
      setDisplayCourses((previous) =>
        previous.filter((course) => course.id !== pendingCourse.id)
      )

      setArchivedCourses((previous) => [
        { ...pendingCourse, is_archived: true },
        ...previous.filter((course) => course.id !== pendingCourse.id),
      ])
    } else {
      setArchivedCourses((previous) =>
        previous.filter((course) => course.id !== pendingCourse.id)
      )

      setDisplayCourses((previous) => [
        ...previous.filter((course) => course.id !== pendingCourse.id),
        { ...pendingCourse, is_archived: false },
      ])
    }

    setPendingCourse(null)
    setPendingAction(null)
    setCourseActionLoading(false)
  }

  async function handleCreateCourse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    setCreateError('')
    setCreateMessage('')

    if (!user || !canManageCourses) {
      setCreateError('คุณไม่มีสิทธิ์สร้างรายวิชา')
      return
    }

    const name = courseName.trim()
    const description = courseDescription.trim()

    if (!name) {
      setCreateError('กรุณากรอกชื่อรายวิชา')
      return
    }

    setCreating(true)

    try {
      const { data, error } = await supabase
        .from('courses')
        .insert({
          name,
          description: description || null,
          teacher_id: user.id,
        })
        .select('*')
        .single()

      if (error) {
        setCreateError(error.message)
        return
      }

      const newCourse = data as CourseWithArchive

      setDisplayCourses((previous) => [
        ...previous,
        newCourse,
      ])

      setCreateMessage('สร้างรายวิชาเรียบร้อยแล้ว')
      setCourseName('')
      setCourseDescription('')

      setTimeout(() => {
        setCreateModalOpen(false)
        setCreateMessage('')
      }, 1000)
    } catch {
      setCreateError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง')
    } finally {
      setCreating(false)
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

  const dashboardTitle = isAdmin
    ? 'Admin Dashboard'
    : isTeacher
      ? 'Teacher Dashboard'
      : 'Student Dashboard'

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
              <div className="eyebrow">{dashboardTitle}</div>

              <h1>Welcome back, {user.name}</h1>

              <p>
                {isAdmin
                  ? 'Manage all courses and monitor the learning system.'
                  : isTeacher
                    ? 'Manage your course and keep track of your students.'
                    : 'View your courses and follow your learning progress.'}
              </p>
            </div>

            <div className="role-label">
              {isAdmin ? 'ADMIN' : isTeacher ? 'TEACHER' : 'STUDENT'}
            </div>
          </section>

          <div className="dashboard-grid">
            <section className="panel" id="courses">
              <div className="head">
                <div>
                  <div className="eyebrow">Learning</div>
                  <h2>
                    {isAdmin
                      ? 'All Courses'
                      : isTeacher
                        ? 'My Courses'
                        : 'Enrolled Courses'}
                  </h2>
                </div>

                <div className="course-head-actions">
                  <span className="course-count">
                    {`${activeCourses.length} courses`}
                  </span>

                  {canManageCourses && (
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        setCreateError('')
                        setCreateMessage('')
                        setCreateModalOpen(true)
                      }}
                    >
                      + Create Course
                    </button>
                  )}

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
              ) : activeCourses.length === 0 ? (
                <div className="empty-state">
                  <h3>ยังไม่มีรายวิชา</h3>
                  <p>
                    {canManageCourses
                      ? 'กด Create Course เพื่อสร้างรายวิชา'
                      : 'เข้าร่วมรายวิชาด้วยรหัสที่ได้รับจากอาจารย์'}
                  </p>
                </div>
              ) : (
                <div className="course-list">
                  {activeCourses.map((course, index) => (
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
                          {course.description || 'No course description'}
                        </div>

                        <div className="meta course-id">
                          Course ID: {course.id}
                        </div>

                        {isAdmin && (
                          <div className="meta">
                            Owner: {course.teacher_id || 'ไม่ระบุ'}
                          </div>
                        )}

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

                        {canManageCourse(course) && (
                          <>
                            <button
                              type="button"
                              className="ranking-open-btn"
                              onClick={(e) => {
                                e.stopPropagation()
                                openCourseAction(course, 'archive')
                              }}
                              onKeyDown={(e) => e.stopPropagation()}
                            >
                              Archive
                            </button>

                            <button
                              type="button"
                              className="ranking-open-btn delete-course-btn"
                              onClick={(e) => {
                                e.stopPropagation()
                                openCourseAction(course, 'delete')
                              }}
                              onKeyDown={(e) => e.stopPropagation()}
                              aria-label={`ลบรายวิชา ${course.name}`}
                            >
                              Delete
                            </button>
                          </>
                        )}

                        <span className="course-status">
                          {isAdmin ? 'Management' : isTeacher ? 'Teaching' : 'Enrolled'}
                        </span>

                        <span className="course-arrow" aria-hidden="true">
                          →
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {canManageCourses && (
                <section className="archived-courses-section">
                  <div className="head">
                    <div>
                      <div className="eyebrow">COURSE MANAGEMENT</div>
                      <h2>Archived Courses</h2>
                    </div>

                    <span className="course-count">
                      {archivedCourses.length} archived
                    </span>
                  </div>

                  {archivedLoading ? (
                    <div className="empty-state">
                      กำลังโหลดคลาสที่เก็บไว้...
                    </div>
                  ) : archiveError ? (
                    <div className="alert" role="alert">
                      โหลด Archived Courses ไม่สำเร็จ: {archiveError}
                    </div>
                  ) : archivedCourses.length === 0 ? (
                    <div className="empty-state">
                      ยังไม่มีรายวิชาที่ถูก Archive
                    </div>
                  ) : (
                    <div className="course-list">
                      {archivedCourses.map((course, index) => (
                        <article className="course" key={course.id}>
                          <div className="num">
                            {String(index + 1).padStart(2, '0')}
                          </div>

                          <div className="course-info">
                            <h3>{course.name}</h3>

                            <div className="meta">
                              {course.description || 'No course description'}
                            </div>

                            <div className="meta course-id">
                              Course ID: {course.id}
                            </div>

                            {isAdmin && (
                              <div className="meta">
                                Owner: {course.teacher_id || 'ไม่ระบุ'}
                              </div>
                            )}

                            <div className="course-open-hint">
                              Archived Course
                            </div>
                          </div>

                          <div className="course-action">
                            {canManageCourse(course) && (
                              <>
                                <button
                                  type="button"
                                  className="ranking-open-btn"
                                  onClick={() =>
                                    openCourseAction(course, 'restore')
                                  }
                                >
                                  Restore
                                </button>

                                <button
                                  type="button"
                                  className="ranking-open-btn delete-course-btn"
                                  onClick={() =>
                                    openCourseAction(course, 'delete')
                                  }
                                  aria-label={`ลบรายวิชา ${course.name}`}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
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
                <b>{isAdmin ? 'Admin' : isTeacher ? 'Teacher' : 'Student'}</b>
              </div>

              <div className="account-role">
                <span>My courses</span>
                <b>{activeCourses.length}</b>
              </div>
            </aside>
          </div>

          {pendingCourse && pendingAction && (
            <div
              className="join-modal-overlay"
              onClick={() => {
                if (!courseActionLoading) {
                  setPendingCourse(null)
                  setPendingAction(null)
                }
              }}
            >
              <section
                className="join-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="course-action-title"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="join-modal-close"
                  aria-label="Close"
                  disabled={courseActionLoading}
                  onClick={() => {
                    setPendingCourse(null)
                    setPendingAction(null)
                  }}
                >
                  ×
                </button>

                <div className="eyebrow">COURSE MANAGEMENT</div>

                <h2 id="course-action-title">
                  {pendingAction === 'archive'
                    ? 'Archive Course?'
                    : pendingAction === 'restore'
                      ? 'Restore Course?'
                      : 'Delete Course Permanently?'}
                </h2>

                <p className="join-modal-description">
                  {pendingAction === 'archive'
                    ? `ต้องการ Archive รายวิชา "${pendingCourse.name}" ใช่หรือไม่? รายวิชาจะถูกซ่อนจากหน้าหลัก แต่ข้อมูลนักศึกษา งาน และคะแนนจะยังคงอยู่`
                    : pendingAction === 'restore'
                      ? `ต้องการนำรายวิชา "${pendingCourse.name}" กลับมาใช้งานใช่หรือไม่?`
                      : `คุณกำลังจะลบรายวิชา "${pendingCourse.name}" อย่างถาวร งาน คะแนน การลงทะเบียน และรายชื่ออาจารย์ร่วมสอนที่เกี่ยวข้องจะถูกลบทั้งหมด การดำเนินการนี้ไม่สามารถย้อนกลับได้`}
                </p>

                {pendingAction === 'delete' && (
                  <div className="alert" role="alert">
                    คำเตือน: ข้อมูลที่ถูกลบจะไม่สามารถกู้คืนได้
                  </div>
                )}

                {courseActionError && (
                  <div className="alert" role="alert">
                    {courseActionError}
                  </div>
                )}

                <button
                  type="button"
                  className="btn primary join-modal-submit"
                  disabled={courseActionLoading}
                  onClick={() => void confirmCourseAction()}
                >
                  {courseActionLoading
                    ? 'กำลังดำเนินการ...'
                    : pendingAction === 'archive'
                      ? 'ยืนยัน Archive'
                      : pendingAction === 'restore'
                        ? 'ยืนยัน Restore'
                        : 'ยืนยันลบถาวร'}
                </button>

                <button
                  type="button"
                  className="join-modal-cancel"
                  disabled={courseActionLoading}
                  onClick={() => {
                    setPendingCourse(null)
                    setPendingAction(null)
                  }}
                >
                  ยกเลิก
                </button>
              </section>
            </div>
          )}

          {createModalOpen && canManageCourses && (
            <div
              className="join-modal-overlay"
              onClick={() => {
                if (!creating) setCreateModalOpen(false)
              }}
            >
              <section
                className="join-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-course-title"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="join-modal-close"
                  aria-label="Close"
                  disabled={creating}
                  onClick={() => setCreateModalOpen(false)}
                >
                  ×
                </button>

                <div className="join-modal-icon">+</div>

                <div className="eyebrow">COURSE MANAGEMENT</div>

                <h2 id="create-course-title">Create Course</h2>

                <p className="join-modal-description">
                  {isAdmin
                    ? 'สร้างรายวิชาใหม่ในระบบ'
                    : 'สร้างรายวิชาใหม่สำหรับนักศึกษาของคุณ'}
                </p>

                <form onSubmit={handleCreateCourse}>
                  <label className="join-modal-label" htmlFor="new-course-name">
                    Course Name
                  </label>

                  <input
                    id="new-course-name"
                    type="text"
                    className="join-modal-input"
                    placeholder="เช่น Computer Science"
                    value={courseName}
                    onChange={(e) => {
                      setCourseName(e.target.value)
                      setCreateError('')
                    }}
                    maxLength={100}
                    autoComplete="off"
                    autoFocus
                    disabled={creating}
                  />

                  <label
                    className="join-modal-label"
                    htmlFor="new-course-description"
                  >
                    Description
                  </label>

                  <textarea
                    id="new-course-description"
                    className="join-modal-input"
                    placeholder="รายละเอียดรายวิชา (ไม่บังคับ)"
                    value={courseDescription}
                    onChange={(e) => {
                      setCourseDescription(e.target.value)
                      setCreateError('')
                    }}
                    rows={4}
                    maxLength={500}
                    disabled={creating}
                  />

                  {createError && (
                    <div className="alert" role="alert">
                      {createError}
                    </div>
                  )}

                  {createMessage && (
                    <div className="join-success" role="status">
                      {createMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn primary join-modal-submit"
                    disabled={creating || !courseName.trim()}
                  >
                    {creating ? 'กำลังสร้าง...' : 'Create Course'}
                  </button>
                </form>

                <button
                  type="button"
                  className="join-modal-cancel"
                  disabled={creating}
                  onClick={() => setCreateModalOpen(false)}
                >
                  ยกเลิก
                </button>
              </section>
            </div>
          )}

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
                  <div className="ranking-state">กำลังโหลดอันดับ...</div>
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
                          const name = row.display_name || 'ไม่ระบุชื่อ'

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

                <h2 id="join-modal-title">Join a Course</h2>

                <p className="join-modal-description">
                  กรอกรหัสรายวิชาที่ได้รับจากอาจารย์
                  เพื่อเข้าร่วมชั้นเรียน
                </p>

                <form onSubmit={handleJoinCourse}>
                  <label className="join-modal-label" htmlFor="join-course-code">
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
  )
}

export default Dashboard
