
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Overview = {
  total_users: number
  student_count: number
  teacher_count: number
  admin_count: number
}

type AdminUser = {
  user_id: string
  display_name: string | null
  user_role: 'student' | 'teacher' | 'admin'
  user_email: string
  avatar_url: string | null
  joined_at: string
}

type ActiveInvite = {
  invite_id: string
  invite_code: string
}

type Course = {
  id: string
  name: string
  teacher_id: string
}

type CourseTeacher = {
  id: string
  course_id: string
  teacher_id: string
}

type UserAvatarProps = {
  name: string | null
  avatarUrl: string | null
}

type AdminDashboardProps = {
  onOpenCourse: (courseId: string) => void
}

type ConfirmAction =
  | {
      type: 'change-role'
      userId: string
      role: 'student' | 'teacher'
      message: string
    }
  | {
      type: 'remove-teacher'
      teacher: CourseTeacher
      message: string
    }
  | {
      type: 'deactivate-invite'
      message: string
    }

function UserAvatar({ name, avatarUrl }: UserAvatarProps) {
  const [imageError, setImageError] = useState(false)
  const initial = (name || '?').charAt(0).toUpperCase()

  if (!avatarUrl || imageError) {
    return <span className="admin-user-avatar">{initial}</span>
  }

  return (
    <img
      className="admin-user-avatar"
      src={avatarUrl}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setImageError(true)}
    />
  )
}

function formatDate(date: string) {
  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) return 'ไม่ระบุ'

  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

