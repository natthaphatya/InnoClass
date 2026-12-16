
import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabaseClient'

type TeacherActivationProps = {
  onBack: () => void
  onActivated: () => Promise<void>
}

function TeacherActivation({
  onBack,
  onActivated,
}: TeacherActivationProps) {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const cleanCode = code.trim().toUpperCase()

    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(cleanCode)) {
      setError('กรุณากรอกรหัสเชิญให้ครบ 6 ตัว')
      return
    }

    setLoading(true)
    setError('')

    try {
      const { error: redeemError } = await supabase.rpc(
        'redeem_teacher_invite',
        {
          p_code: cleanCode,
        }
      )

      if (redeemError) {
        throw new Error(redeemError.message)
      }

      await onActivated()

      setSuccess(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเปิดใช้งานบัญชี Teacher ได้'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="login">
      <div className="panel card">
        <div className="eyebrow">InnoClass</div>

        <h1>Activate Teacher Account</h1>

        <p className="sub">
          Enter your 6-character invitation code to activate
          your Teacher account.
        </p>

        {success ? (
          <>
            <div
              className="alert"
              role="status"
              style={{
                borderColor: '#16a34a',
                color: '#16a34a',
              }}
            >
              เปิดใช้งานบัญชี Teacher สำเร็จแล้ว
            </div>

            <button
              className="btn w"
              type="button"
              onClick={onBack}
            >
              Go to Dashboard
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && (
              <div className="alert" role="alert">
                {error}
              </div>
            )}

            <label
              htmlFor="teacher-invite-code"
              style={{
                display: 'block',
                marginBottom: 8,
                fontWeight: 600,
              }}
            >
              Invitation Code
            </label>

            <input
              id="teacher-invite-code"
              type="text"
              value={code}
              onChange={(event) => {
                setCode(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-HJ-NP-Z2-9]/g, '')
                    .slice(0, 6)
                )
                setError('')
              }}
              placeholder="กรอกรหัส 6 ตัว"
              maxLength={6}
              autoComplete="off"
              disabled={loading}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '14px',
                borderRadius: 10,
                border: '1px solid var(--border, #ccc)',
                background: 'var(--surface, transparent)',
                color: 'var(--text, inherit)',
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: 8,
                textAlign: 'center',
                marginBottom: 16,
              }}
            />

            <button
              className="btn primary w"
              type="submit"
              disabled={loading || code.length !== 6}
            >
              {loading ? 'Activating...' : 'Activate Account'}
            </button>

            <button
              className="btn w"
              type="button"
              onClick={onBack}
              disabled={loading}
              style={{ marginTop: 10 }}
            >
              Back
            </button>
          </form>
        )}
      </div>
    </section>
  )
}

export default TeacherActivation
