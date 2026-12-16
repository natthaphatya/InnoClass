
import { useEffect, useMemo, useRef, useState } from 'react'
import ExcelJS from 'exceljs'
import { supabase } from '../lib/supabaseClient'
import type { Assignment, Course } from '../types'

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

type ImportMode = 'combined' | 'single'

type ScoreChange = {
  rowNumber: number
  email: string
  studentName: string
  studentId: string
  assignmentId: string
  assignmentTitle: string
  score: number
  maxScore: number
  previousScore: number | null
}

type ImportPreview = {
  changes: ScoreChange[]
  errors: string[]
  unmatched: string[]
  rowsRead: number
}

type ExcelManagerProps = {
  course: Course
  students: CourseStudent[]
  assignments: Assignment[]
  scores: ScoreRecord[]
  onImportComplete: () => void
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase()
}

function studentName(student: CourseStudent) {
  const name = student.display_name?.trim()
  if (name && name.toLowerCase() !== 'student') return name
  return student.email?.split('@')[0] || 'ไม่ระบุชื่อ'
}

function assignmentHeader(
  assignment: Assignment,
  assignments: Assignment[]
) {
  const sameTitle = assignments.filter(
    (item) => item.title.trim() === assignment.title.trim()
  )

  return sameTitle.length > 1
    ? `${assignment.title} [${assignment.id.slice(0, 8)}]`
    : assignment.title
}

function safeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'Course'
}

async function downloadWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string
) {
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = filename

  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()

  URL.revokeObjectURL(url)
}

function styleHeader(row: ExcelJS.Row) {
  row.font = {
    bold: true,
    color: { argb: 'FFFFFFFF' },
  }

  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFC8102E' },
  }

  row.alignment = {
    vertical: 'middle',
    horizontal: 'center',
  }

  row.height = 24
}

function getCellText(cell: ExcelJS.Cell) {
  if (cell.value === null || cell.value === undefined) return ''
  return String(cell.text || cell.value).trim()
}

function getCellRawValue(cell: ExcelJS.Cell): unknown {
  const value = cell.value

  if (value && typeof value === 'object' && 'result' in value) {
    return value.result
  }

  return value
}