function AdminDashboard({ onOpenCourse }: AdminDashboardProps) {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [allTeachers, setAllTeachers] = useState<AdminUser[]>([])
  const [activeInvite, setActiveInvite] = useState<ActiveInvite | null>(null)

  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [courseTeachers, setCourseTeachers] = useState<CourseTeacher[]>([])
  const [selectedTeacherId, setSelectedTeacherId] = useState('')

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [courseLoading, setCourseLoading] = useState(false)
  const [savingTeacher, setSavingTeacher] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [confirmAction, setConfirmAction] =
    useState<ConfirmAction | null>(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const selectedCourse = courses.find(
    (course) => course.id === selectedCourseId
  )

  const assignedTeacherIds = courseTeachers.map(
    (teacher) => teacher.teacher_id
  )

  const availableTeachers = allTeachers.filter(
    (teacher) =>
      teacher.user_id !== selectedCourse?.teacher_id &&
      !assignedTeacherIds.includes(teacher.user_id)
  )

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 350)

    return () => window.clearTimeout(timer)
  }, [search])

  const loadCourseTeachers = useCallback(async (courseId: string) => {
    if (!courseId) {
      setCourseTeachers([])
      return
    }

    setCourseLoading(true)

    const { data, error } = await supabase
      .from('course_teachers')
      .select('id, course_id, teacher_id')
      .eq('course_id', courseId)

    if (error) {
      setError(error.message)
      setCourseTeachers([])
    } else {
      setCourseTeachers((data ?? []) as CourseTeacher[])
    }

    setCourseLoading(false)
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [
        overviewResult,
        usersResult,
        allUsersResult,
        inviteResult,
        coursesResult,
      ] = await Promise.all([
        supabase.rpc('admin_get_overview'),
        supabase.rpc('admin_list_users', {
          p_search: debouncedSearch || null,
        }),
        supabase.rpc('admin_list_users', {
          p_search: null,
        }),
        supabase.rpc('admin_get_active_teacher_invite'),
        supabase
          .from('courses')
          .select('id, name, teacher_id')
          .order('name', { ascending: true }),
      ])

      if (overviewResult.error) throw overviewResult.error
      if (usersResult.error) throw usersResult.error
      if (allUsersResult.error) throw allUsersResult.error
      if (inviteResult.error) throw inviteResult.error
      if (coursesResult.error) throw coursesResult.error

      const overviewData = overviewResult.data

      setOverview(
        Array.isArray(overviewData)
          ? overviewData[0] ?? null
          : overviewData
      )

      setUsers((usersResult.data ?? []) as AdminUser[])

      const allUsers = (allUsersResult.data ?? []) as AdminUser[]

      setAllTeachers(
        allUsers.filter((user) => user.user_role === 'teacher')
      )

      const inviteData = inviteResult.data

      setActiveInvite(
        Array.isArray(inviteData)
          ? inviteData[0] ?? null
          : inviteData
      )

      const courseData = (coursesResult.data ?? []) as Course[]

      setCourses(courseData)

      setSelectedCourseId((current) => {
        if (
          current &&
          courseData.some((course) => course.id === current)
        ) {
          return current
        }

        return courseData[0]?.id ?? ''
      })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้'
      )
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    void loadCourseTeachers(selectedCourseId)
  }, [selectedCourseId, loadCourseTeachers])

  function changeRole(
    userId: string,
    role: 'student' | 'teacher'
  ) {
    setError('')
    setSuccess('')

    setConfirmAction({
      type: 'change-role',
      userId,
      role,
      message: `ต้องการเปลี่ยน Role ของผู้ใช้นี้เป็น ${role.toUpperCase()} ใช่หรือไม่?`,
    })
  }

  async function addCourseTeacher() {
    if (!selectedCourseId || !selectedTeacherId) return

    setError('')
    setSuccess('')
    setSavingTeacher(true)

    try {
      const { error } = await supabase
        .from('course_teachers')
        .insert({
          course_id: selectedCourseId,
          teacher_id: selectedTeacherId,
        })

      if (error) throw error

      setSuccess('เพิ่มผู้สอนร่วมสำเร็จ')
      setSelectedTeacherId('')

      await loadCourseTeachers(selectedCourseId)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถเพิ่มผู้สอนได้'
      )
    } finally {
      setSavingTeacher(false)
    }
  }

  function removeCourseTeacher(teacher: CourseTeacher) {
    const user = allTeachers.find(
      (item) => item.user_id === teacher.teacher_id
    )

    setError('')
    setSuccess('')

    setConfirmAction({
      type: 'remove-teacher',
      teacher,
      message: `ต้องการนำ ${user?.display_name || 'ครูคนนี้'} ออกจากรายวิชานี้ใช่หรือไม่?`,
    })
  }

  async function createInvite() {
    if (activeInvite) return

    setError('')
    setSuccess('')
    setCreating(true)

    try {
      const { data, error } = await supabase.rpc(
        'admin_create_teacher_invite'
      )

      if (error) throw error

      const result = Array.isArray(data) ? data[0] : data

      if (!result?.invite_code || !result?.invite_id) {
        setError('ไม่พบข้อมูลรหัสเชิญที่สร้าง')
        return
      }

      setActiveInvite({
        invite_id: result.invite_id,
        invite_code: result.invite_code,
      })

      setSuccess('สร้างรหัสเชิญครูสำเร็จ')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถสร้างรหัสเชิญได้'
      )
    } finally {
      setCreating(false)
    }
  }

  function deactivateInvite() {
    if (!activeInvite) return

    setError('')
    setSuccess('')

    setConfirmAction({
      type: 'deactivate-invite',
      message: 'ต้องการปิดใช้งานรหัสเชิญนี้ใช่หรือไม่?',
    })
  }

  async function executeConfirmAction() {
    if (!confirmAction || confirmLoading) return

    setConfirmLoading(true)
    setError('')
    setSuccess('')

    try {
      if (confirmAction.type === 'change-role') {
        const { error } = await supabase.rpc('admin_set_user_role', {
          p_user_id: confirmAction.userId,
          p_role: confirmAction.role,
        })

        if (error) throw error

        setSuccess('เปลี่ยน Role สำเร็จ')
        setConfirmAction(null)
        await loadData()
      } else if (confirmAction.type === 'remove-teacher') {
        const { error } = await supabase
          .from('course_teachers')
          .delete()
          .eq('id', confirmAction.teacher.id)

        if (error) throw error

        setSuccess('นำผู้สอนออกจากรายวิชาแล้ว')
        setConfirmAction(null)
        await loadCourseTeachers(selectedCourseId)
      } else if (confirmAction.type === 'deactivate-invite') {
        if (!activeInvite) return

        const { error } = await supabase.rpc(
          'admin_revoke_teacher_invite',
          {
            p_invite_id: activeInvite.invite_id,
          }
        )

        if (error) throw error

        setActiveInvite(null)
        setSuccess('ปิดใช้งานรหัสเชิญแล้ว')
        setConfirmAction(null)
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ'
      )
    } finally {
      setConfirmLoading(false)
    }
  }

  async function copyInviteCode() {
    if (!activeInvite) return

    try {
      await navigator.clipboard.writeText(activeInvite.invite_code)
      setSuccess('คัดลอกรหัสเชิญแล้ว')
      setError('')
    } catch {
      setError('ไม่สามารถคัดลอกรหัสได้ กรุณาคัดลอกด้วยตนเอง')
    }
  }

  function getTeacherName(userId: string) {
    return (
      allTeachers.find((teacher) => teacher.user_id === userId)
        ?.display_name || 'ไม่ระบุชื่อ'
    )
  }

  function getTeacherEmail(userId: string) {
    return (
      allTeachers.find((teacher) => teacher.user_id === userId)
        ?.user_email || ''
    )
  }

  return (
    <main className="admin-page">
      <div className="admin-container">
        <header className="admin-heading">
          <div>
            <span className="admin-eyebrow">
              INNOCLASS CONTROL PANEL
            </span>
            <h1>Admin Dashboard</h1>
            <p>จัดการผู้ใช้งานและสิทธิ์การเข้าถึงระบบ</p>
          </div>

          <button
            type="button"
            className="btn"
            onClick={() => void loadData()}
            disabled={loading}
          >
            {loading ? 'กำลังโหลด...' : '↻ Refresh'}
          </button>
        </header>

        {error && (
          <div className="admin-message admin-message-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="admin-message admin-message-success" role="status">
            {success}
          </div>
        )}

        {/* Overview */}
        <section className="admin-section">
          <div className="admin-section-title">
            <div>
              <span className="admin-section-kicker">STATISTICS</span>
              <h2>Overview</h2>
              <p>ภาพรวมบัญชีผู้ใช้งานในระบบ</p>
            </div>
          </div>

          <div className="admin-stats">
            <article className="admin-stat-card admin-stat-total">
              <span className="admin-stat-icon">◎</span>
              <div>
                <span>Total Users</span>
                <strong>{overview?.total_users ?? '—'}</strong>
                <small>ผู้ใช้งานทั้งหมด</small>
              </div>
            </article>

            <article className="admin-stat-card">
              <span className="admin-stat-icon">♙</span>
              <div>
                <span>Students</span>
                <strong>{overview?.student_count ?? '—'}</strong>
                <small>นักศึกษา</small>
              </div>
            </article>

            <article className="admin-stat-card">
              <span className="admin-stat-icon">▤</span>
              <div>
                <span>Teachers</span>
                <strong>{overview?.teacher_count ?? '—'}</strong>
                <small>อาจารย์</small>
              </div>
            </article>

            <article className="admin-stat-card">
              <span className="admin-stat-icon">◆</span>
              <div>
                <span>Admins</span>
                <strong>{overview?.admin_count ?? '—'}</strong>
                <small>ผู้ดูแลระบบ</small>
              </div>
            </article>
          </div>
        </section>

        {/* All Courses */}
        <section className="admin-section admin-content-card">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">COURSE MANAGEMENT</span>
              <h2>All Courses</h2>
              <p>เลือกรายวิชาเพื่อเข้าไปจัดการข้อมูล คะแนน และงาน</p>
            </div>

            <span className="admin-count">
              {courses.length} Courses
            </span>
          </div>

          {loading ? (
            <p className="admin-empty">กำลังโหลดรายวิชา...</p>
          ) : courses.length === 0 ? (
            <p className="admin-empty">ยังไม่มีรายวิชาในระบบ</p>
          ) : (
            <div className="admin-course-list">
              {courses.map((course) => (
                <article
                  className="admin-course-item"
                  key={course.id}
                >
                  <div className="admin-course-item-info">
                    <strong>{course.name}</strong>
                    <span>
                      เจ้าของรายวิชา: {getTeacherName(course.teacher_id)}
                    </span>
                    <small>{getTeacherEmail(course.teacher_id)}</small>
                  </div>

                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => onOpenCourse(course.id)}
                  >
                    จัดการรายวิชา →
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* User Management */}
        <section className="admin-section admin-content-card">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">ACCOUNTS</span>
              <h2>User Management</h2>
              <p>ค้นหาและจัดการสิทธิ์ของผู้ใช้งาน</p>
            </div>

            <span className="admin-count">{users.length} Users</span>
          </div>

          <div className="admin-search-wrap">
            <span aria-hidden="true">⌕</span>
            <input
              className="admin-search"
              type="search"
              placeholder="ค้นหาด้วยชื่อหรืออีเมล..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          {loading ? (
            <p className="admin-empty">กำลังโหลดข้อมูล...</p>
          ) : users.length === 0 ? (
            <p className="admin-empty">ไม่พบผู้ใช้งาน</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ผู้ใช้งาน</th>
                    <th>Role</th>
                    <th>วันที่สมัคร</th>
                    <th>จัดการ</th>
                  </tr>
                </thead>

                <tbody>
                  {users.map((item) => (
                    <tr key={item.user_id}>
                      <td>
                        <div className="admin-user">
                          <UserAvatar
                            name={item.display_name}
                            avatarUrl={item.avatar_url}
                          />

                          <div className="admin-user-info">
                            <strong>
                              {item.display_name || 'ไม่ระบุชื่อ'}
                            </strong>
                            <small>{item.user_email}</small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`admin-role admin-role-${item.user_role}`}
                        >
                          {item.user_role.toUpperCase()}
                        </span>
                      </td>

                      <td className="admin-date">
                        {formatDate(item.joined_at)}
                      </td>

                      <td>
                        {item.user_role === 'admin' ? (
                          <span className="admin-protected">
                            Protected
                          </span>
                        ) : (
                          <select
                            className="admin-role-select"
                            value={item.user_role}
                            onChange={(event) =>
                              changeRole(
                                item.user_id,
                                event.target.value as
                                  | 'student'
                                  | 'teacher'
                              )
                            }
                          >
                            <option value="student">Student</option>
                            <option value="teacher">Teacher</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Course Teacher Management */}
        <section className="admin-section admin-content-card">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">COURSE ACCESS</span>
              <h2>Course Teacher Management</h2>
              <p>จัดการครูผู้สอนร่วมในแต่ละรายวิชา</p>
            </div>
          </div>

          {loading ? (
            <p className="admin-empty">กำลังโหลดรายวิชา...</p>
          ) : courses.length === 0 ? (
            <p className="admin-empty">ไม่พบรายวิชา</p>
          ) : (
            <>
              <label
                className="admin-field-label"
                htmlFor="admin-course-select"
              >
                เลือกรายวิชา
              </label>

              <select
                id="admin-course-select"
                className="admin-role-select"
                value={selectedCourseId}
                onChange={(event) =>
                  setSelectedCourseId(event.target.value)
                }
              >
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.name}
                  </option>
                ))}
              </select>

              {selectedCourse && (
                <div className="admin-course-teachers">
                  <div className="admin-course-owner">
                    <strong>เจ้าของรายวิชา</strong>
                    <p>{getTeacherName(selectedCourse.teacher_id)}</p>
                    <small>
                      {getTeacherEmail(selectedCourse.teacher_id)}
                    </small>
                  </div>

                  <div className="admin-section-heading">
                    <div>
                      <strong>ผู้สอนร่วม</strong>
                      <p>ครูที่ได้รับอนุญาตให้จัดการรายวิชานี้</p>
                    </div>

                    <span className="admin-count">
                      {courseTeachers.length} Teachers
                    </span>
                  </div>

                  {courseLoading ? (
                    <p className="admin-empty">
                      กำลังโหลดรายชื่อ...
                    </p>
                  ) : courseTeachers.length === 0 ? (
                    <p className="admin-empty">
                      ยังไม่มีผู้สอนร่วม
                    </p>
                  ) : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>ครูผู้สอน</th>
                            <th>อีเมล</th>
                            <th>จัดการ</th>
                          </tr>
                        </thead>

                        <tbody>
                          {courseTeachers.map((teacher) => (
                            <tr key={teacher.id}>
                              <td>
                                {getTeacherName(teacher.teacher_id)}
                              </td>

                              <td>
                                {getTeacherEmail(teacher.teacher_id)}
                              </td>

                              <td>
                                <button
                                  type="button"
                                  className="admin-revoke-button"
                                  onClick={() =>
                                    removeCourseTeacher(teacher)
                                  }
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="admin-add-teacher">
                    <label
                      className="admin-field-label"
                      htmlFor="admin-teacher-select"
                    >
                      เพิ่มครูเข้าร่วมรายวิชา
                    </label>

                    <div className="admin-invite-actions">
                      <select
                        id="admin-teacher-select"
                        className="admin-role-select"
                        value={selectedTeacherId}
                        onChange={(event) =>
                          setSelectedTeacherId(event.target.value)
                        }
                      >
                        <option value="">เลือกบัญชีครู</option>

                        {availableTeachers.map((teacher) => (
                          <option
                            key={teacher.user_id}
                            value={teacher.user_id}
                          >
                            {teacher.display_name || 'ไม่ระบุชื่อ'} —{' '}
                            {teacher.user_email}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => void addCourseTeacher()}
                        disabled={!selectedTeacherId || savingTeacher}
                      >
                        {savingTeacher
                          ? 'กำลังเพิ่ม...'
                          : '+ Add Teacher'}
                      </button>
                    </div>

                    {availableTeachers.length === 0 && (
                      <p className="admin-empty">
                        ไม่มีบัญชี Teacher อื่นที่สามารถเพิ่มได้
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Teacher Invite Code */}
        <section className="admin-section admin-content-card">
          <div className="admin-section-heading">
            <div>
              <span className="admin-section-kicker">
                ACCESS CONTROL
              </span>
              <h2>Teacher Invite Code</h2>
              <p>รหัสสำหรับเปิดใช้งานบัญชีครู</p>
            </div>
          </div>

          <div className="admin-invite-form">
            {loading ? (
              <p className="admin-empty">
                กำลังตรวจสอบรหัสเชิญ...
              </p>
            ) : activeInvite ? (
              <div className="admin-new-code">
                <div>
                  <strong>รหัสเชิญที่กำลังใช้งาน</strong>
                  <code>{activeInvite.invite_code}</code>
                  <small>
                    ไม่มีวันหมดอายุ และใช้ได้ไม่จำกัดจำนวนครั้ง
                  </small>
                </div>

                <div className="admin-invite-actions">
                  <button
                    className="btn"
                    type="button"
                    onClick={() => void copyInviteCode()}
                  >
                    Copy Code
                  </button>

                  <button
                    className="admin-revoke-button"
                    type="button"
                    onClick={deactivateInvite}
                    disabled={confirmLoading}
                  >
                    {confirmLoading ? 'กำลังปิด...' : 'Deactivate'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="admin-empty">
                  ยังไม่มีรหัสเชิญที่ใช้งานอยู่
                </p>

                <button
                  className="btn primary admin-create-button"
                  type="button"
                  onClick={() => void createInvite()}
                  disabled={creating}
                >
                  {creating
                    ? 'กำลังสร้าง...'
                    : '+ Create Invite Code'}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          onClick={() => {
            if (!confirmLoading) setConfirmAction(null)
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            background: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(5px)',
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-confirm-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '420px',
              maxHeight: 'calc(100dvh - 32px)',
              overflowY: 'auto',
              padding: '28px',
              borderRadius: '18px',
              background: 'var(--card, #ffffff)',
              color: 'var(--text, #181818)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
              margin: 'auto',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(200, 16, 46, 0.1)',
                color: '#C8102E',
                fontSize: '24px',
                fontWeight: 700,
                marginBottom: '18px',
              }}
            >
              !
            </div>

            <h3
              id="admin-confirm-title"
              style={{
                margin: '0 0 10px',
                fontSize: '20px',
                fontWeight: 700,
              }}
            >
              ยืนยันการดำเนินการ
            </h3>

            <p
              style={{
                margin: '0 0 24px',
                lineHeight: 1.7,
                color: 'var(--muted, #777)',
                overflowWrap: 'anywhere',
              }}
            >
              {confirmAction.message}
            </p>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="btn"
                disabled={confirmLoading}
                onClick={() => setConfirmAction(null)}
              >
                ยกเลิก
              </button>

              <button
                type="button"
                className="admin-revoke-button"
                disabled={confirmLoading}
                onClick={() => void executeConfirmAction()}
              >
                {confirmLoading ? 'กำลังดำเนินการ...' : 'ยืนยัน'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default AdminDashboard
