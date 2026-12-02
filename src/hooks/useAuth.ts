
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

import type { Role, AuthUser } from '../types'

function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // โหลดข้อมูลบัญชีจาก Supabase และ Google
  useEffect(() => {
    let mounted = true

    async function loadAccount(authUser: {
      id: string
      email?: string
      user_metadata?: Record<string, unknown>
    } | null) {
      if (!authUser) {
        if (mounted) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, role')
        .eq('id', authUser.id)
        .maybeSingle()

      if (!mounted) return

      if (error) {
        setError(`โหลดข้อมูลโปรไฟล์ไม่สำเร็จ: ${error.message}`)
        setLoading(false)
        return
      }

      if (!data) {
        setError('ไม่พบข้อมูลโปรไฟล์ของบัญชีนี้ในระบบ')
        setLoading(false)
        return
      }

      const metadata = authUser.user_metadata ?? {}

      const googleName =
        metadata.full_name ||
        metadata.name ||
        metadata.display_name

      const googleAvatar =
        metadata.avatar_url ||
        metadata.picture

      const role: Role =
        String(data.role).toLowerCase() === 'teacher'
          ? 'teacher'
          : 'student'

      setUser({
        id: authUser.id,
        email: authUser.email ?? '',
        name:
          (typeof googleName === 'string' && googleName.trim()) ||
          data.display_name ||
          authUser.email?.split('@')[0] ||
          'User',
        avatarUrl:
          typeof googleAvatar === 'string' ? googleAvatar : '',
        role,
      })

      setError('')
      setLoading(false)
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadAccount(session?.user ?? null)
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }

      void loadAccount(data.session?.user ?? null)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Login ด้วย Google
  async function loginWithGoogle() {
    setError('')
    setLoading(true)

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  // Logout
  async function logout() {
    setLoading(true)

    const { error } = await supabase.auth.signOut()

    if (error) {
      setError(error.message)
      setLoading(false)
      return false
    }

    setUser(null)
    setLoading(false)
    return true
  }

  return {
    user,
    loading,
    error,
    setError,
    loginWithGoogle,
    logout,
  }
}

export default useAuth
