
import { useState } from 'react'

type StudentGuideProps = {
  onBack: () => void
}

const sections = [
  { id: 'login', title: 'การเข้าสู่ระบบ', number: '01' },
  { id: 'join-course', title: 'การเข้าร่วมรายวิชา', number: '02' },
  { id: 'score-overview', title: 'การดูคะแนน', number: '03' },
  { id: 'assignments', title: 'งานและกำหนดส่ง', number: '04' },
  { id: 'score-calculator', title: 'ทดลองคำนวณคะแนน', number: '05' },
  { id: 'ranking', title: 'อันดับคะแนน', number: '06' },
  { id: 'notifications', title: 'การแจ้งเตือน', number: '07' },
  { id: 'faq', title: 'คำถามที่พบบ่อย', number: '08' },
]

const faqs = [
  {
    question: 'เข้าสู่ระบบ InnoClass ได้อย่างไร?',
    answer:
      'เลือกเข้าสู่ระบบด้วย Google และใช้บัญชี Google ที่ต้องการเข้าใช้งาน',
  },
  {
    question: 'ทำไมจึงไม่พบรายวิชาที่ต้องการ?',
    answer:
      'ตรวจสอบว่าคุณเข้าสู่ระบบด้วยบัญชีที่ถูกต้องแล้วหรือยัง และตรวจสอบรหัสเข้าร่วมรายวิชาที่ได้รับ',
  },
  {
    question: 'เข้าร่วมรายวิชาด้วยวิธีใด?',
    answer:
      'ไปที่หน้า My Courses เลือกเข้าร่วมรายวิชา แล้วกรอกรหัสเข้าร่วมที่ได้รับ',
  },
  {
    question: 'ทำไมคะแนนของงานจึงยังไม่แสดง?',
    answer:
      'คะแนนอาจยังไม่ได้รับการบันทึกหรือเผยแพร่ในระบบ',
  },
  {
    question: 'คะแนนทดลองมีผลต่อคะแนนจริงหรือไม่?',
    answer:
      'ไม่มี คะแนนทดลองใช้สำหรับคำนวณและประเมินผลด้วยตนเองเท่านั้น ไม่ได้เปลี่ยนแปลงคะแนนจริงในระบบ',
  },
  {
    question: 'สามารถแก้ไขคะแนนของตัวเองได้หรือไม่?',
    answer:
      'นักศึกษาไม่สามารถแก้ไขคะแนนจริงได้',
  },
  {
    question: 'ทำไมไม่มีการแจ้งเตือนงาน?',
    answer:
      'ระบบแจ้งเตือนงานที่เผยแพร่แล้วและมีกำหนดส่งภายใน 3 วัน โดยงานที่มีคะแนนบันทึกแล้วจะไม่แสดงในการแจ้งเตือน',
  },
]

