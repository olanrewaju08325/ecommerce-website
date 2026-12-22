import React, { createContext, useContext, useEffect, useState } from 'react'
import { Session, User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

export function getAuthErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : 'Authentication failed. Please try again.'

  const lower = message.toLowerCase()
  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
    return 'Email limit reached temporarily. Please use "Continue with Google" or try again in a few minutes.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email from the link in your inbox, or use "Continue with Google".'
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your details and try again.'
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Please sign in instead.'
  }
  if (lower.includes('provider is not enabled')) {
    return 'Google sign-in is not enabled yet in Supabase Authentication → Providers → Google.'
  }
  if (lower.includes('invalid api key')) {
    return 'Invalid Supabase API key. Please check VITE_SUPABASE_ANON_KEY in your hosting settings and use the full anon/public key (starts with "eyJ..." or "sb_publishable_"), then redeploy.'
  }
  return message
}

interface AuthContextType {
  user: User | null
  session: Session | null
  loading: boolean
  isAdmin: boolean
  signInWithGoogle: (redirectTo?: string) => Promise<void>
  signInWithEmail: (e: string, p: string) => Promise<void>
  signUpWithEmail: (e: string, p: string, metadata?: any) => Promise<{ needsEmailConfirmation: boolean }>
  resetPasswordForEmail: (e: string) => Promise<void>
  updatePassword: (p: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function parseAdminEmails(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const adminEmails = parseAdminEmails(import.meta.env.VITE_ADMIN_EMAIL)

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signInWithGoogle = async (redirectTo?: string) => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectTo || `${window.location.origin}/account/settings`,
      },
    })
    if (error) throw error
  }

  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
  }

  const signUpWithEmail = async (email: string, password: string, metadata?: any) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: metadata,
        emailRedirectTo: `${window.location.origin}/login`,
      },
    })
    if (error) throw error
    return { needsEmailConfirmation: !data.session }
  }

  const resetPasswordForEmail = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw error
  }

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const normalizedUserEmail = user?.email?.trim().toLowerCase() ?? ''
  const isAdmin = Boolean(normalizedUserEmail && adminEmails.includes(normalizedUserEmail))

  return (
    <AuthContext.Provider value={{ user, session, loading, isAdmin, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPasswordForEmail, updatePassword, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
