
import { useState } from 'react'

type DemoProps = {
  onExit: () => void
}

type DemoAssignment = {
  id: number
  title: string
  maxScore: number
  dueDate: string
}

const initialAssignments: DemoAssignment[] = [
  { id: 1, title: 'งานที่ 1 : แนวคิดนวัตกรรม', maxScore: 20, dueDate: '10 ธ.ค. 2569' },
  { id: 2, title: 'งานที่ 2 : ออกแบบผลงาน', maxScore: 30, dueDate: '17 ธ.ค. 2569' },
  { id: 3, title: 'งานที่ 3 : นำเสนอผลงาน', maxScore: 50, dueDate: '25 ธ.ค. 2569' },
]

const initialStudents = [
  { id: 1, name: 'นักเรียนตัวอย่าง 1', scores: [18, 25, 42] },
  { id: 2, name: 'นักเรียนตัวอย่าง 2', scores: [16, 27, 40] },
  { id: 3, name: 'นักเรียนตัวอย่าง 3', scores: [20, 28, 45] },
]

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

function Demo({ onExit }: DemoProps) {
  const [role, setRole] = useState<'student' | 'teacher'>('student')
  const [students, setStudents] = useState(initialStudents)
  const [selectedStudent, setSelectedStudent] = useState(1)

  const currentStudent =
    students.find((student) => student.id === selectedStudent) ??
    students[0]

  const totalScore = currentStudent.scores.reduce(
    (total, score) => total + score,
    0
  )

  function updateScore(
    studentId: number,
    assignmentIndex: number,
    value: string
  ) {
    const score = value === '' ? 0 : Number(value)
    const maxScore = initialAssignments[assignmentIndex].maxScore

    if (!Number.isFinite(score) || score < 0 || score > maxScore) return

    setStudents((current) =>
      current.map((student) =>
        student.id === studentId
          ? {
              ...student,
              scores: student.scores.map((oldScore, index) =>
                index === assignmentIndex ? score : oldScore
              ),
            }
          : student
      )
    )
  }

  return (
    <main className="demo-page">
      <div className="demo-heading">
        <div>
          <div className="eyebrow">INNOCLASS DEMO</div>
          <h1>ตัวอย่างระบบจัดการคะแนน</h1>
          <p>รายวิชา Innovation</p>
        </div>

        <button className="demo-exit-btn" onClick={onExit}>
          ออกจาก Demo
        </button>
      </div>

      <div className="demo-notice">
        นี่คือข้อมูลจำลอง การแก้ไขคะแนนจะไม่ถูกบันทึกลงฐานข้อมูลจริง
      </div>

      <div className="demo-role-switch">
        <button
          className={role === 'student' ? 'active' : ''}
          onClick={() => setRole('student')}
        >
          มุมมองนักเรียน
        </button>

        <button
          className={role === 'teacher' ? 'active' : ''}
          onClick={() => setRole('teacher')}
        >
          มุมมองอาจารย์
        </button>
      </div>

      <section className="demo-course-card">
        <div>
          <div className="eyebrow">COURSE</div>
          <h2>Innovation</h2>
          <p>รายวิชานวัตกรรม</p>
        </div>

        <div className="demo-course-meta">
          <span>3 งาน</span>
          <span>คะแนนเต็ม 100 คะแนน</span>
        </div>
      </section>

      {role === 'student' ? (
        <>
          <section className="demo-score-card">
            <div>
              <div className="eyebrow">YOUR SCORE</div>
              <h2>{totalScore} <small>/ 100</small></h2>
              <p>คะแนนรวมปัจจุบัน</p>
            </div>

            <div className="demo-grade">
              <span>เกรด</span>
              <strong>{getGrade(totalScore)}</strong>
            </div>
          </section>

          <section className="demo-panel">
            <div className="demo-panel-heading">
              <div>
                <div className="eyebrow">MY ASSIGNMENTS</div>
                <h2>รายการงานและคะแนน</h2>
              </div>
            </div>

            <div className="demo-assignment-list">
              {initialAssignments.map((assignment, index) => (
                <article className="demo-assignment" key={assignment.id}>
                  <div className="demo-assignment-number">
                    {String(index + 1).padStart(2, '0')}
                  </div>

                  <div className="demo-assignment-info">
                    <h3>{assignment.title}</h3>
                    <p>กำหนดส่ง {assignment.dueDate}</p>
                  </div>

                  <div className="demo-assignment-score">
                    <strong>{currentStudent.scores[index]}</strong>
                    <span>/ {assignment.maxScore}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="demo-panel">
            <div className="demo-panel-heading">
              <div>
                <div className="eyebrow">STUDENT SCORES</div>
                <h2>จัดการคะแนนนักเรียน</h2>
              </div>

              <span className="demo-student-count">
                {students.length} นักเรียน
              </span>
            </div>

            <label className="demo-select-label" htmlFor="demo-student">
              เลือกนักเรียน
            </label>

            <select
              id="demo-student"
              className="input"
              value={selectedStudent}
              onChange={(e) => setSelectedStudent(Number(e.target.value))}
            >
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name}
                </option>
              ))}
            </select>

            <div className="demo-score-editor">
              {initialAssignments.map((assignment, index) => (
                <div className="demo-score-row" key={assignment.id}>
                  <div>
                    <strong>{assignment.title}</strong>
                    <p>คะแนนเต็ม {assignment.maxScore} คะแนน</p>
                  </div>

                  <input
                    className="input demo-score-input"
                    type="number"
                    min="0"
                    max={assignment.maxScore}
                    step="0.5"
                    value={currentStudent.scores[index]}
                    onChange={(e) =>
                      updateScore(
                        currentStudent.id,
                        index,
                        e.target.value
                      )
                    }
                  />
                </div>
              ))}
            </div>

            <div className="demo-total">
              <div>
                <span>คะแนนรวม</span>
                <strong>{totalScore} / 100</strong>
              </div>

              <div>
                <span>เกรด</span>
                <strong>{getGrade(totalScore)}</strong>
              </div>
            </div>

            <p className="demo-hint">
              ทดลองเปลี่ยนคะแนนด้านบนได้ ข้อมูลจะเปลี่ยนเฉพาะใน Demo นี้
            </p>
          </section>

          <section className="demo-panel">
            <div className="eyebrow">CLASS OVERVIEW</div>
            <h2>ภาพรวมคะแนนในชั้นเรียน</h2>

            <div className="demo-table-wrapper">
              <table className="demo-table">
                <thead>
                  <tr>
                    <th>นักเรียน</th>
                    <th>งาน 1</th>
                    <th>งาน 2</th>
                    <th>งาน 3</th>
                    <th>รวม</th>
                    <th>เกรด</th>
                  </tr>
                </thead>

                <tbody>
                  {students.map((student) => {
                    const total = student.scores.reduce(
                      (sum, score) => sum + score,
                      0
                    )

                    return (
                      <tr key={student.id}>
                        <td>{student.name}</td>
                        {student.scores.map((score, index) => (
                          <td key={index}>{score}</td>
                        ))}
                        <td>{total}</td>
                        <td>{getGrade(total)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  )
}

export default Demo