function StudentGuide({ onBack }: StudentGuideProps) {
  const [activeSection, setActiveSection] = useState('login')

  function scrollToSection(id: string) {
    setActiveSection(id)

    document.getElementById(id)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
    setActiveSection('login')
  }

  return (
    <main className="student-guide-page">
      <div className="student-guide-container">
        <header className="student-guide-heading">
          <div>
            <span className="student-guide-eyebrow">
              INNOCLASS / HELP CENTER
            </span>

            <h1>คู่มือการใช้งาน</h1>

            <p>
              คู่มือสำหรับนักศึกษา เรียนรู้การใช้งานระบบและตรวจสอบคะแนน
              ได้อย่างง่ายดาย
            </p>
          </div>

          <button
            type="button"
            className="student-guide-back"
            onClick={onBack}
          >
            <span>←</span>
            กลับหน้าก่อนหน้า
          </button>
        </header>

        <div className="student-guide-layout">
          <aside className="student-guide-sidebar">
            <div className="student-guide-sidebar-heading">
              <span>CONTENTS</span>
              <h2>สารบัญ</h2>
            </div>

            <nav className="student-guide-nav">
              {sections.map((section) => (
                <button
                  type="button"
                  key={section.id}
                  className={`student-guide-nav-link ${
                    activeSection === section.id ? 'active' : ''
                  }`}
                  onClick={() => scrollToSection(section.id)}
                >
                  <span className="student-guide-nav-number">
                    {section.number}
                  </span>

                  <span className="student-guide-nav-title">
                    {section.title}
                  </span>

                  {activeSection === section.id && (
                    <span className="student-guide-nav-indicator" />
                  )}
                </button>
              ))}
            </nav>

            <div className="student-guide-sidebar-bottom">
              <span>INNOCLASS</span>
              <p>Student User Guide</p>
            </div>
          </aside>

          <div className="student-guide-content">
            <section className="student-guide-intro">
              <span>STUDENT GUIDE</span>
              <h2>เริ่มต้นใช้งาน InnoClass</h2>
              <p>
                รวมวิธีใช้งานระบบ ตั้งแต่การเข้าสู่ระบบ
                การเข้าร่วมรายวิชา ไปจนถึงการตรวจสอบคะแนน
              </p>
            </section>

            <section className="student-guide-section" id="login">
              <span className="student-guide-number">01</span>
              <h2>การเข้าสู่ระบบ</h2>
              <p>
                นักศึกษาสามารถเข้าสู่ระบบ InnoClass ด้วยบัญชี Google
                เพื่อเข้าถึงรายวิชาและข้อมูลคะแนนของตนเอง
              </p>
              <ol>
                <li>เปิดเว็บไซต์ InnoClass</li>
                <li>เลือกปุ่มเข้าสู่ระบบด้วย Google</li>
                <li>เลือกบัญชี Google ที่ต้องการใช้งาน</li>
                <li>เมื่อเข้าสู่ระบบสำเร็จ จะเข้าสู่หน้าหลักของเว็บไซต์</li>
              </ol>
            </section>

            <section className="student-guide-section" id="join-course">
              <span className="student-guide-number">02</span>
              <h2>การเข้าร่วมรายวิชา</h2>
              <p>
                นักศึกษาต้องเข้าร่วมรายวิชาก่อน
                จึงจะสามารถดูคะแนนและงานของรายวิชานั้นได้
              </p>
              <ol>
                <li>เข้าสู่หน้า My Courses</li>
                <li>เลือกปุ่มเข้าร่วมรายวิชา</li>
                <li>กรอกรหัสเข้าร่วมที่ได้รับ</li>
                <li>ยืนยันการเข้าร่วมรายวิชา</li>
              </ol>
              <div className="student-guide-note">
                ตรวจสอบรหัสเข้าร่วมให้ถูกต้องก่อนยืนยัน
              </div>
            </section>

            <section className="student-guide-section" id="score-overview">
              <span className="student-guide-number">03</span>
              <h2>การดูคะแนน (Score Overview)</h2>
              <p>
                เมื่อเปิดหน้ารายวิชา นักศึกษาสามารถตรวจสอบภาพรวมคะแนน
                ของตนเองได้จากส่วน Score Overview
              </p>
              <ul>
                <li>ดูคะแนนรวมที่ได้รับ</li>
                <li>ดูคะแนนของแต่ละงาน</li>
                <li>ตรวจสอบคะแนนเต็มของแต่ละงาน</li>
                <li>ตรวจสอบผลการประเมินตามเกณฑ์คะแนนของรายวิชา</li>
              </ul>
              <div className="student-guide-note">
                คะแนนที่แสดงขึ้นอยู่กับข้อมูลที่บันทึกไว้ในระบบ
              </div>
            </section>

            <section className="student-guide-section" id="assignments">
              <span className="student-guide-number">04</span>
              <h2>การดูงานและกำหนดส่ง</h2>
              <p>
                นักศึกษาสามารถตรวจสอบรายการงานที่เผยแพร่
                พร้อมรายละเอียดและกำหนดส่งได้ในหน้ารายวิชา
              </p>
              <ol>
                <li>เปิดรายวิชาที่ต้องการ</li>
                <li>ตรวจสอบรายการงาน</li>
                <li>เลือกงานเพื่อดูรายละเอียด</li>
                <li>ตรวจสอบคะแนนเต็มและกำหนดส่ง</li>
              </ol>
            </section>

            <section
              className="student-guide-section"
              id="score-calculator"
            >
              <span className="student-guide-number">05</span>
              <h2>การทดลองคำนวณคะแนน</h2>
              <p>
                ฟังก์ชันทดลองคะแนนช่วยให้นักศึกษาประเมินคะแนนรวม
                จากคะแนนที่ต้องการทดลองได้
              </p>
              <ol>
                <li>เปิดส่วนทดลองคำนวณคะแนนในหน้ารายวิชา</li>
                <li>กรอกคะแนนที่ต้องการทดลองในแต่ละงาน</li>
                <li>ตรวจสอบคะแนนรวมที่ระบบคำนวณให้</li>
                <li>ทดลองปรับคะแนนเพื่อเปรียบเทียบผลลัพธ์</li>
              </ol>
              <div className="student-guide-warning">
                คะแนนในส่วนทดลองเป็นเพียงการจำลอง
                ไม่มีผลต่อคะแนนจริงที่บันทึกไว้
              </div>
            </section>

            <section className="student-guide-section" id="ranking">
              <span className="student-guide-number">06</span>
              <h2>การดูอันดับคะแนน</h2>
              <p>
                นักศึกษาสามารถเปิดดูตารางอันดับคะแนนของรายวิชา
                เพื่อดูอันดับของตนเองได้
              </p>
              <ol>
                <li>เปิดหน้ารายวิชา</li>
                <li>เลือกปุ่ม Ranking</li>
                <li>ตรวจสอบอันดับและคะแนนที่แสดง</li>
              </ol>
            </section>

            <section
              className="student-guide-section"
              id="notifications"
            >
              <span className="student-guide-number">07</span>
              <h2>การแจ้งเตือน</h2>
              <p>
                ระบบแจ้งเตือนช่วยให้นักศึกษาตรวจสอบงานที่ใกล้ถึงกำหนดส่ง
              </p>
              <ul>
                <li>ตรวจสอบการแจ้งเตือนจากไอคอนกระดิ่งบนแถบด้านบน</li>
                <li>รายการแจ้งเตือนจะแสดงงานที่ใกล้ถึงกำหนดส่งภายใน 3 วัน</li>
                <li>เลือกการแจ้งเตือนเพื่อเปิดรายวิชาที่เกี่ยวข้อง</li>
              </ul>
            </section>

            <section className="student-guide-section" id="faq">
              <span className="student-guide-number">08</span>
              <h2>คำถามที่พบบ่อย</h2>
              <p>คำตอบสำหรับคำถามเกี่ยวกับการใช้งาน InnoClass</p>

              <div className="student-guide-faq-list">
                {faqs.map((faq, index) => (
                  <details
                    className="student-guide-faq-item"
                    key={index}
                  >
                    <summary>
                      <span>{faq.question}</span>
                      <span className="student-guide-faq-icon">+</span>
                    </summary>
                    <p>{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>

            <footer className="student-guide-footer">
              <div>
                <span>END OF GUIDE</span>
                <p>คุณได้อ่านคู่มือการใช้งาน InnoClass แล้ว</p>
              </div>

              <button
                type="button"
                className="student-guide-finish"
                onClick={onBack}
              >
                กลับไปใช้งาน InnoClass
                <span>→</span>
              </button>
            </footer>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="student-guide-top-button"
        onClick={scrollToTop}
        aria-label="กลับขึ้นด้านบน"
        title="กลับขึ้นด้านบน"
      >
        ↑
      </button>
    </main>
  )
}

export default StudentGuide
