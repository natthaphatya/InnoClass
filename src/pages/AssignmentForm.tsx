
import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { Course, Assignment } from '../types'

type AssignmentFormProps = {
  course: Course
  assignment: Assignment | null
  assignments: Assignment[]
  roleLabel: 'ADMIN' | 'TEACHER'
  onBack: () => void
  onSaved: () => void
}

function toDateTimeLocal(value: string | null) {
  if (!value) return ''

  const date = new Date(value)
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  )

  return localDate.toISOString().slice(0, 16)
}

function AssignmentForm({
  course,
  assignment,
  assignments,
  roleLabel,
  onBack,
  onSaved,
}: AssignmentFormProps) {
  const [title, setTitle] = useState(assignment?.title ?? '')
  const [description, setDescription] = useState(
    assignment?.description ?? ''
  )
  const [maxScore, setMaxScore] = useState(
    String(assignment?.max_score ?? 10)
  )
  const [dueAt, setDueAt] = useState(
    toDateTimeLocal(assignment?.due_at ?? null)
  )

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isEditing = Boolean(assignment)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!title.trim()) {
      setError('กรุณากรอกชื่องาน')
      return
    }

    const score = Number(maxScore)

    if (!Number.isFinite(score) || score <= 0) {
      setError('คะแนนเต็มต้องมากกว่า 0')
      return
    }

    setSaving(true)
    setError('')

    const assignmentData = {
      title: title.trim(),
      description: description.trim() || null,
      max_score: score,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
    }

    let saveError

    if (assignment) {
      const result = await supabase
        .from('assignments')
        .update(assignmentData)
        .eq('id', assignment.id)
        .eq('course_id', course.id)

      saveError = result.error
    } else {
      const nextSortOrder =
        assignments.length > 0
          ? Math.max(
              ...assignments.map((item) => item.sort_order ?? 0)
            ) + 1
          : 1

      const result = await supabase
        .from('assignments')
        .insert({
          course_id: course.id,
          ...assignmentData,
          published: false,
          sort_order: nextSortOrder,
        })

      saveError = result.error
    }

    setSaving(false)

    if (saveError) {
      setError(saveError.message)
      return
    }

    onSaved()
  }

  return (
    <main className="course-detail">
      <section className="panel welcome">
        <div>
          <button
            className="btn"
            type="button"
            onClick={onBack}
            disabled={saving}
          >
            ← Back to Course
          </button>

          <div className="eyebrow" style={{ marginTop: 20 }}>
            Assignment Management
          </div>

          <h1>{isEditing ? 'แก้ไขงาน' : 'สร้างงานใหม่'}</h1>
          <p>{course.name}</p>
        </div>

        <div className="role-label">{roleLabel}</div>
      </section>

      <section className="panel" style={{ marginTop: 24 }}>
        <div className="head">
          <div>
            <div className="eyebrow">
              {isEditing ? 'EDIT ASSIGNMENT' : 'NEW ASSIGNMENT'}
            </div>
            <h2>{isEditing ? 'รายละเอียดงาน' : 'สร้างงานใหม่'}</h2>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label htmlFor="assignment-title">ชื่องาน</label>
            <input
              id="assignment-title"
              className="input"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="กรอกชื่องาน"
              required
              disabled={saving}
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
              onChange={(event) => setDescription(event.target.value)}
              placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)"
              rows={5}
              disabled={saving}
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
              onChange={(event) => setMaxScore(event.target.value)}
              required
              disabled={saving}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label htmlFor="assignment-due">กำหนดส่ง</label>
            <input
              id="assignment-due"
              className="input"
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              disabled={saving}
            />
          </div>

          {!isEditing && (
            <p className="meta">
              งานใหม่จะถูกสร้างเป็น Draft ก่อน นักศึกษาจะยังไม่เห็นจนกว่าอาจารย์จะเผยแพร่
            </p>
          )}

          {error && (
            <div className="alert" role="alert" style={{ marginTop: 16 }}>
              {error}
            </div>
          )}

          <div
            className="assignment-form-actions"
            style={{ marginTop: 24 }}
          >
            <button
              className="btn"
              type="submit"
              disabled={saving}
            >
              {saving
                ? 'กำลังบันทึก...'
                : isEditing
                  ? 'บันทึกการแก้ไข'
                  : 'สร้างงาน'}
            </button>

            <button
              className="assignment-cancel-btn"
              type="button"
              onClick={onBack}
              disabled={saving}
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}

export default AssignmentForm
