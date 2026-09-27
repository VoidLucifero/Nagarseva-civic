'use client'

import { useState, useEffect } from 'react'
import { Phone, User, X, Loader2, LogIn, UserPlus, CheckCircle2, ShieldCheck, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { UserRecord } from '@/lib/db'
import { saveClientUser } from '@/lib/client-storage'
import { doc, setDoc } from 'firebase/firestore'
import { auth, ensureAnonymousAuth, firestore } from '@/lib/firebase'
import { DissolvingIntro } from '@/components/dissolving-intro'

export function AuthModal({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'signup',
}: {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (user: UserRecord) => void
  initialMode?: 'signin' | 'signup' | 'official'
}) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'official'>(initialMode)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [showDissolve, setShowDissolve] = useState(false)
  const [loggedInUser, setLoggedInUser] = useState<UserRecord | null>(null)

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode)
    }
  }, [isOpen, initialMode])

  if (showDissolve && loggedInUser) {
    return (
      <DissolvingIntro
        userName={loggedInUser.name}
        onComplete={() => {
          window.location.reload()
        }}
      />
    )
  }

  if (!isOpen) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (mode === 'signup' && (!name.trim() || name.trim().length < 2)) {
      toast.error('Please enter your full name.')
      return
    }

    if (!phone.trim() || phone.trim().length < 6) {
      toast.error('Please enter a valid phone number (at least 6 digits).')
      return
    }

    if (mode === 'official' && (!code.trim() || code.trim().length < 4)) {
      toast.error('Please enter the secret officer access code.')
      return
    }

    setLoading(true)

    if (mode === 'official') {
      try {
        // Race-condition guard: the silent anonymous session may not exist yet on
        // fast submits (auth.currentUser can still be null). Resolve it first so we
        // always register the officer under their real Firebase Auth UID — never a
        // throwaway user-<timestamp> ID (the stale-cache purge destroys those).
        const anonUser = await ensureAnonymousAuth()
        const activeAuthUid = anonUser?.uid || auth.currentUser?.uid
        const res = await fetch('/api/auth/officer-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: phone.trim(), code: code.trim(), authUid: activeAuthUid }),
        })

        const data = await res.json()
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Officer authentication failed.')
        }

        if (data.user) {
          saveClientUser(data.user)
          const targetUid = data.user.id || activeAuthUid || auth.currentUser?.uid
          if (targetUid) {
            setDoc(doc(firestore, 'users', targetUid), data.user, { merge: true }).catch(() => {})
          }
        }

        toast.success('Officer Access Verified!', {
          description: 'Welcome Municipal Officer. Accessing Dashboard...',
        })

        if (onSuccess) onSuccess(data.user)
        setLoggedInUser(data.user)
        setShowDissolve(true)
      } catch (err: any) {
        toast.error(err.message || 'Officer login failed. Access denied.')
        setLoading(false)
      }
      return
    }

    const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login'

    try {
      const activeAuthUid = auth.currentUser?.uid
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim(), authUid: activeAuthUid }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || `${mode === 'signup' ? 'Sign up' : 'Sign in'} failed.`)
      }

      if (data.user) {
        saveClientUser(data.user)
      }

      toast.success(
        mode === 'signup' ? 'Account created successfully!' : 'Signed in successfully!',
        {
          description: `Welcome to NagarSeva, ${data.user.name}!`,
        },
      )

      if (onSuccess) onSuccess(data.user)
      setLoggedInUser(data.user)
      setShowDissolve(true)
    } catch (err: any) {
      toast.error(err.message || 'Authentication failed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
        >
          <X className="size-5" />
        </button>

        {/* Tab Switcher */}
        <div className="mx-auto flex w-full rounded-xl bg-secondary/80 p-1 mb-6">
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`flex-1 flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-all ${
              mode === 'signup'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <UserPlus className="size-3.5" />
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`flex-1 flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-all ${
              mode === 'signin'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LogIn className="size-3.5" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('official')}
            className={`flex-1 flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-all ${
              mode === 'official'
                ? 'bg-primary text-primary-foreground shadow-sm font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ShieldCheck className="size-3.5" />
            Officer Login
          </button>
        </div>

        <div className="text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            {mode === 'signup' ? (
              <UserPlus className="size-6" />
            ) : mode === 'signin' ? (
              <LogIn className="size-6" />
            ) : (
              <ShieldCheck className="size-6 text-primary" />
            )}
          </div>
          <h2 className="mt-3 text-xl font-bold text-foreground">
            {mode === 'signup'
              ? 'Create NagarSeva Account'
              : mode === 'signin'
              ? 'Welcome Back'
              : 'Municipal Officer Portal'}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {mode === 'signup'
              ? 'Register with your name and phone number to report issues, earn points, and track progress.'
              : mode === 'signin'
              ? 'Enter your phone number to access your existing reports and Civic points.'
              : 'Restricted login for municipal officers. Secret access code required.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">Full Name</Label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  id="auth-name"
                  type="text"
                  placeholder="e.g. Alex Morgan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-9"
                  required={mode === 'signup'}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-phone">
              {mode === 'official' ? 'Officer Phone Number' : 'Phone Number'}
            </Label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                id="auth-phone"
                type="tel"
                placeholder={mode === 'official' ? 'e.g. 9999999999' : 'e.g. 9876543210'}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </div>

          {mode === 'official' && (
            <div className="space-y-1.5 animate-in fade-in duration-150">
              <Label htmlFor="auth-code">Secret Access Code</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-2.5 size-4 text-primary" />
                <Input
                  id="auth-code"
                  type="password"
                  placeholder="Enter 6-digit PIN"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="pl-9 font-mono"
                  required={mode === 'official'}
                />
              </div>
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className={`h-11 w-full gap-2 font-semibold ${
              mode === 'official'
                ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                : 'bg-accent text-accent-foreground hover:bg-accent/90'
            }`}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
            {loading
              ? mode === 'signup'
                ? 'Creating Account…'
                : mode === 'signin'
                ? 'Signing In…'
                : 'Verifying Officer Code…'
              : mode === 'signup'
              ? 'Create Account & Sign Up'
              : mode === 'signin'
              ? 'Sign In'
              : 'Verify & Access Dashboard'}
          </Button>

          <div className="pt-2 text-center text-xs">
            {mode === 'signup' ? (
              <p className="text-muted-foreground">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Sign In
                </button>
              </p>
            ) : mode === 'signin' ? (
              <p className="text-muted-foreground">
                Need an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Sign Up
                </button>
              </p>
            ) : (
              <p className="text-muted-foreground">
                Citizen user?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Return to Citizen Login
                </button>
              </p>
            )}
          </div>

          <p className="flex items-center justify-center gap-1 text-center text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3 text-status-resolved" />
            {mode === 'official'
              ? 'Server-side access code verification active.'
              : 'No passwords required. Your account is tied to your phone number.'}
          </p>
        </form>
      </div>
    </div>
  )
}
