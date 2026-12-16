
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import ExcelManager from '../components/ExcelManager'
import type { AuthUser, Course, Assignment } from '../types'

type CourseStudent = {
  student_id: string
  display_name: string | null
  email: string | null
}

type ScoreRecord = {
  id: string
  assignment_id: string
  student_id: string
  score: number
}

type CourseDetailProps = {
  user: AuthUser | null
  course: Course
  assignments: Assignment[]
  loading: boolean
  error: string
  canManageCourse: boolean
  onBack: () => void
  onAssignmentCreated: () => void
  onCreateAssignment: () => void
  onEditAssignment: (assignment: Assignment) => void
}

function generateJoinCode() {
  const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const randomValues = crypto.getRandomValues(new Uint8Array(6))

  return Array.from(randomValues)
    .map((value) => characters[value % characters.length])
    .join('')
}

function getStudentLabel(student: CourseStudent) {
  const displayName = student.display_name?.trim()
  const emailName = student.email?.split('@')[0]

  if (!displayName || displayName.toLowerCase() === 'student') {
    return emailName || 'ไม่ระบุชื่อ'
  }

  return displayName
}

function getGrade(score: number) {
  if (score >= 80) return 'A'
  if (score >= 75) return 'B+'
  if (score >= 70) return 'B'
  if (score >= 65) return 'C+'
  if (score >= 60) return 'C'
  if (score >= 55) return 'D+'
  if (score >= 50) return 'D'
  return 'F'
}

function getGradeColor(grade: string) {
  const colors: Record<string, string> = {
    A: '#16834A',
    'B+': '#2E7D32',
    B: '#558B2F',
    'C+': '#1565C0',
    C: '#1976D2',
    'D+': '#EF6C00',
    D: '#F9A825',
    F: '#C62828',
  }

  return colors[grade] || 'var(--muted)'
}

function getGradeBackground(grade: string) {
  const backgrounds: Record<string, string> = {
    A: 'rgba(22, 131, 74, 0.10)',
    'B+': 'rgba(46, 125, 50, 0.10)',
    B: 'rgba(85, 139, 47, 0.10)',
    'C+': 'rgba(21, 101, 192, 0.10)',
    C: 'rgba(25, 118, 210, 0.10)',
    'D+': 'rgba(239, 108, 0, 0.10)',
    D: 'rgba(249, 168, 37, 0.12)',
    F: 'rgba(198, 40, 40, 0.10)',
  }

  return backgrounds[grade] || 'transparent'
}

function ConfirmModal({
  eyebrow,
  title,
  description,
  error,
  confirmText,
  loading,
  onCancel,
  onConfirm,
}: {
  eyebrow: string
  title: string
  description: string
  error?: string
  confirmText: string
  loading?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div
      role="presentation"
      onClick={() => !loading && onCancel()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(0,0,0,.62)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: 'calc(100dvh - 40px)',
          overflowY: 'auto',
          padding: 'clamp(18px, 5vw, 28px)',
          borderRadius: 18,
          background: 'var(--surface, #fff)',
          color: 'var(--ink, #111)',
          border: '1px solid var(--line, #ddd)',
          boxShadow: '0 24px 80px rgba(0,0,0,.3)',
        }}
      >
        <div className="eyebrow">{eyebrow}</div>

        <h2 style={{ marginTop: 8 }}>{title}</h2>

        <p className="meta" style={{ marginTop: 12, lineHeight: 1.7 }}>
          {description}
        </p>

        {error && (
          <div className="alert" role="alert" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}

        <div
          className="assignment-form-actions"
          style={{
            justifyContent: 'flex-end',
            marginTop: 24,
            flexWrap: 'wrap',
          }}
        >
          <button
            className="assignment-cancel-btn"
            type="button"
            onClick={onCancel}
            disabled={loading}
          >
            ยกเลิก
          </button>

          <button
            className="assignment-delete-btn"
            type="button"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'กำลังดำเนินการ...' : confirmText}
          </button>
        </div>
      </section>
    </div>
  )
}