function ExcelManager({
  course,
  students,
  assignments,
  scores,
  onImportComplete,
}: ExcelManagerProps) {
  const publishedAssignments = useMemo(
    () =>
      [...assignments]
        .filter((assignment) => assignment.published)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [assignments]
  )

  const [mode, setMode] = useState<ImportMode>('combined')

  const [singleAssignmentId, setSingleAssignmentId] = useState(
    publishedAssignments[0]?.id || ''
  )

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [working, setWorking] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (publishedAssignments.length === 0) {
      setSingleAssignmentId('')
      return
    }

    const stillExists = publishedAssignments.some(
      (assignment) => assignment.id === singleAssignmentId
    )

    if (!stillExists) {
      setSingleAssignmentId(publishedAssignments[0].id)
    }
  }, [publishedAssignments, singleAssignmentId])

  const studentsByEmail = useMemo(() => {
    const map = new Map<string, CourseStudent[]>()

    students.forEach((student) => {
      if (!student.email?.trim()) return

      const key = normalizeEmail(student.email)
      map.set(key, [...(map.get(key) || []), student])
    })

    return map
  }, [students])

  const scoreLookup = useMemo(() => {
    const map = new Map<string, number>()

    scores.forEach((record) => {
      map.set(
        `${record.assignment_id}:${record.student_id}`,
        Number(record.score)
      )
    })

    return map
  }, [scores])

  async function createCombinedWorkbook(includeScores: boolean) {
    const workbook = new ExcelJS.Workbook()

    workbook.creator = 'InnoClass'
    workbook.subject = `คะแนนรายวิชา ${course.name}`
    workbook.created = new Date()

    const worksheet = workbook.addWorksheet('Scores')
    worksheet.views = [{ state: 'frozen', ySplit: 1 }]

    const headers = [
      'Email',
      'Student Name',
      ...publishedAssignments.map((assignment) =>
        assignmentHeader(assignment, publishedAssignments)
      ),
    ]

    worksheet.addRow(headers)
    styleHeader(worksheet.getRow(1))

    worksheet.getColumn(1).width = 32
    worksheet.getColumn(2).width = 28

    publishedAssignments.forEach((_, index) => {
      worksheet.getColumn(index + 3).width = 20
    })

    students.forEach((student) => {
      const rowValues: (string | number | null)[] = [
        student.email || '',
        studentName(student),
      ]

      publishedAssignments.forEach((assignment) => {
        const score = scoreLookup.get(
          `${assignment.id}:${student.student_id}`
        )

        rowValues.push(
          includeScores && score !== undefined ? score : null
        )
      })

      worksheet.addRow(rowValues)
    })

    if (headers.length > 2) {
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: {
          row: Math.max(1, students.length + 1),
          column: headers.length,
        },
      }
    }

    return workbook
  }

  async function handleExport() {
    setWorking(true)
    setError('')
    setMessage('')

    try {
      const workbook = await createCombinedWorkbook(true)

      await downloadWorkbook(
        workbook,
        `InnoClass-${safeFileName(course.name)}-Scores.xlsx`
      )

      setMessage('ส่งออกคะแนนเป็นไฟล์ Excel เรียบร้อยแล้ว')
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? `ส่งออกไฟล์ไม่สำเร็จ: ${exportError.message}`
          : 'ส่งออกไฟล์ไม่สำเร็จ'
      )
    } finally {
      setWorking(false)
    }
  }

  async function handleDownloadCombinedTemplate() {
    setWorking(true)
    setError('')
    setMessage('')

    try {
      const workbook = await createCombinedWorkbook(false)

      await downloadWorkbook(
        workbook,
        `InnoClass-${safeFileName(course.name)}-Template-All.xlsx`
      )

      setMessage('ดาวน์โหลด Template สำหรับทุกงานเรียบร้อยแล้ว')
    } catch (templateError) {
      setError(
        templateError instanceof Error
          ? `สร้าง Template ไม่สำเร็จ: ${templateError.message}`
          : 'สร้าง Template ไม่สำเร็จ'
      )
    } finally {
      setWorking(false)
    }
  }

  async function handleDownloadSingleTemplate() {
    const assignment = publishedAssignments.find(
      (item) => item.id === singleAssignmentId
    )

    if (!assignment) {
      setError('กรุณาเลือกงานที่ต้องการก่อนดาวน์โหลด Template')
      return
    }

    setWorking(true)
    setError('')
    setMessage('')

    try {
      const workbook = new ExcelJS.Workbook()
      const worksheet = workbook.addWorksheet('Scores')

      worksheet.views = [{ state: 'frozen', ySplit: 1 }]

      worksheet.addRow(['Email', 'Student Name', 'Score'])
      styleHeader(worksheet.getRow(1))

      worksheet.getColumn(1).width = 32
      worksheet.getColumn(2).width = 28
      worksheet.getColumn(3).width = 18

      students.forEach((student) => {
        worksheet.addRow([
          student.email || '',
          studentName(student),
          null,
        ])
      })

      await downloadWorkbook(
        workbook,
        `InnoClass-${safeFileName(course.name)}-${safeFileName(assignment.title)}-Template.xlsx`
      )

      setMessage(
        `ดาวน์โหลด Template ของงาน ${assignment.title} เรียบร้อยแล้ว`
      )
    } catch (templateError) {
      setError(
        templateError instanceof Error
          ? `สร้าง Template ไม่สำเร็จ: ${templateError.message}`
          : 'สร้าง Template ไม่สำเร็จ'
      )
    } finally {
      setWorking(false)
    }
  }

  async function handleBuildPreview() {
    if (!selectedFile) {
      setError('กรุณาเลือกไฟล์ Excel ก่อน')
      return
    }

    if (mode === 'single' && !singleAssignmentId) {
      setError('กรุณาเลือกงานที่ต้องการนำเข้าคะแนน')
      return
    }

    setWorking(true)
    setError('')
    setMessage('')
    setPreview(null)
    setConfirmOpen(false)

    try {
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(await selectedFile.arrayBuffer())

      const worksheet = workbook.worksheets[0]

      if (!worksheet) {
        throw new Error('ไม่พบแผ่นงานในไฟล์ Excel')
      }

      const headerRow = worksheet.getRow(1)

      const emailColumn = Array.from(
        { length: headerRow.cellCount },
        (_, index) => index + 1
      ).find(
        (column) =>
          getCellText(headerRow.getCell(column)).toLowerCase() === 'email'
      )

      const nameColumn = Array.from(
        { length: headerRow.cellCount },
        (_, index) => index + 1
      ).find((column) => {
        const header = getCellText(
          headerRow.getCell(column)
        ).toLowerCase()

        return header === 'student name' || header === 'name'
      })

      if (!emailColumn) {
        throw new Error('ไม่พบคอลัมน์ Email ในแถวแรกของไฟล์')
      }

      const assignmentColumns = new Map<number, Assignment>()

      if (mode === 'single') {
        const scoreColumn = Array.from(
          { length: headerRow.cellCount },
          (_, index) => index + 1
        ).find(
          (column) =>
            getCellText(headerRow.getCell(column)).toLowerCase() === 'score'
        )

        if (!scoreColumn) {
          throw new Error('ไฟล์งานเดียวต้องมีคอลัมน์ Score')
        }

        const assignment = publishedAssignments.find(
          (item) => item.id === singleAssignmentId
        )

        if (!assignment) {
          throw new Error('ไม่พบงานที่เลือก หรือ งานนั้นยังไม่ได้เผยแพร่')
        }

        assignmentColumns.set(scoreColumn, assignment)
      } else {
        const assignmentByHeader = new Map<string, Assignment>()

        publishedAssignments.forEach((assignment) => {
          assignmentByHeader.set(
            assignmentHeader(
              assignment,
              publishedAssignments
            ).trim().toLowerCase(),
            assignment
          )
        })

        for (
          let column = 1;
          column <= headerRow.cellCount;
          column += 1
        ) {
          const header = getCellText(
            headerRow.getCell(column)
          ).trim().toLowerCase()

          const assignment = assignmentByHeader.get(header)

          if (assignment) {
            assignmentColumns.set(column, assignment)
          }
        }

        if (assignmentColumns.size === 0) {
          throw new Error(
            'ไม่พบคอลัมน์ชื่องานที่ตรงกับงานที่เผยแพร่ในรายวิชานี้ กรุณาใช้ Template ของ InnoClass'
          )
        }
      }

      const changes: ScoreChange[] = []
      const errors: string[] = []
      const unmatched = new Set<string>()
      const seenEmails = new Set<string>()

      let rowsRead = 0

      worksheet.eachRow(
        { includeEmpty: false },
        (row, rowNumber) => {
          if (rowNumber === 1) return

          const email = getCellText(row.getCell(emailColumn))
          const name = nameColumn
            ? getCellText(row.getCell(nameColumn))
            : ''

          const hasAnyScore = Array.from(
            assignmentColumns.keys()
          ).some((column) => {
            const value = getCellRawValue(row.getCell(column))

            return (
              value !== null &&
              value !== undefined &&
              String(value).trim() !== ''
            )
          })

          if (!email && !hasAnyScore) return

          rowsRead += 1

          if (!email) {
            errors.push(`แถว ${rowNumber}: ไม่มี Email`)
            return
          }

          const normalizedEmail = normalizeEmail(email)

          if (seenEmails.has(normalizedEmail)) {
            errors.push(`แถว ${rowNumber}: Email ${email} ซ้ำในไฟล์`)
            return
          }

          seenEmails.add(normalizedEmail)

          const matchedStudents =
            studentsByEmail.get(normalizedEmail) || []

          if (matchedStudents.length === 0) {
            unmatched.add(email)
            return
          }

          if (matchedStudents.length > 1) {
            errors.push(
              `แถว ${rowNumber}: Email ${email} ซ้ำในรายชื่อนักศึกษา`
            )
            return
          }

          const student = matchedStudents[0]

          assignmentColumns.forEach((assignment, column) => {
            const rawValue = getCellRawValue(row.getCell(column))

            if (
              rawValue === null ||
              rawValue === undefined ||
              String(rawValue).trim() === ''
            ) {
              return
            }

            const score =
              typeof rawValue === 'number'
                ? rawValue
                : Number(
                    String(rawValue).trim().replace(',', '.')
                  )

            if (!Number.isFinite(score)) {
              errors.push(
                `แถว ${rowNumber}: คะแนนของงาน ${assignment.title} ไม่ใช่ตัวเลข`
              )
              return
            }

            if (score < 0) {
              errors.push(
                `แถว ${rowNumber}: คะแนนของงาน ${assignment.title} ต้องไม่ติดลบ`
              )
              return
            }

            if (score > Number(assignment.max_score)) {
              errors.push(
                `แถว ${rowNumber}: ${studentName(student)} ได้ ${score} คะแนน ซึ่งเกินคะแนนเต็ม ${assignment.max_score} ของงาน ${assignment.title}`
              )
              return
            }

            changes.push({
              rowNumber,
              email: student.email || email,
              studentName: name || studentName(student),
              studentId: student.student_id,
              assignmentId: assignment.id,
              assignmentTitle: assignment.title,
              score,
              maxScore: Number(assignment.max_score),
              previousScore:
                scoreLookup.get(
                  `${assignment.id}:${student.student_id}`
                ) ?? null,
            })
          })
        }
      )

      setPreview({
        changes,
        errors,
        unmatched: [...unmatched],
        rowsRead,
      })

      if (errors.length > 0) {
        setMessage(
          'ตรวจสอบไฟล์แล้ว พบรายการที่ต้องแก้ไขก่อนบันทึก'
        )
      } else if (changes.length === 0) {
        setMessage(
          'ไม่พบคะแนนใหม่ในไฟล์ หรือไม่มี Email ที่ตรงกับรายชื่อนักศึกษา'
        )
      } else {
        setMessage(
          'ตรวจสอบข้อมูลแล้ว กรุณาตรวจ Preview ก่อนยืนยันบันทึก'
        )
      }
    } catch (parseError) {
      setError(
        parseError instanceof Error
          ? `อ่านไฟล์ไม่สำเร็จ: ${parseError.message}`
          : 'อ่านไฟล์ไม่สำเร็จ กรุณาตรวจสอบว่าเป็นไฟล์ .xlsx'
      )
    } finally {
      setWorking(false)
    }
  }

  function handleConfirmImport() {
    if (
      !preview ||
      preview.errors.length > 0 ||
      preview.changes.length === 0
    ) {
      return
    }

    setConfirmOpen(true)
  }

  async function handleSaveImport() {
    if (
      !preview ||
      preview.errors.length > 0 ||
      preview.changes.length === 0
    ) {
      return
    }

    setWorking(true)
    setError('')
    setMessage('')

    try {
      const payload = preview.changes.map((change) => ({
        assignment_id: change.assignmentId,
        student_id: change.studentId,
        score: change.score,
        updated_at: new Date().toISOString(),
      }))

      const { error: saveError } = await supabase
        .from('scores')
        .upsert(payload, {
          onConflict: 'assignment_id,student_id',
        })

      if (saveError) {
        throw new Error(saveError.message)
      }

      const savedCount = payload.length

      setConfirmOpen(false)
      setPreview(null)
      setSelectedFile(null)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      setMessage(`นำเข้าคะแนนสำเร็จ ${savedCount} รายการ`)
      onImportComplete()
    } catch (saveError) {
      setConfirmOpen(false)

      setError(
        saveError instanceof Error
          ? `บันทึกคะแนนไม่สำเร็จ: ${saveError.message}`
          : 'บันทึกคะแนนไม่สำเร็จ'
      )
    } finally {
      setWorking(false)
    }
  }

  function handleModeChange(nextMode: ImportMode) {
    setMode(nextMode)
    setPreview(null)
    setError('')
    setMessage('')
    setConfirmOpen(false)
  }

  function handleFileChange(file: File | null) {
    setSelectedFile(file)
    setPreview(null)
    setError('')
    setMessage('')
    setConfirmOpen(false)
  }

  return (
    <section className="panel" style={{ marginTop: 24 }}>
      <div className="head">
        <div>
          <div className="eyebrow">Excel Import / Export</div>
          <h2>นำเข้าและส่งออกคะแนน Excel</h2>
        </div>
      </div>

      <p className="meta" style={{ lineHeight: 1.7 }}>
        ใช้ไฟล์ .xlsx เท่านั้น โดยใช้ Email จับคู่กับบัญชีนักศึกษา คะแนนทดลองของนักศึกษาจะไม่ถูกแก้ไข
      </p>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          marginTop: 18,
        }}
      >
        <button
          className="btn"
          type="button"
          onClick={() => void handleExport()}
          disabled={working}
        >
          {working ? 'กำลังประมวลผล...' : 'ส่งออกคะแนน .xlsx'}
        </button>

        <button
          className="assignment-edit-btn"
          type="button"
          onClick={() => void handleDownloadCombinedTemplate()}
          disabled={working}
        >
          Template ทุกงาน
        </button>
      </div>

      <div
        style={{
          borderTop: '1px solid var(--line)',
          marginTop: 24,
          paddingTop: 22,
        }}
      >
        <h3 style={{ marginBottom: 12 }}>
          นำเข้าคะแนนจาก Excel
        </h3>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 16,
          }}
        >
          <button
            className={mode === 'combined' ? 'btn' : 'assignment-edit-btn'}
            type="button"
            onClick={() => handleModeChange('combined')}
            disabled={working}
          >
            ไฟล์รวมหลายงาน
          </button>

          <button
            className={mode === 'single' ? 'btn' : 'assignment-edit-btn'}
            type="button"
            onClick={() => handleModeChange('single')}
            disabled={working}
          >
            ไฟล์งานเดียว
          </button>
        </div>

        {mode === 'single' && (
          <div style={{ marginBottom: 16, maxWidth: 520 }}>
            <label
              htmlFor="excel-single-assignment"
              style={{
                display: 'block',
                marginBottom: 8,
              }}
            >
              เลือกงานที่ต้องการนำเข้าคะแนน
            </label>

            <select
              id="excel-single-assignment"
              className="input"
              value={singleAssignmentId}
              onChange={(event) => {
                setSingleAssignmentId(event.target.value)
                setPreview(null)
              }}
              disabled={working}
            >
              {publishedAssignments.map((assignment) => (
                <option key={assignment.id} value={assignment.id}>
                  {assignment.title} (เต็ม {assignment.max_score})
                </option>
              ))}
            </select>

            <button
              className="assignment-edit-btn"
              type="button"
              onClick={() => void handleDownloadSingleTemplate()}
              disabled={working || publishedAssignments.length === 0}
              style={{ marginTop: 10 }}
            >
              ดาวน์โหลด Template งานนี้
            </button>
          </div>
        )}

        <div style={{ marginBottom: 12 }}>
          <label
            htmlFor="excel-import-file"
            style={{
              display: 'block',
              marginBottom: 8,
            }}
          >
            เลือกไฟล์ Excel (.xlsx)
          </label>

          <input
            ref={fileInputRef}
            id="excel-import-file"
            className="input"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) =>
              handleFileChange(event.target.files?.[0] || null)
            }
            disabled={working}
          />
        </div>

        <button
          className="btn"
          type="button"
          onClick={() => void handleBuildPreview()}
          disabled={
            working ||
            !selectedFile ||
            publishedAssignments.length === 0
          }
        >
          {working ? 'กำลังตรวจสอบ...' : 'ตรวจสอบและแสดง Preview'}
        </button>
      </div>

      {error && (
        <div
          className="alert"
          role="alert"
          style={{ marginTop: 16 }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          className="alert"
          role="status"
          style={{ marginTop: 16 }}
        >
          {message}
        </div>
      )}

      {preview && (
        <div
          style={{
            borderTop: '1px solid var(--line)',
            marginTop: 24,
            paddingTop: 22,
          }}
        >
          <div className="head">
            <div>
              <div className="eyebrow">Import Preview</div>
              <h3>ผลการตรวจสอบไฟล์</h3>
            </div>

            <span className="course-count">
              อ่าน {preview.rowsRead} แถว
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              margin: '14px 0',
            }}
          >
            <span className="course-count">
              คะแนนที่จะบันทึก {preview.changes.length} รายการ
            </span>

            <span className="course-count">
              ไม่พบ Email {preview.unmatched.length} รายการ
            </span>

            <span className="course-count">
              ข้อผิดพลาด {preview.errors.length} รายการ
            </span>
          </div>

          {preview.errors.length > 0 && (
            <div
              className="alert"
              role="alert"
              style={{ marginBottom: 16 }}
            >
              <strong>ต้องแก้ไขก่อนบันทึก</strong>

              <ul style={{ margin: '8px 0 0', paddingLeft: 22 }}>
                {preview.errors.slice(0, 30).map((item, index) => (
                  <li key={`${index}-${item}`}>{item}</li>
                ))}
              </ul>

              {preview.errors.length > 30 && (
                <p>และอีก {preview.errors.length - 30} รายการ</p>
              )}
            </div>
          )}

          {preview.unmatched.length > 0 && (
            <div
              className="alert"
              role="status"
              style={{ marginBottom: 16 }}
            >
              <strong>
                Email ที่ไม่พบในรายชื่อนักศึกษา (จะไม่ถูกนำเข้า)
              </strong>

              <ul style={{ margin: '8px 0 0', paddingLeft: 22 }}>
                {preview.unmatched.slice(0, 30).map((email) => (
                  <li key={email}>{email}</li>
                ))}
              </ul>

              {preview.unmatched.length > 30 && (
                <p>และอีก {preview.unmatched.length - 30} รายการ</p>
              )}
            </div>
          )}

          {preview.changes.length > 0 && (
            <div
              style={{
                overflowX: 'auto',
                border: '1px solid var(--line)',
                borderRadius: 12,
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  minWidth: 650,
                }}
              >
                <thead>
                  <tr>
                    {[
                      'Email',
                      'ชื่อนักศึกษา',
                      'งาน',
                      'คะแนนเดิม',
                      'คะแนนใหม่',
                      'คะแนนเต็ม',
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: 12,
                          textAlign: 'left',
                          borderBottom: '1px solid var(--line)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {preview.changes.slice(0, 50).map((change, index) => (
                    <tr
                      key={`${change.studentId}-${change.assignmentId}-${index}`}
                    >
                      <td style={{ padding: 12, borderBottom: '1px solid var(--line)' }}>
                        {change.email}
                      </td>

                      <td style={{ padding: 12, borderBottom: '1px solid var(--line)' }}>
                        {change.studentName}
                      </td>

                      <td style={{ padding: 12, borderBottom: '1px solid var(--line)' }}>
                        {change.assignmentTitle}
                      </td>

                      <td style={{ padding: 12, borderBottom: '1px solid var(--line)' }}>
                        {change.previousScore ?? '—'}
                      </td>

                      <td
                        style={{
                          padding: 12,
                          borderBottom: '1px solid var(--line)',
                          fontWeight: 700,
                        }}
                      >
                        {change.score}
                      </td>

                      <td style={{ padding: 12, borderBottom: '1px solid var(--line)' }}>
                        {change.maxScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {preview.changes.length > 50 && (
                <p className="meta" style={{ padding: 12 }}>
                  แสดง 50 รายการแรก จากทั้งหมด {preview.changes.length} รายการ
                </p>
              )}
            </div>
          )}

          <div
            className="assignment-form-actions"
            style={{ marginTop: 18 }}
          >
            <button
              className="btn"
              type="button"
              onClick={handleConfirmImport}
              disabled={
                working ||
                preview.errors.length > 0 ||
                preview.changes.length === 0
              }
            >
              {working
                ? 'กำลังบันทึก...'
                : `ยืนยันบันทึก ${preview.changes.length} คะแนน`}
            </button>

            <button
              className="assignment-cancel-btn"
              type="button"
              onClick={() => setPreview(null)}
              disabled={working}
            >
              ยกเลิก Preview
            </button>
          </div>
        </div>
      )}

      <p
        className="meta"
        style={{ marginTop: 18, lineHeight: 1.7 }}
      >
        หมายเหตุ: ช่องคะแนนว่างจะคงคะแนนเดิมไว้ ส่วนเลข 0
        จะถูกบันทึกเป็นศูนย์จริง คะแนนเกินคะแนนเต็มหรือ Email
        ซ้ำจะหยุดการนำเข้าเพื่อให้แก้ไขก่อน
      </p>

      {/* Modal ยืนยันบันทึกคะแนน */}
      {confirmOpen && preview && (
        <div
          onClick={() => {
            if (!working) setConfirmOpen(false)
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            background: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(5px)',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="excel-confirm-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              padding: 28,
              borderRadius: 18,

              // พื้นหลังทึบ ป้องกันเนื้อหาด้านหลังทะลุ
              background: '#FFFFFF',
              color: '#181818',

              border: '1px solid #E5E5E5',
              boxShadow: '0 24px 80px rgba(0,0,0,0.35)',
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: '#FCE8EC',
                color: '#C8102E',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                fontWeight: 700,
                marginBottom: 18,
              }}
            >
              !
            </div>

            <h2
              id="excel-confirm-title"
              style={{
                margin: '0 0 10px',
                color: '#181818',
                fontSize: 22,
              }}
            >
              ยืนยันการบันทึกคะแนน
            </h2>

            <p
              style={{
                color: '#555555',
                lineHeight: 1.7,
                margin: '0 0 18px',
                fontSize: 14,
              }}
            >
              คุณกำลังนำเข้าคะแนนจำนวน{' '}
              <strong style={{ color: '#181818' }}>
                {preview.changes.length} รายการ
              </strong>{' '}
              จากไฟล์ Excel
            </p>

            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: '#F5F5F5',
                color: '#333333',
                border: '1px solid #E5E5E5',
                marginBottom: 22,
              }}
            >
              <p
                style={{
                  margin: 0,
                  lineHeight: 1.9,
                  color: '#333333',
                  fontSize: 14,
                  overflowWrap: 'anywhere',
                }}
              >
                <strong style={{ color: '#181818' }}>ไฟล์:</strong>{' '}
                {selectedFile?.name || '-'}

                <br />

                ช่องว่างจะคงคะแนนเดิมไว้

                <br />

                เลข 0 จะถูกบันทึกเป็นศูนย์จริง
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <button
                className="assignment-cancel-btn"
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={working}
              >
                ยกเลิก
              </button>

              <button
                className="btn"
                type="button"
                onClick={() => void handleSaveImport()}
                disabled={working}
              >
                {working
                  ? 'กำลังบันทึก...'
                  : 'ยืนยันบันทึกคะแนน'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default ExcelManager
