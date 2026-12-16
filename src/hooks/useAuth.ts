
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

import type { Role, AuthUser } from '../types'

type AuthAccount = {
  id: string
  email?: string
  user_metadata?: Record<string, unknown>
}

function getRole(value: unknown): Role {
  const role = String(value ?? '').toLowerCase()

  if (role === 'admin') return 'admin'
  if (role === 'teacher') return 'teacher'

  return 'student'
}

function getDisplayUser(
  authUser: AuthAccount,
  profile: {
    display_name: string | null
    role: string
  }
): AuthUser {
  const metadata = authUser.user_metadata ?? {}

  const googleName =
    metadata.full_name ||
    metadata.name ||
    metadata.display_name

  const googleAvatar =
    metadata.avatar_url ||
    metadata.picture

  return {
    id: authUser.id,
    email: authUser.email ?? '',
    name:
      (typeof googleName === 'string' && googleName.trim()) ||
      profile.display_name ||
      authUser.email?.split('@')[0] ||
      'User',
    avatarUrl:
      typeof googleAvatar === 'string' ? googleAvatar : '',
    role: getRole(profile.role),
  }
}

async function fetchProfile(authUser: AuthAccount) {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, role')
    .eq('id', authUser.id)
    .maybeSingle()

  if (error) {
    throw new Error(`โหลดข้อมูลโปรไฟล์ไม่สำเร็จ: ${error.message}`)
  }

  if (!data) {
    throw new Error('ไม่พบข้อมูลโปรไฟล์ของบัญชีนี้ในระบบ')
  }

  return getDisplayUser(authUser, data)
}

function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function loadAccount(authUser: AuthAccount | null) {
      if (!authUser) {
        if (mounted) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      try {
        const profileUser = await fetchProfile(authUser)

        if (!mounted) return

        setUser(profileUser)
        setError('')
      } catch (err) {
        if (!mounted) return

        setError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลบัญชีได้'
        )
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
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

  async function refreshProfile() {
    setLoading(true)
    setError('')

    try {
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError) throw authError

      if (!authUser) {
        throw new Error('กรุณาเข้าสู่ระบบใหม่')
      }

      const profileUser = await fetchProfile(authUser)

      setUser(profileUser)
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดข้อมูลโปรไฟล์ได้'

      setError(message)
      throw new Error(message)
    } finally {
      setLoading(false)
    }
  }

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
    refreshProfile,
    logout,
  }
}

export default useAuth