function CourseDetail({
  user,
  course,
  assignments,
  loading,
  error,
  canManageCourse,
  onBack,
  onAssignmentCreated,
  onCreateAssignment,
  onEditAssignment,
}: CourseDetailProps) {
  const isAdmin = user?.role === 'admin'
  const isTeacher = user?.role === 'teacher'
  const isStudent = user?.role === 'student'

  const canManageEnrollment =
    isAdmin || (isTeacher && canManageCourse)

  const orderedAssignments = [...assignments].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  )

  const publishedAssignments = orderedAssignments.filter(
    (assignment) => assignment.published
  )

  // Course enrollment
  const [joinCode, setJoinCode] = useState(course.join_code || '')
  const [enrollmentOpen, setEnrollmentOpen] = useState(
    course.enrollment_open
  )
  const [courseSettingsLoading, setCourseSettingsLoading] = useState(false)
  const [courseSettingsMessage, setCourseSettingsMessage] = useState('')
  const [courseSettingsError, setCourseSettingsError] = useState('')
  const [confirmGenerateCode, setConfirmGenerateCode] = useState(false)

  // Student roster
  const [students, setStudents] = useState<CourseStudent[]>([])
  const [studentsLoading, setStudentsLoading] = useState(false)
  const [studentsError, setStudentsError] = useState('')
  const [studentsMessage, setStudentsMessage] = useState('')
  const [removingStudentId, setRemovingStudentId] = useState<string | null>(null)
  const [studentToRemove, setStudentToRemove] =
    useState<CourseStudent | null>(null)

  // Assignment management
  const [movingId, setMovingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [assignmentToDelete, setAssignmentToDelete] =
    useState<Assignment | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleteSuccess, setDeleteSuccess] = useState('')

  // Publish management
  const [publishingId, setPublishingId] = useState<string | null>(null)
  const [publishTarget, setPublishTarget] = useState<Assignment | null>(null)
  const [publishError, setPublishError] = useState('')
  const [publishMessage, setPublishMessage] = useState('')

  // Score management
  const [scores, setScores] = useState<ScoreRecord[]>([])
  const [scoresLoading, setScoresLoading] = useState(false)
  const [scoresError, setScoresError] = useState('')
  const [scoresMessage, setScoresMessage] = useState('')
  const [selectedScoreAssignmentId, setSelectedScoreAssignmentId] =
    useState('')
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({})
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null)
  const [scoreToClear, setScoreToClear] = useState<{
    student: CourseStudent
    record: ScoreRecord
  } | null>(null)

  // Student calculator
  const [whatIfScores, setWhatIfScores] = useState<Record<string, string>>({})
  const [clearSandboxOpen, setClearSandboxOpen] = useState(false)
  const [sandboxLoadedKey, setSandboxLoadedKey] = useState<string | null>(null)

  const sandboxStorageKey =
    isStudent && user
      ? `innoclass:sandbox:${user.id}:${course.id}`
      : null

  useEffect(() => {
    setJoinCode(course.join_code || '')
    setEnrollmentOpen(course.enrollment_open)
  }, [course.id, course.join_code, course.enrollment_open])

  // โหลดคะแนนทดลองจาก localStorage
  useEffect(() => {
    setWhatIfScores({})
    setSandboxLoadedKey(null)

    if (!sandboxStorageKey) return

    try {
      const saved = localStorage.getItem(sandboxStorageKey)

      if (saved) {
        const parsed: unknown = JSON.parse(saved)

        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const validScores: Record<string, string> = {}

          Object.entries(parsed).forEach(([key, value]) => {
            if (typeof value === 'string') {
              validScores[key] = value
            }
          })

          setWhatIfScores(validScores)
        }
      }
    } catch {
      setWhatIfScores({})
    }

    setSandboxLoadedKey(sandboxStorageKey)
  }, [sandboxStorageKey])

  // บันทึกคะแนนทดลอง และลบรายการที่มีคะแนนจริงแล้ว
  useEffect(() => {
    if (
      !sandboxStorageKey ||
      sandboxLoadedKey !== sandboxStorageKey
    ) {
      return
    }

    const updatedScores = { ...whatIfScores }

    scores.forEach((record) => {
      if (record.student_id === user?.id) {
        delete updatedScores[record.assignment_id]
      }
    })

    if (JSON.stringify(updatedScores) !== JSON.stringify(whatIfScores)) {
      setWhatIfScores(updatedScores)
    }

    try {
      localStorage.setItem(
        sandboxStorageKey,
        JSON.stringify(updatedScores)
      )
    } catch {
      // หากเบราว์เซอร์ไม่อนุญาตให้บันทึก จะยังใช้งานคะแนนทดลองในหน้านี้ได้
    }
  }, [
    sandboxStorageKey,
    sandboxLoadedKey,
    whatIfScores,
    scores,
    user?.id,
  ])

  // Load students
  useEffect(() => {
    let mounted = true

    async function loadStudents() {
      if (!user || !canManageCourse) {
        setStudents([])
        setStudentsLoading(false)
        return
      }

      setStudentsLoading(true)
      setStudentsError('')

      const { data, error } = await supabase.rpc('get_course_students', {
        p_course_id: course.id,
      })

      if (!mounted) return

      if (error) {
        setStudentsError(error.message)
        setStudents([])
      } else {
        setStudents((data ?? []) as CourseStudent[])
      }

      setStudentsLoading(false)
    }

    void loadStudents()

    return () => {
      mounted = false
    }
  }, [course.id, user?.id, user?.role, canManageCourse])

  // Load scores
  useEffect(() => {
    let mounted = true

    async function loadScores() {
      if (!user || publishedAssignments.length === 0) {
        setScores([])
        setScoreDrafts({})
        setScoresLoading(false)
        return
      }

      setScoresLoading(true)
      setScoresError('')

      const assignmentIds = publishedAssignments.map(
        (assignment) => assignment.id
      )

      let query = supabase
        .from('scores')
        .select('id, assignment_id, student_id, score')
        .in('assignment_id', assignmentIds)

      if (isStudent) {
        query = query.eq('student_id', user.id)
      }

      const { data, error } = await query

      if (!mounted) return

      if (error) {
        setScoresError(error.message)
        setScores([])
      } else {
        const records = (data ?? []) as ScoreRecord[]
        setScores(records)

        const drafts: Record<string, string> = {}

        records.forEach((record) => {
          drafts[`${record.assignment_id}_${record.student_id}`] =
            String(record.score)
        })

        setScoreDrafts(drafts)
      }

      setScoresLoading(false)
    }

    void loadScores()

    return () => {
      mounted = false
    }
  }, [course.id, user?.id, user?.role, assignments, canManageCourse])

  useEffect(() => {
    if (publishedAssignments.length === 0) {
      setSelectedScoreAssignmentId('')
      return
    }

    const exists = publishedAssignments.some(
      (assignment) => assignment.id === selectedScoreAssignmentId
    )

    if (!exists) {
      setSelectedScoreAssignmentId(publishedAssignments[0].id)
    }
  }, [assignments, selectedScoreAssignmentId])

  // Remove student
  async function handleRemoveStudent() {
    if (!canManageCourse || !studentToRemove) return

    const student = studentToRemove

    setRemovingStudentId(student.student_id)
    setStudentsError('')
    setStudentsMessage('')

    const { error } = await supabase.rpc('remove_course_student', {
      p_course_id: course.id,
      p_student_id: student.student_id,
    })

    setRemovingStudentId(null)

    if (error) {
      setStudentsError(`นำออกจากรายวิชาไม่สำเร็จ: ${error.message}`)
      return
    }

    setStudentToRemove(null)

    setStudents((current) =>
      current.filter((item) => item.student_id !== student.student_id)
    )

    setStudentsMessage(
      `นำ ${getStudentLabel(student)} ออกจากรายวิชาแล้ว`
    )
  }

  // Save score
  async function handleSaveScore(student: CourseStudent) {
    if (!canManageCourse || !selectedScoreAssignmentId) return

    const key = `${selectedScoreAssignmentId}_${student.student_id}`
    const value = scoreDrafts[key]

    if (value === undefined || value.trim() === '') {
      setScoresError('กรุณากรอกคะแนน')
      return
    }

    const score = Number(value)

    const assignment = publishedAssignments.find(
      (item) => item.id === selectedScoreAssignmentId
    )

    if (!assignment) return

    if (!Number.isFinite(score) || score < 0) {
      setScoresError('คะแนนต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป')
      return
    }

    if (score > assignment.max_score) {
      setScoresError(`คะแนนต้องไม่เกิน ${assignment.max_score} คะแนน`)
      return
    }

    setSavingStudentId(student.student_id)
    setScoresError('')
    setScoresMessage('')

    const { data, error } = await supabase
      .from('scores')
      .upsert(
        {
          assignment_id: selectedScoreAssignmentId,
          student_id: student.student_id,
          score,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'assignment_id,student_id' }
      )
      .select('id, assignment_id, student_id, score')
      .single()

    setSavingStudentId(null)

    if (error) {
      setScoresError(`บันทึกคะแนนไม่สำเร็จ: ${error.message}`)
      return
    }

    const savedRecord = data as ScoreRecord

    setScores((current) => {
      const exists = current.some(
        (item) =>
          item.assignment_id === savedRecord.assignment_id &&
          item.student_id === savedRecord.student_id
      )

      return exists
        ? current.map((item) =>
            item.assignment_id === savedRecord.assignment_id &&
            item.student_id === savedRecord.student_id
              ? savedRecord
              : item
          )
        : [...current, savedRecord]
    })

    setScoreDrafts((current) => ({
      ...current,
      [key]: String(savedRecord.score),
    }))

    setScoresMessage(
      `บันทึกคะแนนของ ${getStudentLabel(student)} เรียบร้อยแล้ว`
    )
  }

  // Clear score
  async function handleClearScore() {
    if (!canManageCourse || !scoreToClear) return

    const { student, record } = scoreToClear

    setSavingStudentId(student.student_id)
    setScoresError('')
    setScoresMessage('')

    const { error } = await supabase
      .from('scores')
      .delete()
      .eq('id', record.id)
      .eq('assignment_id', record.assignment_id)
      .eq('student_id', student.student_id)

    setSavingStudentId(null)

    if (error) {
      setScoresError(`ล้างคะแนนไม่สำเร็จ: ${error.message}`)
      return
    }

    setScores((current) =>
      current.filter((item) => item.id !== record.id)
    )

    setScoreDrafts((current) => {
      const updated = { ...current }
      delete updated[`${record.assignment_id}_${student.student_id}`]
      return updated
    })

    setScoreToClear(null)
    setScoresMessage(
      `ล้างคะแนนของ ${getStudentLabel(student)} เรียบร้อยแล้ว`
    )
  }

  // Move assignment
  async function handleMoveAssignment(
    assignment: Assignment,
    direction: 'up' | 'down'
  ) {
    if (!canManageCourse || movingId !== null) return

    const currentIndex = orderedAssignments.findIndex(
      (item) => item.id === assignment.id
    )

    const targetIndex =
      direction === 'up' ? currentIndex - 1 : currentIndex + 1

    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= orderedAssignments.length
    ) {
      return
    }

    const target = orderedAssignments[targetIndex]

    const temporaryOrder =
      Math.max(...orderedAssignments.map((item) => item.sort_order ?? 0)) + 1

    setMovingId(assignment.id)
    setDeleteError('')
    setDeleteSuccess('')

    const firstUpdate = await supabase
      .from('assignments')
      .update({ sort_order: temporaryOrder })
      .eq('id', assignment.id)
      .eq('course_id', course.id)

    if (firstUpdate.error) {
      setDeleteError(`จัดลำดับไม่สำเร็จ: ${firstUpdate.error.message}`)
      setMovingId(null)
      return
    }

    const secondUpdate = await supabase
      .from('assignments')
      .update({ sort_order: assignment.sort_order })
      .eq('id', target.id)
      .eq('course_id', course.id)

    if (secondUpdate.error) {
      setDeleteError(`จัดลำดับไม่สำเร็จ: ${secondUpdate.error.message}`)
      setMovingId(null)
      onAssignmentCreated()
      return
    }

    const thirdUpdate = await supabase
      .from('assignments')
      .update({ sort_order: target.sort_order })
      .eq('id', assignment.id)
      .eq('course_id', course.id)

    setMovingId(null)

    if (thirdUpdate.error) {
      setDeleteError(`จัดลำดับไม่สำเร็จ: ${thirdUpdate.error.message}`)
      onAssignmentCreated()
      return
    }

    onAssignmentCreated()
  }

  // Toggle publish
  async function confirmTogglePublish() {
    if (!canManageCourse || !publishTarget) return

    const assignment = publishTarget
    const nextStatus = !assignment.published

    setPublishingId(assignment.id)
    setPublishError('')
    setPublishMessage('')

    const { error } = await supabase
      .from('assignments')
      .update({ published: nextStatus })
      .eq('id', assignment.id)
      .eq('course_id', course.id)

    setPublishingId(null)

    if (error) {
      setPublishError(`เปลี่ยนสถานะไม่สำเร็จ: ${error.message}`)
      return
    }

    setPublishMessage(
      nextStatus
        ? `เผยแพร่งาน "${assignment.title}" เรียบร้อยแล้ว`
        : `ยกเลิกการเผยแพร่งาน "${assignment.title}" แล้ว`
    )

    setPublishTarget(null)
    onAssignmentCreated()
  }

  // Delete assignment
  async function confirmDeleteAssignment() {
    if (!canManageCourse || !assignmentToDelete) return

    const assignment = assignmentToDelete

    setDeletingId(assignment.id)
    setDeleteError('')
    setDeleteSuccess('')

    try {
      const { count, error: scoreError } = await supabase
        .from('scores')
        .select('id', { count: 'exact', head: true })
        .eq('assignment_id', assignment.id)

      if (scoreError) {
        setDeleteError(`ตรวจสอบคะแนนไม่สำเร็จ: ${scoreError.message}`)
        return
      }

      if (count && count > 0) {
        setDeleteError(
          `ไม่สามารถลบงานนี้ได้ เนื่องจากมีคะแนนนักศึกษาบันทึกอยู่ ${count} รายการ`
        )
        return
      }

      const { error: removeError } = await supabase
        .from('assignments')
        .delete()
        .eq('id', assignment.id)
        .eq('course_id', course.id)

      if (removeError) {
        setDeleteError(`ลบงานไม่สำเร็จ: ${removeError.message}`)
        return
      }

      setAssignmentToDelete(null)
      setDeleteSuccess(`ลบงาน "${assignment.title}" เรียบร้อยแล้ว`)
      onAssignmentCreated()
    } catch {
      setDeleteError('เกิดข้อผิดพลาดในการลบงาน กรุณาลองอีกครั้ง')
    } finally {
      setDeletingId(null)
    }
  }

  // Course settings
  async function handleGenerateJoinCode() {
    if (!user || !canManageEnrollment) return

    setCourseSettingsLoading(true)
    setCourseSettingsError('')
    setCourseSettingsMessage('')

    const newCode = generateJoinCode()

    const { error } = await supabase
      .from('courses')
      .update({ join_code: newCode })
      .eq('id', course.id)

    setCourseSettingsLoading(false)

    if (error) {
      setCourseSettingsError(error.message)
      return
    }

    setJoinCode(newCode)
    setCourseSettingsMessage('สร้างรหัสเข้าร่วมเรียบร้อยแล้ว')
    setConfirmGenerateCode(false)
  }

  async function handleToggleEnrollment() {
    if (!user || !canManageEnrollment) return

    const nextStatus = !enrollmentOpen

    setCourseSettingsLoading(true)
    setCourseSettingsError('')
    setCourseSettingsMessage('')

    const { error } = await supabase
      .from('courses')
      .update({ enrollment_open: nextStatus })
      .eq('id', course.id)

    setCourseSettingsLoading(false)

    if (error) {
      setCourseSettingsError(error.message)
      return
    }

    setEnrollmentOpen(nextStatus)
    setCourseSettingsMessage(
      nextStatus ? 'เปิดรับสมัครแล้ว' : 'ปิดรับสมัครแล้ว'
    )
  }

  async function handleCopyJoinCode() {
    if (!joinCode) return

    try {
      await navigator.clipboard.writeText(joinCode)
      setCourseSettingsMessage('คัดลอกรหัสเรียบร้อยแล้ว')
      setCourseSettingsError('')
    } catch {
      setCourseSettingsError('ไม่สามารถคัดลอกรหัสได้')
    }
  }

  // Calculate scores
  const totalMaxScore = publishedAssignments.reduce(
    (sum, assignment) => sum + Number(assignment.max_score),
    0
  )

  const actualValues = publishedAssignments.map((assignment) => {
    const record = scores.find(
      (item) =>
        item.assignment_id === assignment.id &&
        item.student_id === user?.id
    )

    return record ? Number(record.score) : null
  })

  const actualTotal = actualValues.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0
  )

  const actualComplete = totalMaxScore === 100

  const sandboxValues = publishedAssignments.map((assignment, index) => {
    const input = whatIfScores[assignment.id]

    if (actualValues[index] !== null) {
      return actualValues[index]
    }

    if (input !== undefined && input.trim() !== '') {
      return Number(input)
    }

    return null
  })

  const sandboxTotal = sandboxValues.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0
  )

  const sandboxComplete = totalMaxScore === 100

  const sandboxInvalid = publishedAssignments.some((assignment, index) => {
    if (actualValues[index] !== null) return false

    const input = whatIfScores[assignment.id]

    if (input === undefined || input.trim() === '') return false

    const value = Number(input)

    return (
      !Number.isFinite(value) ||
      value < 0 ||
      value > assignment.max_score
    )
  })

  const actualGrade = actualComplete ? getGrade(actualTotal) : null

  const sandboxGrade =
    sandboxComplete && !sandboxInvalid
      ? getGrade(sandboxTotal)
      : null

  return (
    <main className="course-detail">
      {/* Course Header */}
      <section className="panel welcome">
        <div>
          <button className="btn" type="button" onClick={onBack}>
            ← Back to My Courses
          </button>

          <div className="eyebrow" style={{ marginTop: 20 }}>
            Course Detail
          </div>

          <h1>{course.name}</h1>
          <p>{course.description || 'No course description'}</p>

          <div className="meta course-id">
            Course ID: {course.id}
          </div>
        </div>

        <div className="role-label">
          {isAdmin ? 'ADMIN' : canManageCourse ? 'TEACHER' : 'STUDENT'}
        </div>
      </section>

      {/* Student Score Overview */}
      {isStudent && (
        <section className="panel" style={{ marginTop: 24 }}>
          <div className="head">
            <div>
              <div className="eyebrow">Score Overview</div>
              <h2>สรุปคะแนน</h2>
            </div>
          </div>

          {scoresError && (
            <div className="alert" role="alert">
              {scoresError}
            </div>
          )}

          {scoresLoading ? (
            <div className="empty-state">กำลังโหลดคะแนน...</div>
          ) : publishedAssignments.length === 0 ? (
            <div className="empty-state">ยังไม่มีงานที่เผยแพร่</div>
          ) : (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: 16,
                  marginTop: 20,
                }}
              >
                {/* Current */}
                <div
                  style={{
                    padding: 24,
                    border: '1px solid var(--line)',
                    borderRadius: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    minHeight: 145,
                  }}
                >
                  <div>
                    <div className="eyebrow">CURRENT</div>

                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minWidth: 58,
                        padding: '5px 12px',
                        borderRadius: 9,
                        fontSize: 26,
                        fontWeight: 800,
                        marginTop: 8,
                        color: actualGrade
                          ? getGradeColor(actualGrade)
                          : 'var(--muted)',
                        background: actualGrade
                          ? getGradeBackground(actualGrade)
                          : 'transparent',
                      }}
                    >
                      {actualGrade || '—'}
                    </div>

                    <div style={{ marginTop: 8 }}>
                      <strong style={{ fontSize: 22 }}>
                        {actualTotal.toFixed(2)}
                      </strong>
                      <span className="meta"> pts</span>
                    </div>

                    <div className="meta" style={{ marginTop: 6 }}>
                      คะแนนเต็ม {totalMaxScore} / 100
                    </div>

                    <div className="meta" style={{ marginTop: 4 }}>
                      มีคะแนนแล้ว{' '}
                      {actualValues.filter((value) => value !== null).length}
                      /{publishedAssignments.length} งาน
                    </div>

                    {actualValues.some((value) => value === null) && (
                      <div className="meta" style={{ marginTop: 4 }}>
                        งานที่ยังไม่มีคะแนนนับเป็น 0 ชั่วคราว
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      minWidth: 76,
                      textAlign: 'center',
                      padding: '14px 10px',
                      borderRadius: 14,
                      fontSize: 42,
                      fontWeight: 800,
                      color: actualGrade
                        ? getGradeColor(actualGrade)
                        : 'var(--muted)',
                      background: actualGrade
                        ? getGradeBackground(actualGrade)
                        : 'transparent',
                    }}
                  >
                    {actualGrade || '—'}
                  </div>
                </div>

                {/* Sandbox */}
                <div
                  style={{
                    padding: 24,
                    border: '1px solid var(--line)',
                    borderRadius: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    minHeight: 145,
                  }}
                >
                  <div>
                    <div className="eyebrow">SANDBOX</div>

                    <div style={{ marginTop: 16 }}>
                      <strong style={{ fontSize: 22 }}>
                        {sandboxInvalid ? '—' : sandboxTotal.toFixed(2)}
                      </strong>
                      <span className="meta"> pts</span>
                    </div>

                    <div className="meta" style={{ marginTop: 6 }}>
                      {sandboxInvalid
                        ? 'กรุณาตรวจสอบคะแนนทดลอง'
                        : 'คำนวณจากคะแนนจริงและคะแนนทดลอง'}
                    </div>

                    <button
                      className="assignment-cancel-btn"
                      type="button"
                      style={{ marginTop: 10 }}
                      onClick={() => setClearSandboxOpen(true)}
                      disabled={
                        !Object.values(whatIfScores).some(
                          (value) => value.trim() !== ''
                        )
                      }
                    >
                      Clear
                    </button>
                  </div>

                  <div
                    style={{
                      minWidth: 76,
                      textAlign: 'center',
                      padding: '14px 10px',
                      borderRadius: 14,
                      fontSize: 42,
                      fontWeight: 800,
                      color: sandboxGrade
                        ? getGradeColor(sandboxGrade)
                        : 'var(--muted)',
                      background: sandboxGrade
                        ? getGradeBackground(sandboxGrade)
                        : 'transparent',
                    }}
                  >
                    {sandboxGrade || '—'}
                  </div>
                </div>
              </div>

              {/* Score Details */}
              <div style={{ marginTop: 28 }}>
                <div className="head">
                  <div>
                    <div className="eyebrow">Score Details</div>
                    <h3>รายละเอียดคะแนน</h3>
                  </div>
                </div>

                <p className="meta">
                  คะแนนทดลองจะใช้แทนคะแนนจริงเฉพาะงานที่ยังไม่มีคะแนนจริง
                  และจะถูกเก็บไว้จนกว่าอาจารย์จะบันทึกคะแนนจริง
                </p>

                <div className="course-list" style={{ marginTop: 16 }}>
                  {publishedAssignments.map((assignment, index) => {
                    const actualScore = actualValues[index]
                    const input = whatIfScores[assignment.id] ?? ''

                    return (
                      <article
                        className="course assignment-item"
                        key={assignment.id}
                      >
                        <div className="num">
                          {String(index + 1).padStart(2, '0')}
                        </div>

                        <div className="course-info">
                          <h3>{assignment.title}</h3>

                          <div className="meta">
                            คะแนนจริง:{' '}
                            {actualScore === null
                              ? 'ยังไม่มีคะแนน'
                              : `${actualScore} / ${assignment.max_score}`}
                          </div>
                        </div>

                        <div
                          className="assignment-actions"
                          style={{ alignItems: 'center' }}
                        >
                          {actualScore !== null ? (
                            <span
                              className="meta"
                              style={{
                                padding: '10px 14px',
                                borderRadius: 9,
                                background: 'var(--bg)',
                                border: '1px solid var(--line)',
                              }}
                            >
                              อาจารย์ให้คะแนนแล้ว
                            </span>
                          ) : (
                            <>
                              <input
                                className="input"
                                type="number"
                                min="0"
                                max={assignment.max_score}
                                step="0.01"
                                placeholder="ทดลองคะแนน"
                                value={input}
                                onChange={(event) =>
                                  setWhatIfScores((current) => ({
                                    ...current,
                                    [assignment.id]: event.target.value,
                                  }))
                                }
                                style={{ width: 130 }}
                              />

                              <span className="meta">
                                / {assignment.max_score}
                              </span>
                            </>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>

                {sandboxInvalid && (
                  <div className="alert" role="alert" style={{ marginTop: 16 }}>
                    คะแนนทดลองต้องอยู่ระหว่าง 0 ถึงคะแนนเต็มของแต่ละงาน
                  </div>
                )}

                {totalMaxScore !== 100 && (
                  <div className="alert" style={{ marginTop: 16 }}>
                    คะแนนเต็มของงานที่เผยแพร่รวม {totalMaxScore} คะแนน
                    ระบบจะแสดงเกรดเมื่อคะแนนเต็มรวมครบ 100 คะแนน
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* Course Enrollment */}
      {canManageEnrollment && (
        <section className="panel" style={{ marginTop: 24 }}>
          <div className="head">
            <div>
              <div className="eyebrow">Course Enrollment</div>
              <h2>จัดการการเข้าร่วมรายวิชา</h2>
            </div>
          </div>

          <p>
            สถานะรับสมัคร:{' '}
            <strong>
              {enrollmentOpen ? 'เปิดรับสมัคร' : 'ปิดรับสมัคร'}
            </strong>
          </p>

          <div style={{ margin: '20px 0' }}>
            <label>รหัสเข้าร่วมรายวิชา</label>
            <h2 style={{ letterSpacing: 4 }}>
              {joinCode || 'ยังไม่มีรหัส'}
            </h2>

            {joinCode && (
              <button
                className="btn"
                type="button"
                onClick={() => void handleCopyJoinCode()}
                disabled={courseSettingsLoading}
              >
                คัดลอกรหัส
              </button>
            )}
          </div>

          <div className="assignment-form-actions">
            <button
              className="btn"
              type="button"
              onClick={() => setConfirmGenerateCode(true)}
              disabled={courseSettingsLoading}
            >
              {courseSettingsLoading
                ? 'กำลังบันทึก...'
                : joinCode
                  ? 'สร้างรหัสใหม่'
                  : 'สร้างรหัสเข้าร่วม'}
            </button>

            <button
              className="btn"
              type="button"
              onClick={() => void handleToggleEnrollment()}
              disabled={courseSettingsLoading}
            >
              {enrollmentOpen ? 'ปิดรับสมัคร' : 'เปิดรับสมัคร'}
            </button>
          </div>

          {courseSettingsError && (
            <div className="alert" role="alert" style={{ marginTop: 16 }}>
              {courseSettingsError}
            </div>
          )}

          {courseSettingsMessage && (
            <div className="alert" role="status" style={{ marginTop: 16 }}>
              {courseSettingsMessage}
            </div>
          )}
        </section>
      )}

      {/* Student Roster */}
      {canManageCourse && (
        <section className="panel" style={{ marginTop: 24 }}>
          <div className="head">
            <div>
              <div className="eyebrow">Student Roster</div>
              <h2>รายชื่อนักศึกษา</h2>
            </div>

            <span className="course-count">{students.length} คน</span>
          </div>

          <p className="meta">
            จัดการนักศึกษาที่ลงทะเบียนในรายวิชานี้
            การนำออกจะไม่ลบบัญชีผู้ใช้หรือคะแนนเดิม
          </p>

          {studentsError && (
            <div className="alert" role="alert" style={{ marginBottom: 16 }}>
              {studentsError}
            </div>
          )}

          {studentsMessage && (
            <div className="alert" role="status" style={{ marginBottom: 16 }}>
              {studentsMessage}
            </div>
          )}

          {studentsLoading ? (
            <div className="empty-state">กำลังโหลดรายชื่อนักศึกษา...</div>
          ) : students.length === 0 ? (
            <div className="empty-state">
              <h3>ยังไม่มีนักศึกษาลงทะเบียน</h3>
              <p>รายชื่อนักศึกษาจะแสดงที่นี่</p>
            </div>
          ) : (
            <div className="course-list">
              {students.map((student, index) => (
                <article
                  className="course assignment-item"
                  key={student.student_id}
                >
                  <div className="num">
                    {String(index + 1).padStart(2, '0')}
                  </div>

                  <div className="course-info">
                    <h3>{getStudentLabel(student)}</h3>
                    <div className="meta">
                      {student.email || 'ไม่พบอีเมลของบัญชีนี้'}
                    </div>
                  </div>

                  <div className="assignment-actions">
                    <button
                      className="assignment-delete-btn"
                      type="button"
                      onClick={() => setStudentToRemove(student)}
                      disabled={removingStudentId !== null}
                    >
                      นำออกจากรายวิชา
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Excel Import / Export */}
      {canManageCourse && (
        <ExcelManager
          course={course}
          students={students}
          assignments={assignments}
          scores={scores}
          onImportComplete={onAssignmentCreated}
        />
      )}

      {/* Score Management */}
      {canManageCourse && (
        <section className="panel" style={{ marginTop: 24 }}>
          <div className="head">
            <div>
              <div className="eyebrow">Score Management</div>
              <h2>จัดการคะแนนนักศึกษา</h2>
            </div>
          </div>

          {publishedAssignments.length === 0 ? (
            <div className="empty-state">
              <h3>ยังไม่มีงานที่เผยแพร่</h3>
              <p>เผยแพร่งานก่อน จึงจะสามารถกรอกคะแนนได้</p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', marginBottom: 12 }}>
                  เลือกงานที่ต้องการกรอกคะแนน
                </label>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 12,
                  }}
                >
                  {publishedAssignments.map((assignment, index) => {
                    const selected =
                      selectedScoreAssignmentId === assignment.id

                    return (
                      <button
                        key={assignment.id}
                        type="button"
                        onClick={() => {
                          setSelectedScoreAssignmentId(assignment.id)
                          setScoresError('')
                          setScoresMessage('')
                        }}
                        style={{
                          width: '100%',
                          padding: 18,
                          textAlign: 'left',
                          borderRadius: 12,
                          border: selected
                            ? '2px solid #C8102E'
                            : '1px solid var(--line)',
                          background: selected
                            ? 'rgba(200,16,46,.07)'
                            : 'var(--surface)',
                          color: 'var(--ink)',
                          cursor: 'pointer',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                            marginBottom: 12,
                          }}
                        >
                          <span className="eyebrow">
                            ASSIGNMENT {String(index + 1).padStart(2, '0')}
                          </span>

                          {selected && (
                            <span style={{ color: '#C8102E', fontWeight: 700 }}>
                              ✓ เลือกแล้ว
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: 17, fontWeight: 700 }}>
                          {assignment.title}
                        </div>

                        <div className="meta" style={{ marginTop: 8 }}>
                          คะแนนเต็ม {assignment.max_score} คะแนน
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {scoresError && (
                <div className="alert" role="alert">
                  {scoresError}
                </div>
              )}

              {scoresMessage && (
                <div className="alert" role="status">
                  {scoresMessage}
                </div>
              )}

              {scoresLoading || studentsLoading ? (
                <div className="empty-state">กำลังโหลดข้อมูลคะแนน...</div>
              ) : students.length === 0 ? (
                <div className="empty-state">
                  ยังไม่มีนักศึกษาลงทะเบียน
                </div>
              ) : (
                <div className="course-list">
                  {students.map((student, index) => {
                    const key =
                      `${selectedScoreAssignmentId}_${student.student_id}`

                    const currentScore = scores.find(
                      (item) =>
                        item.assignment_id === selectedScoreAssignmentId &&
                        item.student_id === student.student_id
                    )

                    const selectedAssignment = publishedAssignments.find(
                      (item) => item.id === selectedScoreAssignmentId
                    )

                    return (
                      <article
                        className="course assignment-item"
                        key={student.student_id}
                      >
                        <div className="num">
                          {String(index + 1).padStart(2, '0')}
                        </div>

                        <div className="course-info">
                          <h3>{getStudentLabel(student)}</h3>
                          <div className="meta">
                            {currentScore
                              ? `คะแนนปัจจุบัน ${currentScore.score} คะแนน`
                              : 'ยังไม่มีคะแนน'}
                          </div>
                        </div>

                        <div
                          className="assignment-actions"
                          style={{ alignItems: 'center' }}
                        >
                          <input
                            className="input"
                            type="number"
                            min="0"
                            max={selectedAssignment?.max_score}
                            step="0.01"
                            placeholder="คะแนน"
                            value={scoreDrafts[key] ?? ''}
                            onChange={(event) =>
                              setScoreDrafts((current) => ({
                                ...current,
                                [key]: event.target.value,
                              }))
                            }
                            style={{ width: 110 }}
                          />

                          <button
                            className="btn"
                            type="button"
                            onClick={() => void handleSaveScore(student)}
                            disabled={savingStudentId !== null}
                          >
                            {savingStudentId === student.student_id
                              ? 'กำลังบันทึก...'
                              : 'บันทึก'}
                          </button>

                          {currentScore && (
                            <button
                              className="assignment-delete-btn"
                              type="button"
                              onClick={() =>
                                setScoreToClear({
                                  student,
                                  record: currentScore,
                                })
                              }
                              disabled={savingStudentId !== null}
                            >
                              ล้างคะแนน
                            </button>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Assignment List */}
      <section className="panel" style={{ marginTop: 24 }}>
        <div className="head">
          <div>
            <div className="eyebrow">Course Work</div>
            <h2>Assignments</h2>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <span className="course-count">
              {assignments.length} assignments
            </span>

            {canManageCourse && (
              <button
                className="btn"
                type="button"
                onClick={onCreateAssignment}
              >
                + สร้างงานใหม่
              </button>
            )}
          </div>
        </div>

        {deleteError && !assignmentToDelete && (
          <div className="alert" role="alert" style={{ marginBottom: 16 }}>
            {deleteError}
          </div>
        )}

        {deleteSuccess && (
          <div className="alert" role="status" style={{ marginBottom: 16 }}>
            {deleteSuccess}
          </div>
        )}

        {publishError && !publishTarget && (
          <div className="alert" role="alert" style={{ marginBottom: 16 }}>
            {publishError}
          </div>
        )}

        {publishMessage && (
          <div className="alert" role="status" style={{ marginBottom: 16 }}>
            {publishMessage}
          </div>
        )}

        {loading ? (
          <div className="empty-state">กำลังโหลดรายการงาน...</div>
        ) : error ? (
          <div className="alert" role="alert">
            โหลดรายการงานไม่สำเร็จ: {error}
          </div>
        ) : assignments.length === 0 ? (
          <div className="empty-state">
            <h3>ยังไม่มีงานในรายวิชานี้</h3>
            <p>
              {canManageCourse
                ? 'กดสร้างงานใหม่เพื่อเพิ่มงานในรายวิชา'
                : 'ยังไม่มีงานที่เผยแพร่ในรายวิชานี้'}
            </p>
          </div>
        ) : (
          <div className="course-list">
            {orderedAssignments.map((assignment, index) => (
              <article
                className="course assignment-item"
                key={assignment.id}
              >
                <div className="num">
                  {String(index + 1).padStart(2, '0')}
                </div>

                <div className="course-info">
                  <h3>{assignment.title}</h3>

                  <div className="meta">
                    {assignment.description || 'ไม่มีรายละเอียด'}
                  </div>

                  <div className="meta">
                    คะแนนเต็ม {assignment.max_score} คะแนน
                  </div>

                  {assignment.due_at && (
                    <div className="meta">
                      กำหนดส่ง:{' '}
                      {new Date(assignment.due_at).toLocaleString('th-TH')}
                    </div>
                  )}
                </div>

                <div className="assignment-actions">
                  {canManageCourse && (
                    <>
                      <button
                        className="assignment-edit-btn"
                        type="button"
                        onClick={() =>
                          void handleMoveAssignment(assignment, 'up')
                        }
                        disabled={
                          movingId !== null ||
                          index === 0 ||
                          deletingId !== null ||
                          publishingId !== null
                        }
                        title="เลื่อนขึ้น"
                      >
                        ↑
                      </button>

                      <button
                        className="assignment-edit-btn"
                        type="button"
                        onClick={() =>
                          void handleMoveAssignment(assignment, 'down')
                        }
                        disabled={
                          movingId !== null ||
                          index === orderedAssignments.length - 1 ||
                          deletingId !== null ||
                          publishingId !== null
                        }
                        title="เลื่อนลง"
                      >
                        ↓
                      </button>
                    </>
                  )}

                  <span className="course-status">
                    {assignment.published ? 'Published' : 'Draft'}
                  </span>

                  {canManageCourse && (
                    <>
                      <button
                        className="btn"
                        type="button"
                        onClick={() => setPublishTarget(assignment)}
                        disabled={
                          deletingId !== null ||
                          publishingId !== null ||
                          movingId !== null
                        }
                      >
                        {publishingId === assignment.id
                          ? 'กำลังดำเนินการ...'
                          : assignment.published
                            ? 'ยกเลิกเผยแพร่'
                            : 'เผยแพร่'}
                      </button>

                      <button
                        className="assignment-edit-btn"
                        type="button"
                        onClick={() => onEditAssignment(assignment)}
                        disabled={
                          deletingId !== null ||
                          publishingId !== null ||
                          movingId !== null
                        }
                      >
                        แก้ไข
                      </button>

                      <button
                        className="assignment-delete-btn"
                        type="button"
                        onClick={() => {
                          setDeleteError('')
                          setAssignmentToDelete(assignment)
                        }}
                        disabled={
                          deletingId !== null ||
                          publishingId !== null ||
                          movingId !== null
                        }
                      >
                        ลบงาน
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Generate Join Code Modal */}
      {confirmGenerateCode && (
        <ConfirmModal
          eyebrow="Generate Join Code"
          title="สร้างรหัสเข้าร่วมใหม่?"
          description="รหัสเดิมจะถูกแทนที่ด้วยรหัสใหม่ นักศึกษาที่ต้องการเข้าร่วมรายวิชาจะต้องใช้รหัสใหม่"
          confirmText="ยืนยันสร้างรหัส"
          loading={courseSettingsLoading}
          onCancel={() => setConfirmGenerateCode(false)}
          onConfirm={() => void handleGenerateJoinCode()}
        />
      )}

      {/* Remove Student Modal */}
      {studentToRemove && (
        <ConfirmModal
          eyebrow="Confirm Removal"
          title="นำนักศึกษาออกจากรายวิชา?"
          description={`ต้องการนำ ${getStudentLabel(studentToRemove)} ออกจากรายวิชานี้หรือไม่? ระบบจะลบเฉพาะการลงทะเบียน บัญชีผู้ใช้และคะแนนเดิมจะไม่ถูกลบ`}
          error={studentsError}
          confirmText="ยืนยันนำออก"
          loading={removingStudentId !== null}
          onCancel={() => setStudentToRemove(null)}
          onConfirm={() => void handleRemoveStudent()}
        />
      )}

      {/* Publish Modal */}
      {publishTarget && (
        <ConfirmModal
          eyebrow={
            publishTarget.published
              ? 'Unpublish Assignment'
              : 'Publish Assignment'
          }
          title={
            publishTarget.published
              ? 'ยืนยันยกเลิกเผยแพร่?'
              : 'ยืนยันเผยแพร่งาน?'
          }
          description={
            publishTarget.published
              ? `นักศึกษาจะไม่สามารถมองเห็นงาน "${publishTarget.title}" ได้อีก`
              : `นักศึกษาจะสามารถมองเห็นงาน "${publishTarget.title}" ได้`
          }
          error={publishError}
          confirmText={
            publishTarget.published
              ? 'ยืนยันยกเลิกเผยแพร่'
              : 'ยืนยันเผยแพร่'
          }
          loading={publishingId !== null}
          onCancel={() => setPublishTarget(null)}
          onConfirm={() => void confirmTogglePublish()}
        />
      )}

      {/* Delete Assignment Modal */}
      {assignmentToDelete && (
        <ConfirmModal
          eyebrow="Delete Assignment"
          title="ยืนยันการลบงาน?"
          description={`ต้องการลบงาน "${assignmentToDelete.title}" ใช่หรือไม่? หากมีคะแนนนักศึกษาบันทึกอยู่ ระบบจะไม่อนุญาตให้ลบ`}
          error={deleteError}
          confirmText="ยืนยันลบงาน"
          loading={deletingId !== null}
          onCancel={() => {
            setAssignmentToDelete(null)
            setDeleteError('')
          }}
          onConfirm={() => void confirmDeleteAssignment()}
        />
      )}

      {/* Clear Score Modal */}
      {scoreToClear && (
        <ConfirmModal
          eyebrow="Clear Student Score"
          title="ยืนยันล้างคะแนน?"
          description={`ต้องการล้างคะแนนของ ${getStudentLabel(scoreToClear.student)} ใช่หรือไม่? คะแนนจะกลับไปเป็นสถานะ "ยังไม่มีคะแนน"`}
          error={scoresError}
          confirmText="ยืนยันล้างคะแนน"
          loading={savingStudentId !== null}
          onCancel={() => {
            setScoreToClear(null)
            setScoresError('')
          }}
          onConfirm={() => void handleClearScore()}
        />
      )}

      {/* Clear Sandbox Modal */}
      {clearSandboxOpen && (
        <ConfirmModal
          eyebrow="Clear Sandbox"
          title="ล้างคะแนนทดลองทั้งหมด?"
          description="คะแนนทดลองที่กรอกไว้ทั้งหมดจะถูกล้าง คะแนนจริงที่อาจารย์บันทึกไว้จะไม่เปลี่ยนแปลง"
          confirmText="ยืนยันล้างคะแนนทดลอง"
          onCancel={() => setClearSandboxOpen(false)}
          onConfirm={() => {
            setWhatIfScores({})
            setClearSandboxOpen(false)
          }}
        />
      )}
    </main>
  )
}

export default CourseDetail
