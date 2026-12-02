
import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { AuthUser, Course, Assignment } from '../types'

type CourseDetailProps = {
  user: AuthUser | null
  course: Course
  assignments: Assignment[]
  loading: boolean
  error: string
  onBack: () => void
  onAssignmentCreated: () => void
}

function toDateTimeLocal(value: string | null) {
  if (!value) return ''

  const date = new Date(value)
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  )

  return localDate.toISOString().slice(0, 16)
}

function CourseDetail({
  user,
  course,
  assignments,
  loading,
  error,
  onBack,
  onAssignmentCreated,
}: CourseDetailProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [maxScore, setMaxScore] = useState('10')
  const [dueAt, setDueAt] = useState('')

  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [createError, setCreateError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleteSuccess, setDeleteSuccess] = useState('')

  function resetForm() {
    setTitle('')
    setDescription('')
    setMaxScore('10')
    setDueAt('')
    setEditingId(null)
    setCreateError('')
    setSuccessMessage('')
  }

  function handleEditAssignment(assignment: Assignment) {
    setEditingId(assignment.id)
    setTitle(assignment.title)
    setDescription(assignment.description || '')
    setMaxScore(String(assignment.max_score))
    setDueAt(toDateTimeLocal(assignment.due_at))

    setCreateError('')
    setSuccessMessage('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  async function handleSaveAssignment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!title.trim()) {
      setCreateError('กรุณากรอกชื่องาน')
      return
    }

    const score = Number(maxScore)

    if (!Number.isFinite(score) || score <= 0) {
      setCreateError('คะแนนเต็มต้องมากกว่า 0')
      return
    }

    setSaving(true)
    setCreateError('')
    setSuccessMessage('')

    const assignmentData = {
      title: title.trim(),
      description: description.trim() || null,
      max_score: score,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
    }

    let saveError

    if (editingId) {
      const result = await supabase
        .from('assignments')
        .update(assignmentData)
        .eq('id', editingId)
        .eq('course_id', course.id)

      saveError = result.error
    } else {
      const result = await supabase
        .from('assignments')
        .insert({
          course_id: course.id,
          ...assignmentData,
          published: false,
        })

      saveError = result.error
    }

    setSaving(false)

    if (saveError) {
      setCreateError(saveError.message)
      return
    }

    const wasEditing = Boolean(editingId)

    resetForm()
    setSuccessMessage(
      wasEditing
        ? 'แก้ไขงานเรียบร้อยแล้ว'
        : 'สร้างงานเรียบร้อยแล้ว'
    )

    onAssignmentCreated()
  }

  async function handleDeleteAssignment(assignment: Assignment) {
    const confirmed = window.confirm(
      `ต้องการลบงาน "${assignment.title}" ใช่หรือไม่?\n\nหากมีคะแนนนักเรียนบันทึกอยู่ ระบบจะไม่อนุญาตให้ลบ`
    )

    if (!confirmed) return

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
          `ไม่สามารถลบงานนี้ได้ เนื่องจากมีคะแนนนักเรียนบันทึกอยู่ ${count} รายการ`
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

      if (editingId === assignment.id) {
        resetForm()
      }

      setDeleteSuccess(`ลบงาน "${assignment.title}" เรียบร้อยแล้ว`)
      onAssignmentCreated()
    } catch {
      setDeleteError('เกิดข้อผิดพลาดในการลบงาน กรุณาลองอีกครั้ง')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <main className="course-detail">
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
          {user?.role === 'teacher' ? 'TEACHER' : 'STUDENT'}
        </div>
      </section>

      {user?.role === 'teacher' && (
        <section className="panel" style={{ marginTop: 24 }}>
          <div className="head">
            <div>
              <div className="eyebrow">Assignment Management</div>
              <h2>{editingId ? 'แก้ไขงาน' : 'สร้างงานใหม่'}</h2>
            </div>
          </div>

          <form onSubmit={handleSaveAssignment}>
            <div style={{ marginBottom: 16 }}>
              <label htmlFor="assignment-title">ชื่องาน</label>
              <input
                id="assignment-title"
                className="input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="กรอกชื่องาน"
                required
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label htmlFor="assignment-description">
                รายละเอียดงาน
              </label>
              <textarea
                id="assignment-description"
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)"
                rows={4}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label htmlFor="assignment-score">คะแนนเต็ม</label>
              <input
                id="assignment-score"
                className="input"
                type="number"
                min="0.01"
                step="0.01"
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                required
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label htmlFor="assignment-due">กำหนดส่ง</label>
              <input
                id="assignment-due"
                className="input"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </div>

            {createError && (
              <div className="alert" role="alert">
                {createError}
              </div>
            )}

            {successMessage && (
              <div className="alert" role="status">
                {successMessage}
              </div>
            )}

            <div className="assignment-form-actions">
              <button
                className="btn"
                type="submit"
                disabled={saving}
              >
                {saving
                  ? 'กำลังบันทึก...'
                  : editingId
                    ? 'บันทึกการแก้ไข'
                    : 'สร้างงาน'}
              </button>

              {editingId && (
                <button
                  className="assignment-cancel-btn"
                  type="button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  ยกเลิก
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="panel" style={{ marginTop: 24 }}>
        <div className="head">
          <div>
            <div className="eyebrow">Course Work</div>
            <h2>Assignments</h2>
          </div>

          <span className="course-count">
            {assignments.length} assignments
          </span>
        </div>

        {deleteError && (
          <div className="alert" role="alert" style={{ marginBottom: 16 }}>
            {deleteError}
          </div>
        )}

        {deleteSuccess && (
          <div className="alert" role="status" style={{ marginBottom: 16 }}>
            {deleteSuccess}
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
              {user?.role === 'teacher'
                ? 'รายการงานที่สร้างจะแสดงที่นี่'
                : 'ยังไม่มีงานที่เผยแพร่ในรายวิชานี้'}
            </p>
          </div>
        ) : (
          <div className="course-list">
            {assignments.map((assignment, index) => (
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
                  <span className="course-status">
                    {assignment.published ? 'Published' : 'Draft'}
                  </span>

                  {user?.role === 'teacher' && (
                    <>
                      <button
                        className="assignment-edit-btn"
                        type="button"
                        onClick={() => handleEditAssignment(assignment)}
                        disabled={saving || deletingId !== null}
                      >
                        แก้ไข
                      </button>

                      <button
                        className="assignment-delete-btn"
                        type="button"
                        onClick={() => handleDeleteAssignment(assignment)}
                        disabled={saving || deletingId !== null}
                      >
                        {deletingId === assignment.id
                          ? 'กำลังลบ...'
                          : 'ลบงาน'}
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

export default CourseDetail
